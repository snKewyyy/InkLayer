import { expect, it, vi } from 'vitest';
import { applyCommand, type Command } from './commands';
import { initialState, selectedLayer } from './model';
import { createEditorStore } from './store';
import { monologue, openLighthouse } from './testing/lighthouse';

const { id } = monologue;
const zoom = { type: 'viewport', viewport: { scale: 0.5, panX: 18, panY: -4 } } as const;
function scene() {
  const editor = createEditorStore();
  editor.dispatch(openLighthouse);
  editor.dispatch({ type: 'addText', layer: monologue });
  return editor;
}

it('未打开工程不能选择图层或修改视口', () => {
  const empty = initialState();
  expect(applyCommand(empty, { type: 'select', id })).toEqual({ ok: false, reason: 'no-project' });
  expect(applyCommand(empty, zoom).ok).toBe(false);
  expect(empty.project).toBeNull();
});

it('建档只复制元数据，不保留外部资源及样式引用', () => {
  const store = createEditorStore();
  const image = { ...openLighthouse.image, objectURL: 'blob:private', bitmap: {} };
  store.dispatch({ ...openLighthouse, image });
  const style = { ...monologue.style, fill: '#00ff00' };
  store.dispatch({ type: 'addText', layer: { ...monologue, style } });
  style.fill = '#ffffff';
  const state = store.getState();
  expect(state.project?.assets).toEqual([{ ...openLighthouse.image, kind: 'image' }]);
  expect(state.project?.backgroundId).toBe(image.id);
  expect(selectedLayer(state)?.style.fill).toBe('#00ff00');
  expect(selectedLayer(state)?.text).toBe('灯塔亮了。\n我们回去吧。');
});

it('只替换被编辑的图层，历史快照可回读，保留换行与空格', () => {
  const store = scene();
  store.dispatch({ type: 'addText', layer: { ...monologue, id: 'other' } });
  const before = store.getState();
  store.dispatch({ type: 'setText', id, text: ' 新台词\n\n' });
  const middle = store.getState();
  store.dispatch({ type: 'setStyle', id, patch: { fill: '#FFCC00' } });
  const after = store.getState();
  expect(before.project?.layers[0]).toEqual(monologue);
  expect(middle.project?.layers[0]?.style).toBe(before.project?.layers[0]?.style);
  expect(after.project?.layers[0]).toEqual({
    ...monologue,
    text: ' 新台词\n\n',
    style: { ...monologue.style, fill: '#FFCC00' },
  });
  expect(after.project?.layers[1]).toBe(before.project?.layers[1]);
  expect(after.session).toBe(before.session);
  expect(selectedLayer(after)?.id).toBe('other');
});

it('选中项和视口不改变可存档数据', () => {
  const store = scene();
  const { project } = store.getState();
  store.dispatch(zoom);
  store.dispatch({ type: 'select', id: null });
  expect(selectedLayer(store.getState())).toBeNull();
  expect(store.getState().session.viewport).toEqual(zoom.viewport);
  store.dispatch({ type: 'select', id });
  expect(store.getState().project).toBe(project);
  expect(JSON.parse(JSON.stringify(project))).toEqual({
    schemaVersion: 1,
    id: 'project-01',
    name: '灯塔',
    canvas: { width: 1024, height: 1536 },
    assets: [{ ...openLighthouse.image, kind: 'image' }],
    backgroundId: 'image-01',
    layers: [monologue],
  });
});

it('等值操作不触发订阅，改名只更新一次', () => {
  const store = scene();
  const before = store.getState();
  const notify = vi.fn();
  store.subscribe(notify);
  store.dispatch({ type: 'setText', id, text: monologue.text });
  store.dispatch({ type: 'select', id });
  store.dispatch({ type: 'rename', name: ' 灯塔 ' });
  store.dispatch({ type: 'setStyle', id, patch: { fontSize: 42 } });
  store.dispatch({ type: 'viewport', viewport: before.session.viewport });
  expect(store.getState()).toBe(before);
  expect(notify).not.toHaveBeenCalled();
  store.dispatch({ type: 'rename', name: ' 傍晚 ' });
  expect(store.getState().project?.name).toBe('傍晚');
  expect(notify).toHaveBeenCalledTimes(1);
});

const invalid: [Command, string][] = [
  ...[0, -1, 1.25, NaN, Infinity].map((width): [Command, string] => [
    { ...openLighthouse, image: { ...openLighthouse.image, width } },
    'invalid-image',
  ]),
  [
    { ...openLighthouse, image: { ...openLighthouse.image, fileName: 'D:\\private\\photo.png' } },
    'invalid-image',
  ],
  [{ type: 'rename', name: '  ' }, 'invalid-name'],
  [{ type: 'addText', layer: monologue }, 'duplicate-id'],
  [{ type: 'addText', layer: { ...monologue, id: 'image-01' } }, 'duplicate-id'],
  [{ type: 'addText', layer: { ...monologue, id: 'bad', opacity: 1.1 } }, 'invalid-layer'],
  [{ type: 'addText', layer: { ...monologue, id: 'bad', centerX: NaN } }, 'invalid-layer'],
  [{ type: 'setStyle', id, patch: { fontSize: -1 } }, 'invalid-style'],
  [{ type: 'setStyle', id, patch: { fill: '#XXXXXX' } }, 'invalid-style'],
  [{ type: 'viewport', viewport: { ...zoom.viewport, scale: 0 } }, 'invalid-viewport'],
  [{ type: 'select', id: 'missing' }, 'layer-not-found'],
  [{ type: 'setText', id: 'missing', text: 'x' }, 'layer-not-found'],
];
it.each(invalid)('无效命令 %# 保留工程、选择与视口', (command, reason) => {
  const store = scene();
  store.dispatch(zoom);
  const before = store.getState();
  const notify = vi.fn();
  store.subscribe(notify);
  expect(store.dispatch(command)).toEqual({ ok: false, reason });
  expect(store.getState()).toBe(before);
  expect(notify).not.toHaveBeenCalled();
});

it('锁定图层可选中，禁止修改台词或样式', () => {
  const store = scene();
  store.dispatch({ type: 'addText', layer: { ...monologue, id: 'locked', locked: true } });
  const before = store.getState();
  expect(selectedLayer(before)?.locked).toBe(true);
  const failure = { ok: false, reason: 'layer-locked' };
  expect(store.dispatch({ type: 'setText', id: 'locked', text: '' })).toEqual(failure);
  expect(store.dispatch({ type: 'setStyle', id: 'locked', patch: { align: 'left' } })).toEqual(
    failure,
  );
  expect(store.getState()).toBe(before);
});

it('横图建档一次性重置会话，关闭后不影响其他编辑器', () => {
  const first = scene(),
    second = scene();
  const saved = second.getState();
  expect(selectedLayer(first.getState())?.style).not.toBe(selectedLayer(saved)?.style);
  first.dispatch(zoom);
  const notify = vi.fn();
  first.subscribe(notify);
  first.dispatch({
    ...openLighthouse,
    id: 'new',
    image: { id: 'landscape', fileName: 'sea.png', width: 1536, height: 1024 },
  });
  expect(notify).toHaveBeenCalledTimes(1);
  expect(first.getState().project?.layers).toEqual([]);
  expect(first.getState().project?.canvas).toEqual({ width: 1536, height: 1024 });
  expect(first.getState().session).toEqual(initialState().session);
  first.dispatch({ type: 'close' });
  expect(first.getState()).toEqual(initialState());
  expect(second.getState()).toBe(saved);
});
