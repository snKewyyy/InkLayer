import { t } from '../locales';
import { useState } from 'react';
import { useEditor, useEditorStore } from './editorContext';
import { selectedLayer, type TextLayer } from '../editor/model';
import { Button } from '../components/Button';
import { makeText } from '../typography/layout';
type Preset = Pick<
  TextLayer,
  'name' | 'centerX' | 'bottom' | 'width' | 'rotation' | 'opacity' | 'style'
>;
export function Presets() {
  const project = useEditor((s) => s.project);
  const current = useEditor(selectedLayer);
  const { dispatch } = useEditorStore();
  const [position, setPosition] = useState(false);
  const [saved, setSaved] = useState<Preset[]>(() =>
    JSON.parse(localStorage.getItem('inks') || '[]'),
  );
  if (!project) return null;
  const base = makeText(project.canvas, 'preset');
  const built: Preset[] = [t('暖金独白'), t('樱粉手记'), t('月白旁白'), t('电影字幕')].map(
    (name, i) => ({
      ...base,
      name,
      centerX: i === 3 ? project.canvas.width / 2 : base.centerX,
      width: i === 3 ? project.canvas.width * 0.9 : base.width,
      style: {
        ...base.style,
        fill: ['#CEB465', '#F5ABBD', '#EAF2FF', '#FFFFFF'][i]!,
        fontFamily: i === 2 ? 'serif' : 'sans-serif',
        stroke: i === 3 ? 2 : 0,
        shadow: i ? 4 : 0,
      },
    }),
  );
  function save(list: Preset[]) {
    localStorage.setItem('inks', JSON.stringify(list));
    setSaved(list);
  }
  function apply(p: Preset) {
    if (current)
      dispatch({
        type: 'preset',
        id: current.id,
        layer: {
          ...current,
          ...(position ? p : {}),
          name: current.name,
          style: p.style,
          opacity: p.opacity,
        },
      });
    else dispatch({ type: 'addText', layer: { ...base, ...p, id: crypto.randomUUID() } });
  }
  return (
    <div className="properties">
      <label>
        <input
          style={{ width: 16 }}
          type="checkbox"
          checked={position}
          onChange={(e) => setPosition(e.target.checked)}
        />
        {t('同时应用位置')}
      </label>
      {[...built, ...saved].map((p, i) => (
        <div key={i} className="segments">
          <Button
            disabled={current?.locked}
            onClick={() => apply(p)}
            style={{ color: p.style.fill, overflowWrap: 'anywhere' }}
          >
            {p.name}
          </Button>
          {i >= built.length && (
            <Button onClick={() => save(saved.filter((_, j) => j !== i - built.length))}>
              {t('删除')}
            </Button>
          )}
        </div>
      ))}
      <Button
        disabled={!current}
        onClick={() => {
          if (!current) return;
          const name = window.prompt(t('预设名称'))?.trim();
          if (name) {
            const { width, bottom, rotation, style, opacity, centerX } = current;
            save([...saved, { name, width, bottom, rotation, style, opacity, centerX }]);
          }
        }}
      >
        {t('保存当前样式')}
      </Button>
    </div>
  );
}
