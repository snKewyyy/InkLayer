import { t } from '../locales';
import { Colors } from './Colors';
import { FontPicker } from './FontPicker';
import { useEditor, useEditorStore } from './editorContext';
import { selectedLayer, type TextStyle } from '../editor/model';
import { Button } from '../components/Button';
export function Properties({ tab }: { tab: number }) {
  const store = useEditorStore();
  const l = useEditor(selectedLayer);
  if (!l) return null;
  const s = l.style;
  const change = (patch: Partial<TextStyle>) =>
    store.dispatch({ type: 'setStyle', id: l.id, patch });
  return (
    <fieldset className="properties" disabled={l.locked}>
      {tab === 1 &&
        (['shade', 'blur', 'feather'] as const).map((key, i) => (
          <label key={key}>
            {[t('压暗'), t('模糊'), t('羽化')][i]} {s[key] ?? (i === 2 ? 60 : 0)}
            <input
              type="range"
              min={0}
              max={[1, 40, 200][i]}
              step={i === 0 ? 0.01 : 1}
              value={s[key] ?? (i === 2 ? 60 : 0)}
              onChange={(e) => change({ [key]: +e.target.value })}
            />
          </label>
        ))}
      {tab === 1 && (
        <>
          {(['stroke', 'shadow', 'glow'] as const).map((key, i) => (
            <label key={key}>
              {[t('描边'), t('阴影'), t('发光')][i]} {s[key] ?? 0}
              <input
                type="range"
                min={0}
                max={i ? 80 : 20}
                step=".5"
                value={s[key] ?? 0}
                onChange={(e) => change({ [key]: +e.target.value })}
              />
            </label>
          ))}
          <label>
            {t('描边颜色')}
            <input
              type="color"
              value={s.strokeColor ?? '#17130e'}
              onChange={(e) => change({ strokeColor: e.target.value })}
            />
          </label>
          <label>
            {t('渐变')}
            <input
              type="checkbox"
              checked={!!s.gradient}
              onChange={(e) => change({ gradient: e.target.checked ? '#fff1d9' : '' })}
            />
          </label>
          {s.gradient && (
            <label>
              {t('渐变末色')}
              <input
                type="color"
                value={s.gradient}
                onChange={(e) => change({ gradient: e.target.value })}
              />
            </label>
          )}
        </>
      )}
      {tab === 2 &&
        (['letterSpacing', 'lineHeight', 'paragraph'] as const).map((key, i) => (
          <label key={key}>
            {[t('字距'), t('行距'), t('段距')][i]}
            <input
              type="number"
              step="0.5"
              value={+(s[key] ?? 0).toFixed(2)}
              onChange={(e) => change({ [key]: +e.target.value })}
            />
          </label>
        ))}
      {tab === 2 &&
        (['centerX', 'bottom', 'rotation', 'width'] as const).map((key, i) => (
          <label key={key}>
            {[t('中心 X'), t('底距'), t('角度'), t('框宽')][i]}
            <input
              type="number"
              value={+l[key].toFixed(2)}
              onChange={(e) =>
                store.dispatch({ type: 'transform', id: l.id, patch: { [key]: +e.target.value } })
              }
            />
          </label>
        ))}
      {tab === 0 && (
        <>
          <FontPicker
            value={s.fontFamily}
            text={l.text}
            change={(fontFamily) => change({ fontFamily })}
          />
          <label>
            {t('字号')}
            <input
              type="number"
              min={1}
              value={+s.fontSize.toFixed(2)}
              onChange={(e) =>
                change({
                  fontSize: +e.target.value,
                  lineHeight: (+e.target.value * s.lineHeight) / s.fontSize,
                })
              }
            />
          </label>
          <div className="segments">
            {(['left', 'center', 'right'] as const).map((a, i) => (
              <Button key={a} aria-pressed={a === s.align} onClick={() => change({ align: a })}>
                {[t('左对齐'), t('居中'), t('右对齐')][i]}
              </Button>
            ))}
          </div>
        </>
      )}
      <Colors
        fill={s.fill}
        opacity={l.opacity}
        color={(fill) => change({ fill })}
        alpha={(opacity) => store.dispatch({ type: 'transform', id: l.id, patch: { opacity } })}
      />
    </fieldset>
  );
}
