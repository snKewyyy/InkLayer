import { t, useLanguage } from '../locales';
import { Settings } from './Settings';
import { Variants } from './Variants';
import { ProjectMenu } from './ProjectMenu';
import { Presets } from './Presets';
import { useState, useEffect, useRef } from 'react';
import {
  PanelLeft,
  PanelRight,
  Maximize,
  Minimize,
  Undo2,
  Redo2,
  ChevronDown,
  ChevronUp,
  Type,
  Layers,
  SlidersHorizontal,
  Palette,
  X,
  Image as ImageIcon,
  FolderOpen,
  Minus,
  Plus,
  Scan,
  TextCursorInput,
} from 'lucide-react';
import icon from '../../assets/branding/InkLayer_icon_v003.png';
import { Button } from '../components/Button';
import { IconButton } from '../components/IconButton';
import { canvasSize, selectedLayer } from '../editor/model';
import { createEditorStore, type EditorStore } from '../editor/store';
import { ExportButton } from './ExportButton';
import { ImageContext, useImage, EditorContext, useEditor } from './editorContext';
import { useImageImport } from './useImageImport';
import { useView } from '../canvas/useView';
import './workspace.css';
import './editor.css';
import { Overlay } from '../canvas/Overlay';
import { LayerList } from './LayerList';
import { Properties } from './Properties';
import { Dialogue } from './Dialogue';
import { makeText } from '../typography/layout';
import { useEditorStore } from './editorContext';

type Side = 'left' | 'right';

