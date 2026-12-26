import {
  initialState,
  type EditorState,
  type ImageMetadata,
  type TextLayer,
  type TextStyle,
  type Viewport,
} from './model';

export type Command =
  | { type: 'preset'; id: string; layer: TextLayer }
  | { type: 'geometry'; id: string; layer: TextLayer }
  | { type: 'layer'; id: string; action: 'remove' | 'up' | 'down' | 'lock' | 'hide' }
  | {
      type: 'transform';
      id: string;
      patch: Partial<
        Pick<TextLayer, 'centerX' | 'bottom' | 'width' | 'rotation' | 'opacity' | 'name'>
      >;
    }
  | { type: 'open'; id: string; name: string; image: ImageMetadata }
  | { type: 'close' }
  | { type: 'rename'; name: string }
  | { type: 'addText'; layer: TextLayer }
  | { type: 'setText'; id: string; text: string }
  | { type: 'setStyle'; id: string; patch: Partial<TextStyle> }
  | { type: 'select'; id: string | null }
  | { type: 'viewport'; viewport: Viewport };

type Failure =
  | 'no-project'
  | 'invalid-name'
  | 'invalid-image'
  | 'invalid-id'
  | 'duplicate-id'
  | 'invalid-layer'
  | 'invalid-style'
  | 'invalid-viewport'
  | 'layer-not-found'
  | 'layer-locked';

export type Result = { ok: true; state: EditorState } | { ok: false; reason: Failure };
const success = (state: EditorState): Result => ({ ok: true, state });
const fail = (reason: Failure): Result => ({ ok: false, reason });
const positive = (value: number) => Number.isFinite(value) && value > 0;
const validId = (value: string) => value.trim().length > 0 && !/[\\/:]/.test(value);

function openProject({ id, name, image }: Extract<Command, { type: 'open' }>): Result {
  const { id: imageId, fileName, width, height } = image;
  if (!validId(id) || !validId(imageId)) return fail('invalid-id');
  if (id === imageId) return fail('duplicate-id');
  if (!name.trim()) return fail('invalid-name');
  if (
    !fileName.trim() ||
    /[\\/:]/.test(fileName) ||
    fileName.includes('\0') ||
    fileName === '.' ||
    fileName === '..' ||
    !Number.isSafeInteger(width) ||
    width < 1 ||
    !Number.isSafeInteger(height) ||
    height < 1
  )
    return fail('invalid-image');

  // Only copy metadata. A decoder may also own a bitmap or an object URL.
  return success({
    ...initialState(),
    project: {
      schemaVersion: 1,
      id,
      name: name.trim(),
      canvas: { width, height },
      backgroundId: imageId,
      assets: [{ kind: 'image', id: imageId, fileName, width, height }],
      layers: [],
    },
  });
}

