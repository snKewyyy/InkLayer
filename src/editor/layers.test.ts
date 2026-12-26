import { expect, it } from 'vitest';
import { createEditorStore } from './store';
import { monologue, openLighthouse } from './testing/lighthouse';
it('orders, hides, locks, deletes, and repairs selection', () => {
  const { dispatch, getState } = createEditorStore();
  dispatch(openLighthouse);
  for (const id of ['a', 'b']) dispatch({ type: 'addText', layer: { ...monologue, id } });
  const cmd = { type: 'layer', id: 'b' } as const;
  dispatch({ ...cmd, action: 'down' });
  dispatch({ ...cmd, action: 'hide' });
  expect(getState().project?.layers[0]).toMatchObject({ id: 'b', visible: false });
  dispatch({ ...cmd, action: 'lock' });
  expect(dispatch({ ...cmd, action: 'remove' }).ok).toBe(false);
  dispatch({ ...cmd, action: 'lock' });
  dispatch({ ...cmd, action: 'remove' });
  expect(getState().session.selectedId).toBe('a');
});
it('undo/redo keeps viewport, rejects stale future after branching and resets on open', () => {
  const e = createEditorStore();
  e.dispatch(openLighthouse);
  e.dispatch({ type: 'addText', layer: monologue });
  e.dispatch({ type: 'viewport', viewport: { scale: 3, panX: 1, panY: 0 } });
  e.undo();
  expect(e.getState().project?.layers).toHaveLength(0);
  expect(e.getState().session.viewport.scale).toBe(3);
  e.redo();
  expect(e.getState().project?.layers).toHaveLength(1);
  e.undo();
  e.dispatch({ type: 'rename', name: 'next' });
  expect(e.canRedo()).toBe(false);
  e.dispatch(openLighthouse);
  expect(e.canUndo()).toBe(false);
});
it('preset restores a complete style in one step', () => {
  const e = createEditorStore();
  e.dispatch(openLighthouse);
  e.dispatch({ type: 'addText', layer: monologue });
  e.dispatch({
    type: 'preset',
    id: monologue.id,
    layer: { ...monologue, opacity: 0.5, style: { ...monologue.style, shadow: 5 } },
  });
  expect(e.getState().project?.layers[0]?.style.shadow).toBe(5);
  e.undo();
  expect(e.getState().project?.layers[0]).toEqual(monologue);
});
it('keeps saved-project limits consistent when editing', () => {
  const e = createEditorStore();
  e.dispatch(openLighthouse);
  e.dispatch({ type: 'addText', layer: monologue });
  const id = monologue.id;
  const before = e.getState();
  expect(e.dispatch({ type: 'setText', id, text: '星'.repeat(10001) }).ok).toBe(false);
  expect(e.dispatch({ type: 'setStyle', id, patch: { fontSize: 4097 } }).ok).toBe(false);
  expect(e.dispatch({ type: 'transform', id, patch: { width: 100001 } }).ok).toBe(false);
  expect(e.getState()).toBe(before);
});
