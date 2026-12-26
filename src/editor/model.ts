export type Size = Readonly<{ width: number; height: number }>;

/** Dimensions are in source pixels, after orientation correction. */
export type ImageMetadata = Size & Readonly<{ id: string; fileName: string }>;

export type TextStyle = Readonly<{
  stroke?: number;
  strokeColor?: string;
  shadow?: number;
  glow?: number;
  gradient?: string;
  paragraph?: number;
  shade?: number;
  blur?: number;
  feather?: number;
  fontFamily: string;
  fontWeight: number;
  fontSize: number;
  fill: string;
  letterSpacing: number;
  lineHeight: number;
  align: 'left' | 'center' | 'right';
}>;

export type TextLayer = Readonly<{
  type: 'text';
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  opacity: number;
  centerX: number;
  bottom: number;
  width: number;
  rotation: number;
  text: string;
  style: TextStyle;
}>;

export type Project = Readonly<{
  schemaVersion: 1;
  id: string;
  name: string;
  canvas: Size;
  backgroundId: string;
  assets: readonly (ImageMetadata & { readonly kind: 'image' })[];
  layers: readonly TextLayer[];
}>;

export type Viewport = Readonly<{ scale: number; panX: number; panY: number }>;
export type Session = Readonly<{ selectedId: string | null; viewport: Viewport }>;
export type EditorState = Readonly<{ project: Project | null; session: Session }>;

export function initialState(): EditorState {
  return {
    project: null,
    session: { selectedId: null, viewport: { scale: 1, panX: 0, panY: 0 } },
  };
}

export const projectName = (state: EditorState) => state.project?.name ?? '未命名工程';
export const canvasSize = (state: EditorState) => state.project?.canvas ?? null;
export const selectedLayer = ({ project, session }: EditorState) =>
  project?.layers.find((layer) => layer.id === session.selectedId) ?? null;
