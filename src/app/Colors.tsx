import { t } from '../locales';
import { useState } from 'react';
import { Pipette } from 'lucide-react';
import { Button } from '../components/Button';
const palette = [
  '#CEB465',
  '#fff1d9',
  '#f5abbd',
  '#a7d8f0',
  '#c8a9e8',
  '#ffb6a1',
  '#ffffff',
  '#231f24',
];
export function Colors({
  fill,
  opacity,
  color,
  alpha,
}: {
  fill: string;
  opacity: number;
  color: (v: string) => void;
  alpha: (v: number) => void;
}) {
  const [recent, setRecent] = useState<string[]>(() =>
    JSON.parse(localStorage.getItem('recent') || '[]'),
  );
  const [sampling, setSampling] = useState(false);
  function pick(c: string) {
    color(c);
    const list = Array.from(new Set([c, ...recent])).slice(0, 8);
    setRecent(list);
    localStorage.setItem('recent', JSON.stringify(list));
  }
  const native = (
    window as Window & { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } }
  ).EyeDropper;
  async function sample() {
    if (native) {
      try {
        pick((await new native().open()).sRGBHex);
      } catch {
        /* user cancelled */
      }
      return;
    }
    setSampling(true);
    const stop = () => {
      window.removeEventListener('click', take, true);
      window.removeEventListener('keydown', stop);
      setSampling(false);
    };
    function take(e: MouseEvent) {
      e.stopPropagation();
      stop();
      const img = document.querySelector<HTMLImageElement>('img.source-image');
      if (!img) return;
      const r = img.getBoundingClientRect();
      if (e.clientX < r.left || e.clientY < r.top || e.clientX > r.right || e.clientY > r.bottom)
        return;
      const ctx = document.createElement('canvas').getContext('2d')!;
      ctx.drawImage(
        img,
        (-(e.clientX - r.x) * img.naturalWidth) / r.width,
        (-(e.clientY - r.y) * img.naturalHeight) / r.height,
      );
      pick(
        '#' +
          Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3), (n) =>
            n.toString(16).padStart(2, '0'),
          ).join(''),
      );
    }
    window.addEventListener('click', take, true);
    window.addEventListener('keydown', stop);
  }
  const swatches = (a: string[]) => (
    <div className="segments">
      {a.map((c) => (
        <button
          key={c}
          title={c}
          aria-label={c}
          onClick={() => pick(c)}
          style={{
            background: c,
            borderRadius: 6,
            border: '1px solid #ffffff33',
            width: 24,
            height: 24,
            cursor: 'pointer',
          }}
        />
      ))}
    </div>
  );
  return (
    <>
      <label>
        {t('字色')}
        <input type="color" value={fill} onChange={(e) => pick(e.target.value)} />
      </label>
      <div className="segments">
        <input
          aria-label="HEX"
          key={fill}
          defaultValue={fill}
          onBlur={(e) => {
            if (/^#[0-9a-f]{6}$/i.test(e.target.value)) pick(e.target.value);
            else e.target.value = fill;
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
          }}
        />
        <Button onClick={() => void sample()}>
          <Pipette />
          {sampling ? t('点击底图') : t('取色')}
        </Button>
      </div>
      {swatches(palette)}
      {recent.length > 0 && (
        <>
          <small>{t('最近使用')}</small>
          {swatches(recent)}
        </>
      )}
      <label>
        {t('透明度')} {Math.round(opacity * 100)}%
        <input
          type="range"
          min="0"
          max="1"
          step=".01"
          value={opacity}
          onChange={(e) => alpha(+e.target.value)}
        />
      </label>
    </>
  );
}
