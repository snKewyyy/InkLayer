import type { Project } from './model';
import { checkedProject } from '../storage/project';
import { createStore } from 'zustand/vanilla';
import { applyCommand, type Command } from './commands';
import { initialState, type EditorState } from './model';

export function createEditorStore() {
  const store = createStore(initialState);
  const past: EditorState[] = [],
    future: EditorState[] = [];
  function travel(from: EditorState[], to: EditorState[]) {
    const next = from.pop();
    if (!next) return;
    const now = store.getState();
    to.push(now);
    store.setState({ ...next, session: { ...next.session, viewport: now.session.viewport } }, true);
  }
  return {
    getState: store.getState,
    restore(input: Project) {
      const project = checkedProject(input);
      past.length = 0;
      future.length = 0;
      store.setState(
        {
          project,
          session: { ...initialState().session, selectedId: project.layers.at(-1)?.id ?? null },
        },
        true,
      );
      return { ok: true };
    },
    canUndo: () => past.length > 0,
    canRedo: () => future.length > 0,
    undo: () => travel(past, future),
    redo: () => travel(future, past),
    getInitialState: store.getInitialState,
    subscribe: store.subscribe,
    dispatch(command: Command) {
      const current = store.getState();
      const result = applyCommand(current, command);
      if (result.ok && result.state !== current) {
        if (command.type === 'open' || command.type === 'close') {
          past.length = 0;
          future.length = 0;
        } else if (result.state.project !== current.project) {
          past.push(current);
          if (past.length > 100) past.shift();
          future.length = 0;
        }
        store.setState(result.state, true);
      }
      return result;
    },
  };
}

export type EditorStore = ReturnType<typeof createEditorStore>;