function checkedStyle(style: TextStyle): TextStyle | null {
  const { fontFamily, fontWeight, fontSize, fill, letterSpacing, lineHeight, align } = style;
  if (
    !fontFamily.trim() ||
    !positive(fontSize) ||
    fontSize > 4096 ||
    !positive(lineHeight) ||
    !Number.isFinite(fontWeight) ||
    fontWeight < 1 ||
    fontWeight > 1000 ||
    !Number.isFinite(letterSpacing) ||
    !/^#[0-9a-f]{6}$/i.test(fill) ||
    !['left', 'center', 'right'].includes(align)
  )
    return null;
  const fx: Partial<
    Record<'stroke' | 'shadow' | 'glow' | 'paragraph' | 'shade' | 'blur' | 'feather', number>
  > & { strokeColor?: string; gradient?: string } = {};
  for (const key of [
    'stroke',
    'shadow',
    'glow',
    'paragraph',
    'shade',
    'blur',
    'feather',
  ] as const) {
    const value = style[key];
    if (value !== undefined) {
      if (!Number.isFinite(value) || value < 0 || value > (key === 'shade' ? 1 : 512)) return null;
      fx[key] = value;
    }
  }
  for (const key of ['strokeColor', 'gradient'] as const)
    if (style[key] !== undefined) {
      if (!(key === 'gradient' && style[key] === '') && !/^#[0-9a-f]{6}$/i.test(style[key]))
        return null;
      fx[key] = style[key];
    }
  return { fontFamily, fontWeight, fontSize, fill, letterSpacing, lineHeight, align, ...fx };
}

function sameStyle(a: TextStyle, b: TextStyle) {
  return (
    Object.keys(a).length === Object.keys(b).length &&
    (Object.keys(a) as (keyof TextStyle)[]).every((key) => a[key] === b[key])
  );
}

/** Typed internal commands only. File parsing and resource lifetimes belong to the host. */
export function applyCommand(state: EditorState, command: Command): Result {
  const { project, session } = state;
  if (command.type === 'open') return openProject(command);
  if (command.type === 'close') return success(project ? initialState() : state);
  if (!project) return fail('no-project');

  switch (command.type) {
    case 'layer':
    case 'transform': {
      const index = project.layers.findIndex((l) => l.id === command.id);
      const current = project.layers[index];
      if (!current) return fail('layer-not-found');
      const layers = project.layers.slice();
      let selectedId = session.selectedId;
      if (command.type === 'layer' && command.action === 'lock')
        layers[index] = { ...current, locked: !current.locked };
      else if (command.type === 'layer' && command.action === 'hide')
        layers[index] = { ...current, visible: !current.visible };
      else if (current.locked) return fail('layer-locked');
      else if (command.type === 'transform') {
        const n = { ...current, ...command.patch };
        if (
          !positive(n.width) ||
          n.width > 100000 ||
          ![n.bottom, n.centerX, n.rotation, n.opacity].every(Number.isFinite) ||
          n.opacity < 0 ||
          n.opacity > 1 ||
          !n.name.trim()
        )
          return fail('invalid-layer');
        if (
          n.centerX === current.centerX &&
          n.bottom === current.bottom &&
          n.width === current.width &&
          n.opacity === current.opacity &&
          n.rotation === current.rotation &&
          n.name === current.name
        )
          return success(state);
        layers[index] = n;
      } else if (command.action === 'remove') {
        layers.splice(index, 1);
        if (selectedId === current.id)
          selectedId = layers[index]?.id ?? layers[index - 1]?.id ?? null;
      } else {
        const to = index + (command.action === 'up' ? 1 : -1);
        if (!layers[to]) return success(state);
        layers.splice(index, 1);
        layers.splice(to, 0, current);
      }
      return success({ project: { ...project, layers }, session: { ...session, selectedId } });
    }
    case 'preset': {
      const { width, centerX, bottom, rotation, opacity, style } = command.layer;
      const moved = applyCommand(state, {
        type: 'transform',
        id: command.id,
        patch: { width, centerX, bottom, rotation, opacity },
      });
      if (!moved.ok) return moved;
      const valid = checkedStyle(style);
      if (!valid || !moved.state.project) return fail('invalid-style');
      const layers = moved.state.project.layers.map((l) =>
        l.id === command.id ? { ...l, style: valid } : l,
      );
      return success({ ...moved.state, project: { ...moved.state.project, layers } });
    }
    case 'geometry': {
      const { width, centerX, bottom, rotation, style } = command.layer;
      const moved = applyCommand(state, {
        type: 'transform',
        id: command.id,
        patch: { width, centerX, bottom, rotation },
      });
      if (!moved.ok) return moved;
      return applyCommand(moved.state, {
        type: 'setStyle',
        id: command.id,
        patch: {
          fontSize: style.fontSize,
          letterSpacing: style.letterSpacing,
          lineHeight: style.lineHeight,
        },
      });
    }
    case 'rename': {
      const name = command.name.trim();
      if (!name) return fail('invalid-name');
      return success(name === project.name ? state : { ...state, project: { ...project, name } });
    }
    case 'select': {
      const selectedId = command.id;
      if (selectedId === session.selectedId) return success(state);
      if (selectedId !== null && !project.layers.some((layer) => layer.id === selectedId))
        return fail('layer-not-found');
      return success({ project, session: { ...session, selectedId } });
    }
    case 'viewport': {
      const { scale, panX, panY } = command.viewport;
      if (!positive(scale) || !Number.isFinite(panX) || !Number.isFinite(panY))
        return fail('invalid-viewport');
      const prev = session.viewport;
      if (scale === prev.scale && panX === prev.panX && panY === prev.panY) return success(state);
      return success({ project, session: { ...session, viewport: { scale, panX, panY } } });
    }
    case 'addText': {
      const { id, name, text, visible, locked, opacity, centerX, bottom, width, rotation } =
        command.layer;
      if (!validId(id)) return fail('invalid-id');
      if (
        project.id === id ||
        project.assets.some((a) => a.id === id) ||
        project.layers.some((l) => l.id === id)
      )
        return fail('duplicate-id');
      if (
        !name.trim() ||
        !positive(width) ||
        width > 100000 ||
        project.layers.length >= 256 ||
        text.length > 10000 ||
        ![centerX, bottom, rotation, opacity].every(Number.isFinite) ||
        opacity < 0 ||
        opacity > 1
      )
        return fail('invalid-layer');
      const style = checkedStyle(command.layer.style);
      if (!style) return fail('invalid-style');
      const layer: TextLayer = {
        type: 'text',
        id,
        name,
        text,
        visible,
        locked,
        opacity,
        centerX,
        bottom,
        width,
        rotation,
        style,
      };
      return success({
        project: { ...project, layers: [...project.layers, layer] },
        session: { ...session, selectedId: id },
      });
    }
    case 'setText':
    case 'setStyle': {
      const index = project.layers.findIndex((layer) => layer.id === command.id);
      const layer = project.layers[index];
      if (!layer) return fail('layer-not-found');
      if (layer.locked) return fail('layer-locked');
      let next: TextLayer;
      if (command.type === 'setText') {
        if (command.text.length > 10000) return fail('invalid-layer');
        if (command.text === layer.text) return success(state);
        next = { ...layer, text: command.text };
      } else {
        const style = checkedStyle({ ...layer.style, ...command.patch });
        if (!style) return fail('invalid-style');
        if (sameStyle(layer.style, style)) return success(state);
        next = { ...layer, style };
      }
      const layers = project.layers.slice();
      layers[index] = next;
      return success({ ...state, project: { ...project, layers } });
    }
  }
}
