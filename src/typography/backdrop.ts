import type { TextLayer } from '../editor/model';
// Work in layer-local coordinates. Keep the scratch buffer bounded for large sources.
export function backdrop(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement,
  layer: TextLayer,
  height: number,
) {
  const { shade = 0, blur = 0, feather = 60 } = layer.style;
  if ((!shade && !blur) || !source.naturalWidth) return;
  const w = layer.width + 2 * feather,
    h = height + 2 * feather;
  const k = Math.min(1, 2048 / Math.max(w, h));
  const buffer = document.createElement('canvas');
  buffer.width = Math.ceil(w * k);
  buffer.height = Math.ceil(h * k);
  const g = buffer.getContext('2d');
  if (!g) return;
  g.scale(k, k);
  if (blur) {
    g.save();
    g.translate(w / 2, height + feather);
    const inv = ctx.getTransform().inverse();
    g.transform(inv.a, inv.b, inv.c, inv.d, inv.e, inv.f);
    g.filter = 'blur(' + blur * k + 'px)';
    g.drawImage(source, 0, 0);
    g.restore();
  }
  g.fillStyle = 'rgba(0,0,0,' + shade + ')';
  g.fillRect(0, 0, w, h);
  if (feather) {
    g.globalCompositeOperation = 'destination-in';
    for (const [x, y] of [
      [w, 0],
      [0, h],
    ] as const) {
      const mask = g.createLinearGradient(0, 0, x, y);
      const edge = feather / (x + y);
      mask.addColorStop(0, 'transparent');
      mask.addColorStop(edge, 'black');
      mask.addColorStop(1 - edge, 'black');
      mask.addColorStop(1, 'transparent');
      g.fillStyle = mask;
      g.fillRect(0, 0, w, h);
    }
  }
  ctx.drawImage(buffer, -w / 2, -height - feather, w, h);
  buffer.width = buffer.height = 0;
}
