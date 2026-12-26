import { t } from '../locales';
import { useState, useRef } from 'react';
import { Star, FolderOpen } from 'lucide-react';
import { Button } from '../components/Button';
import { listFonts, register, useFonts, missing, unavailable } from '../assets/fonts';
export function FontPicker({
  value,
  text,
  change,
}: {
  value: string;
  text: string;
  change: (fontFamily: string) => void;
}) {
  const fonts = useFonts();
  const [stars, setStars] = useState<string[]>(() =>
    JSON.parse(localStorage.getItem('favFonts') || '[]'),
  );
  const [warning, warn] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const absent = missing(value, text);
  const favorites = Array.from(new Set([...stars, value, ...fonts]));
  return (
    <>
      <label>
        {t('字体')}
        <select value={value} onChange={(e) => change(e.target.value)}>
          {favorites.map((f) => (
            <option style={{ fontFamily: f }} key={f}>
              {stars.includes(f) ? '★ ' : ''}
              {f}
            </option>
          ))}
        </select>
      </label>
      <div className="segments">
        <Button
          aria-label={t('收藏字体')}
          aria-pressed={stars.includes(value)}
          onClick={() => {
            const list = stars.includes(value)
              ? stars.filter((f) => f !== value)
              : [value, ...stars];
            setStars(list);
            localStorage.setItem('favFonts', JSON.stringify(list));
          }}
        >
          <Star />
        </Button>
        <Button
          onClick={() => {
            warn('');
            void listFonts().catch(() => warn(t('无法读取系统字体，可手动导入')));
          }}
        >
          {t('系统字体')}
        </Button>
        <Button onClick={() => input.current?.click()}>
          <FolderOpen />
          {t('导入')}
        </Button>
      </div>
      <input
        type="file"
        hidden
        accept=".ttf,.otf"
        ref={input}
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          try {
            const name = await register(f);
            warn('');
            change(name);
          } catch {
            warn(t('请导入未重复的 TTF 或 OTF 字体（≤32 MB）'));
          }
        }}
      />
      <p style={{ fontFamily: value, fontSize: 18, overflowWrap: 'anywhere' }}>
        {text.slice(0, 26)}
      </p>
      {(warning || absent || unavailable(value)) && (
        <p role="alert" style={{ color: 'var(--peach)' }}>
          {warning || (absent ? t('缺少字符：') + absent : t('字体不可用，请导入或替换'))}
        </p>
      )}
    </>
  );
}
