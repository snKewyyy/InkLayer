import { it, expect } from 'vitest';
import { fit, zoomAt } from './view';
it('fit respects padding and cursor zoom keeps the image pixel stationary', () => {
  const v = fit({ width: 200, height: 400 }, { width: 200, height: 232 });
  expect(v.scale).toBe(0.5);
  const next = zoomAt(v, 1, 32, -8);
  expect(next).toEqual({ scale: 1, panX: -32, panY: 8 });
});
