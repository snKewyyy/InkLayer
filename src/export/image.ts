import { unavailable } from '../assets/fonts';
import type { Project } from '../editor/model';
import { paint } from '../typography/layout';
export type Format = 'png' | 'layer' | 'jpeg';
export function download(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name.replace(/[\\/:*?"<>|]/g, '_');
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export async function encode(
  project: Project,
  source: HTMLImageElement,
  format: Format,
  quality = 0.94,
) {
  await document.fonts.ready;
  if (project.layers.some((l) => l.visible && unavailable(l.style.fontFamily)))
    throw Error('缺少字体');
  const { width, height } = project.canvas;
  if (source.naturalWidth !== width || source.naturalHeight !== height) throw Error('尺寸不匹配');
  const target = document.createElement('canvas');
  // A detached canvas can resolve a different CJK fallback font and baseline.
  // Attach before creating the context so it inherits the preview's language.
  target.lang = document.documentElement.lang;
  target.style.cssText = 'position:fixed;inset:0;visibility:hidden;pointer-events:none';
  target.setAttribute('aria-hidden', 'true');
  target.width = width;
  target.height = height;
  document.body.append(target);
  try {
    const ctx = target.getContext('2d');
    if (!ctx) throw Error('内存不足');
    if (format === 'jpeg') {
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, width, height);
    }
    if (format !== 'layer') ctx.drawImage(source, 0, 0, width, height);
    for (const layer of project.layers)
      if (layer.visible) paint(ctx, layer, project.canvas, format === 'layer' ? undefined : source);
    if (ctx.isContextLost()) throw Error('画布不可用');
    return await new Promise<Blob>((resolve, reject) =>
      target.toBlob(
        (b) => (b ? resolve(b) : reject(Error('编码失败'))),
        format === 'jpeg' ? 'image/jpeg' : 'image/png',
        quality,
      ),
    );
  } finally {
    target.remove();
    target.width = target.height = 0;
  }
}
export function exportName(project: Project, format: Format) {
  return (
    project.name +
    '_' +
    (format === 'layer' ? 'text' : 'CG') +
    '_' +
    Date.now() +
    '.' +
    (format === 'jpeg' ? 'jpg' : 'png')
  );
}
