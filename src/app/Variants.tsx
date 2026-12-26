import { t } from '../locales';
import { useRef, useState } from 'react';
import { Images } from 'lucide-react';
import { IconButton } from '../components/IconButton';
import { Button } from '../components/Button';
import { useEditor, useImage } from './editorContext';
import { variant, batch } from '../export/variants';
import type { Snapshot } from '../storage/project';
export function Variants() {
  const { load, asset } = useImage();
  const project = useEditor((s) => s.project);
  const [list, setList] = useState<Snapshot[]>([]);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const nextD = useRef(1);
  const seq = useRef(new Map<File, { d: number; t: number }>());
  const [progress, report] = useState('');
  const [running, run] = useState(false);
  const control = useRef<AbortController | null>(null);
  function add(files: File[]) {
    if (!project || !asset) return;
    const items = files.map((file) => {
      const n = seq.current.get(file) ?? { d: nextD.current++, t: 0 };
      seq.current.set(file, n);
      n.t++;
      return {
        file,
        project: variant(
          { ...project, assets: project.assets.map((a) => ({ ...a, fileName: file.name })) },
          n.d,
          n.t,
        ),
      };
    });
    setList([...list, ...items]);
    report('');
  }
  async function save() {
    const controller = new AbortController();
    control.current = controller;
    run(true);
    report('0 / ' + list.length);
    const errors: string[] = [];
    try {
      await batch(list, controller.signal, (done, error) => {
        if (error) errors.push(error);
        report(done + ' / ' + list.length);
      });
      report(t('已导出 ') + (list.length - errors.length) + ' / ' + list.length);
    } catch (e) {
      report(controller.signal.aborted ? t('已取消') : String(e));
    } finally {
      run(false);
      if (errors.length) report((s) => s + t(' · 失败：') + errors.join('、'));
    }
  }
  return (
    <>
      <IconButton label={t('差分与批量')} onClick={() => dialog.current?.showModal()}>
        <Images />
      </IconButton>
      <dialog
        className="editor-dialog"
        ref={dialog}
        onCancel={(e) => {
          if (running) e.preventDefault();
        }}
      >
        <h2>{t('差分与批量')}</h2>
        <p>
          {t(
            '快照保留当前台词和样式。换图沿用当前排版，请选择相同尺寸的图片。关闭程序前请导出 ZIP',
          )}
          {t('并保留原图。')}
        </p>
        <input
          hidden
          type="file"
          multiple
          ref={input}
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            add(Array.from(e.target.files ?? []));
            e.target.value = '';
          }}
        />
        <div>
          <Button
            disabled={running || !asset}
            onClick={() => {
              if (asset) add([asset.file]);
            }}
          >
            {t('保存当前差分')}
          </Button>
          <Button disabled={running || !asset} onClick={() => input.current?.click()}>
            {t('批量添加底图')}
          </Button>
        </div>
        {list.map(({ file, project: p }, i) => (
          <div className="variant" key={i}>
            <small>
              {p.name}
              <br />
              {file.name}
            </small>
            <Button
              disabled={running}
              onClick={async () => {
                if (await load([file], p)) dialog.current?.close();
                else report(t('未加载，请检查底图尺寸'));
              }}
            >
              {t('载入')}
            </Button>
            <Button
              disabled={running}
              onClick={() => {
                setList(list.filter((_, j) => i !== j));
                if (list.filter((s) => s.file === file).length === 1) seq.current.delete(file);
              }}
            >
              {t('移除')}
            </Button>
          </div>
        ))}
        <p role="status">{progress}</p>
        <div>
          <Button onClick={() => (running ? control.current?.abort() : dialog.current?.close())}>
            {running ? t('取消') : t('关闭')}
          </Button>
          <Button disabled={running || !list.length} variant="primary" onClick={() => void save()}>
            {t('导出 ZIP')}
          </Button>
        </div>
      </dialog>
    </>
  );
}
