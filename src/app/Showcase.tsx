import { Check, Copy, Eye, EyeOff, RotateCcw } from 'lucide-react';
import { useRef, useState } from 'react';
import icon from '../../assets/branding/InkLayer_icon_v003.png';
import wordmark from '../../assets/branding/InkLayer_wordmark_v002.png';
import { Button } from '../components/Button';
import { IconButton } from '../components/IconButton';
import { TextField } from '../components/TextField';

const example = '灯塔亮了。';
type CopyState = 'idle' | 'pending' | 'success' | 'failure';

export function App() {
  const [line, setLine] = useState(example);
  const [visible, setVisible] = useState(true);
  const [copyState, setCopyState] = useState<CopyState>('idle');
  const copyRequest = useRef(0);
  const isBlank = line.trim() === '';

  function updateLine(value: string) {
    copyRequest.current += 1;
    setLine(value);
    setCopyState('idle');
  }

  async function copyLine() {
    const request = ++copyRequest.current;
    setCopyState('pending');
    let result: CopyState = 'success';
    try {
      await navigator.clipboard.writeText(line);
    } catch {
      result = 'failure';
    }
    if (request === copyRequest.current) setCopyState(result);
  }

  return (
    <main className="showcase">
      <header className="showcase-header flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <img className="brand-icon brand-icon--header" src={icon} alt="" />
          <h1>InkLayer</h1>
        </div>
        <p>墨层 · 组件预览</p>
      </header>

      <div className="showcase-grid grid items-start">
        <section className="panel" aria-labelledby="brand-heading">
          <div className="section-heading flex items-baseline gap-3">
            <span aria-hidden="true">01</span>
            <h2 id="brand-heading">品牌标识</h2>
          </div>
          <figure>
            <img
              className="wordmark"
              src={wordmark}
              width="1536"
              height="1024"
              alt="InkLayer 完整连笔字标"
            />
            <figcaption className="specimen-caption flex justify-between gap-2">
              <span>完整字标</span>
              <span className="version">V2</span>
            </figcaption>
          </figure>
          <div className="icon-specimen">
            <h3 className="specimen-caption flex justify-between gap-2">
              <span>圆形图标</span>
              <span className="version">V3</span>
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {(['深色', '浅色'] as const).map((surface) => (
                <figure key={surface}>
                  <div
                    className={`icon-surface ${surface === '浅色' ? 'icon-surface--light' : ''} flex items-center justify-center`}
                  >
                    <img className="brand-icon brand-icon--small" src={icon} alt="" />
                    <img className="brand-icon brand-icon--medium" src={icon} alt="" />
                    <img
                      className="brand-icon brand-icon--large"
                      src={icon}
                      alt={`${surface}底上的墨层圆形图标`}
                    />
                  </div>
                  <figcaption className="surface-caption">{surface}底</figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        <section className="panel controls" aria-labelledby="controls-heading">
          <div className="section-heading flex items-baseline gap-3">
            <span aria-hidden="true">02</span>
            <h2 id="controls-heading">基础控件</h2>
          </div>
          <TextField
            label="示例台词"
            value={line}
            hint="修改台词，查看下方的实时预览。"
            error={isBlank ? '请输入台词' : ''}
            onChange={(event) => updateLine(event.target.value)}
          />

          <div className="line-preview" role="region" aria-labelledby="preview-heading">
            <div className="preview-header flex items-center justify-between gap-3">
              <h3 id="preview-heading">暖金独白</h3>
              <IconButton
                label={visible ? '隐藏预览' : '显示预览'}
                onClick={() => setVisible((current) => !current)}
              >
                {visible ? <Eye /> : <EyeOff />}
              </IconButton>
            </div>
            <div className="preview-body grid place-items-center">
              {visible && !isBlank ? (
                <p className="preview-text">{line}</p>
              ) : (
                <p className="preview-placeholder">{visible ? '等待输入台词' : '预览已隐藏'}</p>
              )}
            </div>
          </div>

          <div className="actions flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              disabled={isBlank || copyState === 'pending'}
              onClick={() => void copyLine()}
            >
              {copyState === 'success' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
              复制台词
            </Button>
            <Button onClick={() => updateLine(example)}>
              <RotateCcw aria-hidden="true" />
              恢复示例
            </Button>
          </div>
          <p className="copy-status" data-state={copyState} role="status">
            {copyState === 'success' && '台词已复制。'}
            {copyState === 'failure' && '复制失败，请重试或手动复制。'}
            {copyState === 'pending' && '正在复制…'}
          </p>
          <div className="disabled-sample flex flex-wrap items-center justify-between gap-2">
            <span>禁用状态</span>
            <Button disabled>禁用样例</Button>
          </div>
        </section>
      </div>
    </main>
  );
}
