import type { Size, Viewport } from '../editor/model';
export function fit(size: Size, frame: Size): Viewport {
  return {
    scale: Math.max(
      0.001,
      Math.min((frame.width - 32) / size.width, (frame.height - 32) / size.height, 1),
    ),
    panX: 0,
    panY: 0,
  };
}
export function zoomAt(v: Viewport, target: number, x = 0, y = 0): Viewport {
  const scale = Math.min(32, Math.max(0.001, target));
  return {
    scale,
    panX: x - ((x - v.panX) * scale) / v.scale,
    panY: y - ((y - v.panY) * scale) / v.scale,
  };
}
