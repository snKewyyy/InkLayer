import { t } from '../locales';
import type { Project } from '../editor/model';
import type { Snapshot } from '../storage/project';
import { decodeImage } from '../assets/image';
import { encode, download } from './image';
import { zipSync } from 'fflate';
export function variant(p: Project, d: number, t: number): Project {
  const seq = (n: number) => String(n).padStart(2, '0');
  return {
    ...p,
    id: crypto.randomUUID(),
    name: p.name.replace(/_d\d+_t\d+$/, '').slice(0, 230) + '_d' + seq(d) + '_t' + seq(t),
  };
}
export async function batch(
  items: Snapshot[],
  signal: AbortSignal,
  progress: (done: number, error: string) => void,
) {
  const files: Record<string, Uint8Array> = {};
  let total = 0;
  for (const [i, { project, file }] of items.entries()) {
    signal.throwIfAborted();
    let url = '';
    try {
      const decoded = await decodeImage(file, signal);
      url = decoded.url;
      const img = new Image();
      img.src = url;
      await img.decode();
      const data = await encode(project, img, 'png');
      total += data.size;
      if (total > 256 * 1024 ** 2) throw new RangeError();
      const name = project.name.replace(/[\\/:*?"<>|]/g, '_').slice(0, 140);
      const prefix = String(i + 1).padStart(3, '0') + '_' + name;
      files[prefix + '.png'] = new Uint8Array(await data.arrayBuffer());
      files[prefix + '.inklayer.json'] = new TextEncoder().encode(JSON.stringify(project));
      progress(i + 1, '');
    } catch (e) {
      if (e instanceof RangeError) throw Error(t('批次超过 256 MB，请分批导出'), { cause: e });
      progress(i + 1, project.name);
    } finally {
      if (url) URL.revokeObjectURL(url);
    }
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  signal.throwIfAborted();
  if (!Object.keys(files).length) throw Error(t('没有可导出的图片'));
  const zip = zipSync(files, { level: 0 });
  download(
    new Blob([new Uint8Array(zip)], { type: 'application/zip' }),
    'InkLayer_' + Date.now() + '.zip',
  );
}
