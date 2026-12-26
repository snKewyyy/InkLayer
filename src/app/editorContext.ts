import { createContext, useContext } from 'react';
import { useStore } from 'zustand';
import type { EditorState } from '../editor/model';
import type { EditorStore } from '../editor/store';

export const EditorContext = createContext<EditorStore | null>(null);

export function useEditorStore() {
  const store = useContext(EditorContext);
  if (!store) throw new Error('编辑器尚未初始化');
  return store;
}

export function useEditor<T>(select: (state: EditorState) => T): T {
  return useStore(useEditorStore(), select);
}
import type { useImageImport } from './useImageImport';
export const ImageContext = createContext<ReturnType<typeof useImageImport> | null>(null);
export function useImage() {
  const data = useContext(ImageContext);
  if (!data) throw Error('Missing image provider');
  return data;
}
