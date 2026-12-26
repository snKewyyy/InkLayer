import { it, expect } from 'vitest';
import { parseProject } from './project';
import { openLighthouse, monologue } from '../editor/testing/lighthouse';
import { createEditorStore } from '../editor/store';
it('preserves the v1 project and rejects broken references and future versions', () => {
  const e = createEditorStore();
  e.dispatch(openLighthouse);
  e.dispatch({ type: 'addText', layer: monologue });
  const p = e.getState().project;
  expect(parseProject(JSON.stringify(p))).toEqual(p);
  for (const partial of [
    { schemaVersion: 2 },
    { backgroundId: 'wrong' },
    { layers: [monologue, monologue] },
    { layers: [{ ...monologue, text: 3 }] },
  ])
    expect(() => parseProject(JSON.stringify({ ...p, ...partial }))).toThrow();
});
