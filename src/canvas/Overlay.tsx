import { useFonts } from '../assets/fonts';
import { t } from '../locales';
import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { useEditor, useEditorStore } from '../app/editorContext';
import { paint } from '../typography/layout';
import type { TextLayer } from '../editor/model';
type Mode = 'move' | 'size' | 'rotate';
type Drag = { mode: Mode; layer: TextLayer; x: number; y: number; cx: number; cy: number };
export function Overlay() {
  const ref = useRef<HTMLCanvasElement>(null);
  const drag = useRef<Drag | null>(null);
  const [temp, setTemp] = useState<TextLayer | null>(null);
  const store = useEditorStore();
  const project = useEditor((s) => s.project);
  const selected = useEditor((s) => s.session.selectedId);
  const scale = useEditor((s) => s.session.viewport.scale);
  const layers = project?.layers;
  const fonts = useFonts();
  useLayoutEffect(() => {
    if (!layers?.length || !project || typeof CanvasRenderingContext2D === 'undefined') return;
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;

    const parent = ref.current?.parentElement;
    const frames = parent?.querySelectorAll<HTMLElement>('.text-box');
    const source = parent?.querySelector<HTMLImageElement>('.source-image') ?? undefined;
    const draw = () => {
      ctx.clearRect(0, 0, project.canvas.width, project.canvas.height);
      for (const [index, layer] of layers.entries()) {
        if (!layer.visible) continue;
        const height = paint(ctx, temp?.id === layer.id ? temp : layer, project.canvas, source);
        const frame = frames?.[index];
        if (frame) frame.style.height = height + 'px';
      }
    };
    draw();
    if (!source?.complete) source?.addEventListener('load', draw);
    return () => source?.removeEventListener('load', draw);
  }, [project, layers, temp, fonts]);
  if (!project || !layers?.length) return null;
  const size = project.canvas;
  const start = (e: PointerEvent<HTMLDivElement>, layer: TextLayer) => {
    if (e.button !== 0 || layer.locked) return;
    e.stopPropagation();
    store.dispatch({ type: 'select', id: layer.id });
    const rect = ref.current!.getBoundingClientRect();
    drag.current = {
      layer,
      mode: ((e.target as HTMLElement).dataset.mode as Mode) || 'move',
      x: e.clientX,
      y: e.clientY,
      cx: rect.left + layer.centerX * scale,
      cy: rect.bottom - layer.bottom * scale,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const { layer: l, cx, cy } = d;
    const dx = (e.clientX - d.x) / scale,
      dy = (e.clientY - d.y) / scale;
    if (d.mode === 'rotate') {
      const delta = Math.atan2(e.clientY - cy, e.clientX - cx) - Math.atan2(d.y - cy, d.x - cx);
      const step = e.shiftKey ? 15 : 1;
      setTemp({
        ...l,
        rotation: (Math.round((l.rotation + (delta * 180) / Math.PI) / step) * step) % 360,
      });
    } else if (d.mode === 'size') {
      const k = Math.min(
        100000 / l.width,
        4096 / l.style.fontSize,
        Math.max(
          0.05,
          Math.hypot(e.clientX - cx, e.clientY - cy) / Math.max(1, Math.hypot(d.x - cx, d.y - cy)),
        ),
      );
      const s = l.style;
      setTemp({
        ...l,
        width: l.width * k,
        style: {
          ...s,
          fontSize: s.fontSize * k,
          lineHeight: s.lineHeight * k,
          letterSpacing: s.letterSpacing * k,
        },
      });
    } else {
      const snap = (v: number, max: number) =>
        !e.altKey && Math.abs(v - max / 2) * scale < 5 ? max / 2 : v;
      setTemp({
        ...l,
        centerX: snap(l.centerX + dx, size.width),
        bottom: snap(l.bottom - dy, size.height),
      });
    }
  };
  function finish() {
    if (temp && drag.current) store.dispatch({ type: 'geometry', id: temp.id, layer: temp });
    drag.current = null;
    setTemp(null);
  }
  return (
    <>
      <canvas ref={ref} className="overlay" width={size.width} height={size.height} />
      {layers.map((layer) => {
        const l = temp?.id === layer.id ? temp : layer;
        const active = selected === l.id && !l.locked;
        return (
          <div
            key={l.id}
            hidden={!l.visible}
            className="text-box"
            onPointerDown={(e) => start(e, layer)}
            onPointerMove={move}
            onPointerUp={finish}
            onPointerCancel={() => {
              drag.current = null;
              setTemp(null);
            }}
            style={{
              position: 'absolute',
              left: l.centerX - l.width / 2,
              bottom: l.bottom,
              width: l.width,
              transform: 'rotate(' + l.rotation + 'deg)',
              transformOrigin: '50% 100%',
              pointerEvents: l.locked ? 'none' : 'auto',
              cursor: 'move',
              touchAction: 'none',
              outline: active ? 1 / scale + 'px solid #b7a1ff' : undefined,
            }}
          >
            {active &&
              (['size', 'rotate'] as const).map((m) => (
                <span
                  key={m}
                  data-mode={m}
                  title={m === 'size' ? t('缩放') : t('旋转')}
                  style={{
                    position: 'absolute',
                    right: m === 'size' ? 0 : '50%',
                    top: m === 'size' ? 0 : -22 / scale,
                    transform: 'translate(50%,-50%)',
                    width: 12 / scale,
                    height: 12 / scale,
                    borderRadius: m === 'size' ? 2 / scale : '50%',
                    background: '#b7a1ff',
                    border: 1 / scale + 'px solid #24212c',
                    cursor: m === 'size' ? 'nesw-resize' : 'grab',
                  }}
                />
              ))}
          </div>
        );
      })}
      {temp?.centerX === size.width / 2 && (
        <i
          style={{
            position: 'absolute',
            left: '50%',
            top: 0,
            height: '100%',
            width: 1 / scale,
            background: '#ff99bc',
            pointerEvents: 'none',
          }}
        />
      )}
      {temp?.bottom === size.height / 2 && (
        <i
          style={{
            position: 'absolute',
            top: '50%',
            left: 0,
            width: '100%',
            height: 1 / scale,
            background: '#ff99bc',
            pointerEvents: 'none',
          }}
        />
      )}
    </>
  );
}
