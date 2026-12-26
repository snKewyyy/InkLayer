import { t } from '../locales';
import { useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '../components/Button';
import { useEditor, useImage } from './editorContext';
import { download, encode, exportName, type Format } from '../export/image';
export function ExportButton() {
  const project = useEditor((s) => s.project);
  const { asset } = useImage();
  const dialog = useRef<HTMLDialogElement>(null);
  const [format, setFormat] = useState<Format>('png');
  const [quality, setQuality] = useState(94);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save() {
    if (!project || !asset) return;
    setBusy(true);
    setError('');
    try {
      const img = new Image();
      img.src = asset.url;
      await img.decode();
      const blob = await encode(project, img, format, quality / 100);
      download(blob, exportName(project, format));
      dialog.current?.close();
    } catch {
      setError(t('导出失败，请检查字体、内存或图片尺寸。'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Button
        disabled={!asset}
        variant="primary"
        aria-label={t('导出')}
        onClick={() => dialog.current?.showModal()}
      >
        <Download />
        <span>{t('导出')}</span>
      </Button>
      <dialog className="editor-dialog" ref={dialog}>
        <h2>{t('导出图片')}</h2>
        <p>
          {project?.canvas.width} × {project?.canvas.height} px
        </p>
        <label>
          {t('格式')}
          <select value={format} onChange={(e) => setFormat(e.target.value as Format)}>
            <option value="png">PNG</option>
            <option value="layer">{t('PNG · 透明文字层')}</option>
            <option value="jpeg">JPEG</option>
          </select>
        </label>
        {format === 'jpeg' && (
          <label>
            {t('质量')} {quality}
            {t('% · 白底')}
            <input
              type="range"
              min="1"
              max="100"
              value={quality}
              onChange={(e) => setQuality(+e.target.value)}
            />
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <div>
          <Button onClick={() => dialog.current?.close()}>{t('取消')}</Button>
          <Button variant="primary" disabled={busy} onClick={() => void save()}>
            {t('下载图片')}
          </Button>
        </div>
      </dialog>
    </>
  );
}
