import { backdrop } from './backdrop';
import type { TextLayer, Size } from '../editor/model';
export function makeText(size: Size, id = crypto.randomUUID() as string): TextLayer {
  const k = Math.min(size.width / 1024, size.height / 1536);
  return {
    id,
    type: 'text',
    name: '独白',
    visible: true,
    locked: false,
    opacity: 1,
    centerX: (size.width * 275) / 1024,
    bottom: (size.height * 90) / 1536,
    width: 500 * k,
    rotation: 0,
    text: '灯塔亮了。\n我们回去吧。',
    style: {
      fontFamily: 'sans-serif',
      fontWeight: 700,
      fontSize: 42 * k,
      fill: '#CEB465',
      letterSpacing: k,
      lineHeight: 62 * k,
      align: 'center',
    },
  };
}
const split = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const forbidden = /^[，。！？：；、…）》」』】,.!?:;)]/u;
export function wrap(text: string, width: number, measure: (s: string) => number) {
  const out: string[] = [];
  for (const paragraph of text.replace(/\r\n?/g, '\n').split('\n')) {
    let line = '';
    for (const { segment } of split.segment(paragraph)) {
      if (line && measure(line + segment) > width && !forbidden.test(segment)) {
        const last = line.match(/[（「《『【(]$/)?.[0];
        if (last && line.length > 1) {
          out.push(line.slice(0, -1));
          line = last;
        } else {
          out.push(line);
          line = '';
        }
      }
      line += segment;
    }
    out.push(line);
  }
  return out;
}
export function layout(ctx: CanvasRenderingContext2D, l: TextLayer) {
  const s = l.style;
  const family = ['serif', 'sans-serif', 'cursive', 'monospace'].includes(s.fontFamily)
    ? s.fontFamily
    : JSON.stringify(s.fontFamily) + ',sans-serif';
  ctx.font = s.fontWeight + ' ' + s.fontSize + 'px ' + family;
  ctx.letterSpacing = s.letterSpacing + 'px';
  ctx.textAlign = s.align;
  ctx.textBaseline = 'middle';
  const parts = l.text.replace(/\r\n?/g, '\n').split('\n');
  const lines = parts.flatMap((p, index) =>
    wrap(p, l.width, (t) => ctx.measureText(t).width).map((text) => ({
      text,
      offset: index * (s.paragraph ?? 0),
    })),
  );
  const height = lines.length * s.lineHeight + (parts.length - 1) * (s.paragraph ?? 0);
  return {
    height,
    lines,
    x: s.align === 'left' ? -l.width / 2 : s.align === 'right' ? l.width / 2 : 0,
  };
}
export function paint(
  ctx: CanvasRenderingContext2D,
  l: TextLayer,
  size: Size,
  source?: HTMLImageElement,
) {
  ctx.save();
  ctx.translate(l.centerX, size.height - l.bottom);
  ctx.rotate((l.rotation * Math.PI) / 180);
  ctx.globalAlpha = l.opacity;
  const { height, lines, x } = layout(ctx, l);
  const s = l.style;
  if (source) backdrop(ctx, source, l, height);
  if (s.gradient) {
    const gradient = ctx.createLinearGradient(0, -height, 0, 0);
    gradient.addColorStop(0, s.fill);
    gradient.addColorStop(1, s.gradient);
    ctx.fillStyle = gradient;
  } else ctx.fillStyle = s.fill;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = s.strokeColor ?? '#17130e';
  ctx.lineWidth = (s.stroke ?? 0) * 2;
  lines.forEach(({ text: line, offset }, i) => {
    const y = -height + offset + (i + 0.5) * s.lineHeight;
    if (s.shadow) {
      ctx.save();
      ctx.shadowColor = '#000c';
      ctx.shadowBlur = s.shadow;
      ctx.shadowOffsetY = s.shadow * 0.5;
      ctx.fillText(line, x, y);
      ctx.restore();
    }
    if (s.glow) {
      ctx.save();
      ctx.shadowColor = s.fill;
      ctx.shadowBlur = s.glow;
      ctx.fillText(line, x, y);
      ctx.restore();
    }
    if (s.stroke) ctx.strokeText(line, x, y);
    ctx.fillText(line, x, y);
  });
  ctx.restore();
  return height;
}
