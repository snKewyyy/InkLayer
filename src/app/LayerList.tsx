import { t } from '../locales';
import { ArrowUp, ArrowDown, Trash2, Copy, Eye, EyeOff, Lock, Unlock } from 'lucide-react';
import { IconButton } from '../components/IconButton';
import { useEditor, useEditorStore } from './editorContext';
import { selectedLayer } from '../editor/model';
export function LayerList() {
  const layers = useEditor((s) => s.project?.layers);
  const active = useEditor(selectedLayer);
  const { dispatch } = useEditorStore();
  if (!layers) return null;
  return (
    <div>
      <div className="layer-tools">
        <IconButton
          label={t('上移')}
          disabled={!active || active.locked || layers.at(-1) === active}
          onClick={() => active && dispatch({ type: 'layer', id: active.id, action: 'up' })}
        >
          <ArrowUp />
        </IconButton>
        <IconButton
          label={t('下移')}
          disabled={!active || active.locked || layers[0] === active}
          onClick={() => active && dispatch({ type: 'layer', id: active.id, action: 'down' })}
        >
          <ArrowDown />
        </IconButton>
        <IconButton
          label={t('复制图层')}
          disabled={!active}
          onClick={() =>
            active &&
            dispatch({
              type: 'addText',
              layer: {
                ...active,
                id: crypto.randomUUID(),
                name: active.name + ' +',
                locked: false,
                bottom: active.bottom + active.style.lineHeight,
              },
            })
          }
        >
          <Copy />
        </IconButton>
        <IconButton
          label={t('删除图层')}
          disabled={!active || active.locked}
          onClick={() => active && dispatch({ type: 'layer', id: active.id, action: 'remove' })}
        >
          <Trash2 />
        </IconButton>
      </div>
      {layers
        .slice()
        .reverse()
        .map((l) => (
          <div key={l.id} className={'layer-row' + (l === active ? ' active' : '')}>
            <button
              aria-pressed={l === active}
              onClick={() => dispatch({ type: 'select', id: l.id })}
            >
              {l.name}
              <small>{l.text}</small>
            </button>
            <button
              aria-label={l.visible ? t('隐藏') : t('显示')}
              onClick={() => dispatch({ type: 'layer', id: l.id, action: 'hide' })}
            >
              {l.visible ? <Eye size={15} /> : <EyeOff size={15} />}
            </button>
            <button
              aria-label={l.locked ? t('解锁') : t('锁定')}
              onClick={() => dispatch({ type: 'layer', id: l.id, action: 'lock' })}
            >
              {l.locked ? <Lock size={15} /> : <Unlock size={15} />}
            </button>
          </div>
        ))}
    </div>
  );
}
