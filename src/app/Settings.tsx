import { t, useLanguage, setLanguage } from '../locales';
import { useEffect, useRef, useState } from 'react';
import { Settings2 } from 'lucide-react';
import { Button } from '../components/Button';
import { IconButton } from '../components/IconButton';
export function Settings() {
  const lang = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  const [theme, setTheme] = useState(localStorage.getItem('theme') ?? 'dark');
  const [step, setStep] = useState(Number(localStorage.getItem('step')) || 10);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('theme', theme);
  }, [theme]);
  return (
    <>
      <IconButton label={t('设置')} onClick={() => dialog.current?.showModal()}>
        <Settings2 />
      </IconButton>
      <dialog className="editor-dialog" ref={dialog}>
        <h2>{t('设置')}</h2>
        <label>
          Language
          <select value={lang} onChange={(e) => setLanguage(e.target.value)}>
            <option value="zh-CN">简体中文</option>
            <option value="en">English</option>
            <option value="ja">日本語</option>
          </select>
        </label>
        <label>
          {t('主题')}
          <select value={theme} onChange={(e) => setTheme(e.target.value)}>
            <option value="dark">{t('深色')}</option>
            <option value="light">{t('浅色')}</option>
          </select>
        </label>
        <label>
          Shift + ↑ ↓ ← →
          <input
            type="number"
            min={1}
            max={100}
            value={step}
            onChange={(e) => {
              const n = Math.min(100, Math.max(1, +e.target.value));
              setStep(n);
              localStorage.setItem('step', String(n));
            }}
          />
        </label>
        <p>{t('Ctrl + Z / Ctrl + Y　撤销 / 重做')}</p>
        <p>{t('F　专注模式')}</p>
        <p>{t('Alt　暂时关闭吸附')}</p>
        <p>{t('Shift　旋转时每次 15°')}</p>
        <div>
          <Button onClick={() => dialog.current?.close()}>{t('关闭')}</Button>
        </div>
      </dialog>
    </>
  );
}