function viewport(): 'wide' | 'compact' | 'mobile' {
  return window.innerWidth < 960 ? 'mobile' : window.innerWidth < 1180 ? 'compact' : 'wide';
}
function Topbar({ focus, toggle }: { focus: boolean; toggle: () => void }) {
  const title = useEditor((s) => s.project?.name) ?? t('未命名工程');
  const editor = useEditorStore();
  const undo = useEditor(editor.canUndo),
    redo = useEditor(editor.canRedo);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.isComposing ||
        document.querySelector('dialog[open]') ||
        (e.target as HTMLElement)?.closest?.('input,textarea,select,[contenteditable]')
      )
        return;
      const k = e.key.toLowerCase();
      if (k === 'f' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat) {
        toggle();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) {
        e.preventDefault();
        if (k === 'y' || e.shiftKey) editor.redo();
        else editor.undo();
        return;
      }
      const l = selectedLayer(editor.getState());
      if (!l || l.locked) return;
      if (k === 'delete') editor.dispatch({ type: 'layer', id: l.id, action: 'remove' });
      if (k.startsWith('arrow')) {
        e.preventDefault();
        const n = e.shiftKey ? Number(localStorage.getItem('step')) || 10 : 1;
        editor.dispatch({
          type: 'transform',
          id: l.id,
          patch: {
            centerX: l.centerX + (k === 'arrowleft' ? -n : k === 'arrowright' ? n : 0),
            bottom: l.bottom + (k === 'arrowup' ? n : k === 'arrowdown' ? -n : 0),
          },
        });
      }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [editor, toggle]);
  return (
    <header className="studio-bar">
      <img src={icon} alt="" width="30" height="30" />
      <h1>InkLayer</h1>
      <span className="project-name" title={title}>
        {title}
      </span>
      <div className="history">
        <IconButton label={t('撤销')} disabled={!undo} onClick={editor.undo}>
          <Undo2 />
        </IconButton>
        <IconButton label={t('重做')} disabled={!redo} onClick={editor.redo}>
          <Redo2 />
        </IconButton>
      </div>
      <IconButton
        label={focus ? t('退出专注模式') : t('专注模式')}
        aria-pressed={focus}
        onClick={toggle}
      >
        {focus ? <Minimize /> : <Maximize />}
      </IconButton>
      <Settings />
      <Variants />
      <ProjectMenu />
      <ExportButton />
    </header>
  );
}
function Sidebar({ side, tab, select }: { side: Side; tab: number; select: (i: number) => void }) {
  const left = side === 'left';
  const labels = left ? [t('图层'), t('预设')] : [t('文字'), t('样式'), t('排版')];
  const Mark = left ? (tab ? Palette : Layers) : SlidersHorizontal;
  const store = useEditorStore();
  const size = useEditor(canvasSize);
  const count = useEditor((state) => state.project?.layers.length ?? 0);
  const selection = useEditor((state) => selectedLayer(state)?.name);
  const layers = count ? `${count} 个文字图层` : t('暂无图层');
  const properties = selection ?? t('选择文字图层后调整') + labels[tab];
  return (
    <div className="side-inner">
      {left ? (
        <Button
          disabled={!size}
          onClick={() => {
            if (size) {
              select(0);
              const l = makeText(size);
              store.dispatch({
                type: 'addText',
                layer: {
                  ...l,
                  name: t('独白 ') + (count + 1),
                  bottom: l.bottom + (count % 5) * size.height * 0.14,
                },
              });
            }
          }}
        >
          <Type />
          {t('添加文字')}
        </Button>
      ) : (
        <h2>
          <SlidersHorizontal size={16} />
          {t('属性')}
        </h2>
      )}
      <div className="groups">
        {labels.map((name, i) => (
          <Button key={name} variant="quiet" aria-pressed={tab === i} onClick={() => select(i)}>
            {name}
          </Button>
        ))}
      </div>
      {left && tab === 1 && size ? (
        <Presets />
      ) : left && !tab && count ? (
        <LayerList />
      ) : !left && selection ? (
        <Properties tab={tab} />
      ) : (
        <div className="side-note">
          <Mark size={24} strokeWidth={1.5} />
          {left ? (tab ? t('暂无可用预设') : layers) : properties}
        </div>
      )}
    </div>
  );
}
function Surface() {
  const size = useEditor(canvasSize);
  const { view, adjust, events } = useView();
  const { asset, loading, error, load, dismiss } = useImage();
  const picker = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const choose = () => picker.current?.click();
  useEffect(() => {
    const prevent = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes('Files')) event.preventDefault();
    };
    window.addEventListener('dragover', prevent);
    window.addEventListener('drop', prevent);
    return () => {
      window.removeEventListener('dragover', prevent);
      window.removeEventListener('drop', prevent);
    };
  }, []);
  return (
    <>
      <section
        className={dragging ? 'artboard dropping' : 'artboard'}
        aria-label={t('画布')}
        {...events}
        aria-busy={loading}
        onDragOver={(e) => {
          e.preventDefault();
          if (e.dataTransfer.types.includes('Files')) setDragging(true);
        }}
        onDragLeave={(e) => {
          if (!(e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget)))
            setDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void load(e.dataTransfer.files);
        }}
      >
        <input
          hidden
          ref={picker}
          type="file"
          accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
          aria-label={t('打开本地图片')}
          onChange={(e) => {
            const files = e.currentTarget.files;
            if (files) void load(files);
            e.currentTarget.value = '';
          }}
        />
        {asset ? (
          <div
            className="sheet"
            style={{
              width: asset.width,
              height: asset.height,
              transform:
                'translate(-50%, -50%) translate(' +
                view.panX +
                'px,' +
                view.panY +
                'px) scale(' +
                view.scale +
                ')',
            }}
          >
            <img className="source-image" draggable={false} src={asset.url} alt={asset.file.name} />
            <Overlay />
          </div>
        ) : (
          <div className="empty">
            <div className="paper">
              <ImageIcon size={42} strokeWidth={1.4} />
            </div>
            <h2>{size ? t('尚无画布预览') : t('将插画拖到这里')}</h2>
            <p>{t('PNG、JPEG 或静态 WebP')}</p>
            <Button variant="primary" onClick={choose}>
              <FolderOpen />
              {t('选择图片')}
            </Button>
          </div>
        )}
        {dragging && <div className="drop-hint">{t('松开以打开图片')}</div>}
        {loading && (
          <span role="status" className="import-message">
            {t('正在读取图片…')}
          </span>
        )}
        {error && (
          <div role="alert" className="import-message">
            {error}
            <Button variant="quiet" aria-label={t('关闭提示')} onClick={dismiss}>
              <X />
            </Button>
          </div>
        )}
      </section>
      <div className="zoom">
        <span>
          {t('尺寸')} {size ? `${size.width} × ${size.height}` : '—'}
        </span>
        {asset && (
          <Button variant="quiet" onClick={choose}>
            <FolderOpen />
            {t('换图')}
          </Button>
        )}
        <IconButton disabled={!size} label={t('缩小')} onClick={() => adjust(view.scale / 1.25)}>
          <Minus />
        </IconButton>
        <Button
          disabled={!size}
          variant="quiet"
          aria-label={t('原始尺寸')}
          onClick={() => adjust(1)}
        >
          {size ? +(view.scale * 100).toFixed(1) + '%' : '—'}
        </Button>
        <IconButton disabled={!size} label={t('放大')} onClick={() => adjust(view.scale * 1.25)}>
          <Plus />
        </IconButton>
        <Button variant="quiet" disabled={!size} onClick={() => adjust()}>
          <Scan />
          {t('适应窗口')}
        </Button>
      </div>
    </>
  );
}
function ScriptPanel({ open, toggle }: { open: boolean; toggle: () => void }) {
  const layer = useEditor(selectedLayer);
  return (
    <section className="script">
      <div>
        <TextCursorInput size={16} />
        <label htmlFor="lines">{t('台词编辑')}</label>
        <IconButton
          label={open ? t('收起台词') : t('展开台词')}
          aria-expanded={open}
          aria-controls="lines"
          onClick={toggle}
        >
          {open ? <ChevronDown /> : <ChevronUp />}
        </IconButton>
      </div>
      <Dialogue open={open} layer={layer} key={layer?.id} />
    </section>
  );
}
export function App({ store }: { store?: EditorStore }) {
  const [editor] = useState(() => store ?? createEditorStore());
  return (
    <EditorContext.Provider value={editor}>
      <Resources />
    </EditorContext.Provider>
  );
}

