import { t } from '../locales';
import { useEffect, useRef, useState } from 'react';
import { FolderOpen, Save } from 'lucide-react';
import { Button } from '../components/Button';
import { IconButton } from '../components/IconButton';
import { useEditor, useEditorStore, useImage } from './editorContext';
import { download } from '../export/image';
import { parseProject, recovery } from '../storage/project';
import type { Project } from '../editor/model';
export function ProjectMenu() {
  const store = useEditorStore();
  const project = useEditor((s) => s.project);
  const { asset, load } = useImage();
  const [pending, setPending] = useState<Project | null>(null);
  const [message, setMessage] = useState('');
  const [backupFailed, setBackupFailed] = useState(false);
  const [auto, setAuto] = useState(localStorage.getItem('autosave') === 'on');
  const modal = useRef<HTMLDialogElement>(null);
  const json = useRef<HTMLInputElement>(null);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!asset || !project || !auto) return;
    const timer = setTimeout(() => {
      void recovery({ file: asset.file, project }).then(
        () => setBackupFailed(false),
        () => setBackupFailed(true),
      );
    }, 700);
    return () => clearTimeout(timer);
  }, [asset, project, auto]);
  useEffect(() => {
    if (!project?.layers.length) return;
    function guard(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, [project?.layers.length]);
  const close = () => modal.current?.close();
  async function open(f: File, p: Project) {
    if (await load([f], p)) {
      close();
      setPending(null);
      setMessage('');
    } else setMessage(t('未切换工程，请检查底图尺寸或重试'));
  }
  return (
    <>
      {backupFailed && auto && (
        <div
          className="import-message"
          role="alert"
          style={{
            position: 'fixed',
            zIndex: 20,
            left: '50%',
            transform: 'translateX(-50%)',
            bottom: 20,
          }}
        >
          {t('自动保存失败，请手动保存')}
          <Button onClick={() => setBackupFailed(false)}>{t('关闭提示')}</Button>
        </div>
      )}
      <IconButton
        label={t('工程管理')}
        onClick={() => {
          setMessage('');
          setPending(null);
          modal.current?.showModal();
        }}
      >
        <FolderOpen />
      </IconButton>
      <Button
        disabled={!project}
        aria-label={t('保存工程')}
        onClick={() =>
          project &&
          download(
            new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' }),
            project.name + '_' + Date.now() + '.inklayer.json',
          )
        }
      >
        <Save />
        <span>{t('保存工程')}</span>
      </Button>
      <dialog ref={modal} className="editor-dialog">
        <h2>{t('工程管理')}</h2>
        <p>{t('工程文件不含图片和字体。打开工程后，请选择对应原图。')}</p>
        <input
          ref={json}
          hidden
          type="file"
          accept=".json"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            try {
              if (f.size > 24000000) throw Error();
              setPending(parseProject(await f.text()));
              setMessage('');
            } catch {
              setPending(null);
              setMessage(t('工程文件无效或版本不支持'));
            }
          }}
        />
        <input
          ref={file}
          hidden
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f && pending) void open(f, pending);
          }}
        />
        <div>
          <Button onClick={() => json.current?.click()}>{t('打开工程')}</Button>
          <Button
            onClick={async () => {
              try {
                const saved = await recovery();
                if (saved) await open(saved.file, saved.project);
                else setMessage(t('没有本地备份'));
              } catch {
                setMessage(t('恢复失败'));
              }
            }}
          >
            {t('恢复最近工程')}
          </Button>
        </div>
        {pending && (
          <div>
            <span>
              {pending.assets[0]?.fileName} · {pending.canvas.width}×{pending.canvas.height}
            </span>
            <Button variant="primary" onClick={() => file.current?.click()}>
              {t('关联原图')}
            </Button>
          </div>
        )}
        {project && (
          <label>
            {t('工程名称')}
            <input
              key={project.id}
              maxLength={256}
              defaultValue={project.name}
              onBlur={(e) => store.dispatch({ type: 'rename', name: e.target.value })}
            />
          </label>
        )}
        <label>
          {t('本机自动备份（含底图）')}
          <input
            type="checkbox"
            checked={auto}
            onChange={(e) => {
              setAuto(e.target.checked);
              localStorage.setItem('autosave', e.target.checked ? 'on' : 'off');
            }}
          />
        </label>
        <p>{t('仅保留最近一份。打开另一张图前请先另存工程。')}</p>
        {message && <p role="status">{message}</p>}
        <div>
          <Button
            onClick={async () => {
              try {
                setAuto(false);
                localStorage.setItem('autosave', 'off');
                await recovery(null);
                setMessage(t('已清除备份'));
              } catch {
                setMessage(t('清除失败'));
              }
            }}
          >
            {t('关闭并清除备份')}
          </Button>
          <Button onClick={close}>{t('关闭')}</Button>
        </div>
      </dialog>
    </>
  );
}
