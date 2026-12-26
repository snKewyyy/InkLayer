import { useLayoutEffect, useRef, type PointerEvent } from 'react';
import { useEditor, useEditorStore } from '../app/editorContext';
import type { Viewport } from '../editor/model';
import { fit, zoomAt } from './view';
export function useView() {
  const store = useEditorStore();
  const view = useEditor((s) => s.session.viewport);
  const frame = useRef<HTMLElement>(null);
  const auto = useRef(true);
  const drag = useRef<{ x: number; y: number; v: Viewport } | null>(null);
  const adjust = (scale?: number) => {
    const el = frame.current;
    const { project, session } = store.getState();
    if (!el || !project) return;
    auto.current = scale === undefined;
    store.dispatch({
      type: 'viewport',
      viewport:
        scale === undefined
          ? fit(project.canvas, { width: el.clientWidth, height: el.clientHeight })
          : zoomAt(session.viewport, scale),
    });
  };
  useLayoutEffect(() => {
    const el = frame.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    function resize() {
      const box = frame.current;
      const p = store.getState().project;
      if (box && p && auto.current)
        store.dispatch({
          type: 'viewport',
          viewport: fit(p.canvas, { width: box.clientWidth, height: box.clientHeight }),
        });
    }
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    const unsubscribe = store.subscribe((a, b) => {
      if (a.project?.backgroundId !== b.project?.backgroundId) {
        auto.current = true;
        resize();
      }
    });
    const wheel = (e: WheelEvent) => {
      const {
        project,
        session: { viewport: v },
      } = store.getState();
      if (!project) return;
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      auto.current = false;
      store.dispatch({
        type: 'viewport',
        viewport: zoomAt(
          v,
          v.scale * Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0015)),
          e.clientX - rect.left - rect.width / 2,
          e.clientY - rect.top - rect.height / 2,
        ),
      });
    };
    el.addEventListener('wheel', wheel, { passive: false });
    resize();
    return () => {
      observer.disconnect();
      unsubscribe();
      el.removeEventListener('wheel', wheel);
    };
  }, [store]);
  function down(e: PointerEvent<HTMLElement>) {
    if (
      !store.getState().project ||
      e.button > 1 ||
      (e.target as Element).closest('button,input,[role=alert]')
    )
      return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, v: view };
  }
  function move(e: PointerEvent<HTMLElement>) {
    const d = drag.current;
    if (!d || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    auto.current = false;
    store.dispatch({
      type: 'viewport',
      viewport: { ...d.v, panX: d.v.panX + e.clientX - d.x, panY: d.v.panY + e.clientY - d.y },
    });
  }
  return {
    view,
    adjust,
    events: {
      ref: frame,
      onPointerDown: down,
      onPointerMove: move,
      onLostPointerCapture: () => {
        drag.current = null;
      },
    },
  };
}