function Resources() {
  const data = useImageImport();
  return (
    <ImageContext.Provider value={data}>
      <Workspace />
    </ImageContext.Provider>
  );
}
function Workspace() {
  useLanguage();
  const names = { left: t('图层'), right: t('属性') };
  const [mode, setMode] = useState(viewport);
  const [left, setLeft] = useState({
    wide: localStorage.getItem('wide') !== 'false',
    compact: false,
  });
  const [right, setRight] = useState(localStorage.getItem('right') !== 'false');
  const [script, setScript] = useState({
    desktop: localStorage.getItem('script') !== 'false',
    mobile: false,
  });
  const [focus, setFocus] = useState(false);
  const [drawer, setDrawer] = useState<Side | null>(null);
  const [tabs, setTabs] = useState({ left: 0, right: 0 });
  useEffect(() => {
    localStorage.setItem('wide', String(left.wide));
    localStorage.setItem('right', String(right));
    localStorage.setItem('script', String(script.desktop));
  }, [left, right, script]);
  const modal = useRef<HTMLDialogElement>(null);
  const mobile = mode === 'mobile';
  const device = mobile ? 'mobile' : 'desktop';
  useEffect(() => {
    function resize() {
      const next = viewport();
      setMode(next);
      if (next !== 'mobile') setDrawer(null);
    }
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);
  useEffect(() => {
    const dialog = modal.current;
    if (!drawer || !dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [drawer]);
  function visible(side: Side) {
    return !focus && (mode === 'mobile' ? drawer === side : side === 'left' ? left[mode] : right);
  }
  function toggle(side: Side) {
    if (mode === 'mobile') setDrawer(side);
    else if (side === 'left') setLeft({ ...left, [mode]: !left[mode] });
    else setRight(!right);
  }
  function content(side: Side) {
    return <Sidebar side={side} tab={tabs[side]} select={(i) => setTabs({ ...tabs, [side]: i })} />;
  }
  function handle(side: Side) {
    const Control = side === 'left' ? PanelLeft : PanelRight;
    return (
      <IconButton
        label={(visible(side) ? t('收起') : t('展开')) + names[side] + t('面板')}
        aria-expanded={visible(side)}
        aria-controls={mobile ? 'drawer' : side}
        onClick={() => toggle(side)}
      >
        <Control />
      </IconButton>
    );
  }
  return (
    <div className="studio">
      <Topbar focus={focus} toggle={() => setFocus(!focus)} />
      <div
        className="layout"
        style={{
          gridTemplateColumns:
            (visible('left') && !mobile ? '216px' : '0px') +
            ' minmax(0,1fr) ' +
            (visible('right') && !mobile ? '288px' : '0px'),
        }}
      >
        <aside id="left" aria-label={t('图层与预设')} hidden={mobile || !visible('left')}>
          {content('left')}
        </aside>
        <main>
          {!focus && (
            <div className="handles">
              {handle('left')}
              {handle('right')}
            </div>
          )}
          <Surface />
          {!focus && (
            <ScriptPanel
              open={script[device]}
              toggle={() => setScript({ ...script, [device]: !script[device] })}
            />
          )}
        </main>
        <aside id="right" aria-label={t('属性')} hidden={mobile || !visible('right')}>
          {content('right')}
        </aside>
      </div>
      <dialog
        ref={modal}
        id="drawer"
        onKeyDown={(event) => {
          if (event.key !== 'Tab') return;
          const buttons = event.currentTarget.querySelectorAll<HTMLElement>(
            'button:enabled,input:enabled:not([hidden]),select:enabled,textarea:enabled',
          );
          const first = buttons[0];
          const last = buttons[buttons.length - 1];
          if (!first || !last) return;
          if (event.target === (event.shiftKey ? first : last)) {
            event.preventDefault();
            (event.shiftKey ? last : first).focus();
          }
        }}
        className={drawer ?? ''}
        aria-label={drawer ? names[drawer] + t('面板') : t('面板')}
        onCancel={(e) => {
          e.preventDefault();
          setDrawer(null);
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) setDrawer(null);
        }}
      >
        {drawer && (
          <div className="drawer-body">
            <IconButton label={t('关闭面板')} onClick={() => setDrawer(null)}>
              <X />
            </IconButton>
            {content(drawer)}
          </div>
        )}
      </dialog>
    </div>
  );
}
