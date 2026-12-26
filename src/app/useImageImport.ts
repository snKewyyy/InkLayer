import { t } from '../locales';
import type { Project } from '../editor/model';
import { useEffect, useRef, useState } from 'react';
import { decodeImage, ImportError } from '../assets/image';
import { useEditor, useEditorStore } from './editorContext';

export function useImageImport() {
  const store = useEditorStore();
  const backgroundId = useEditor((state) => state.project?.backgroundId);
  const [asset, setAsset] = useState<{
    id: string;
    url: string;
    file: File;
    width: number;
    height: number;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);
  const currentURL = useRef<string | null>(null);

  useEffect(() => {
    const clear = () => {
      request.current?.abort();
      if (currentURL.current) URL.revokeObjectURL(currentURL.current);
      currentURL.current = null;
    };
    const unsubscribe = store.subscribe((next, previous) => {
      if (previous.project && !next.project) {
        clear();
        setAsset(null);
        setLoading(false);
        setError('');
      }
    });
    return () => {
      unsubscribe();
      clear();
    };
  }, [store]);

  async function load(files: FileList | File[], saved?: Project) {
    if (!files.length) return false;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    const previous = store.getState().project?.backgroundId;
    setLoading(true);
    setError('');
    let candidate: string | undefined;
    try {
      const file = files[0];
      if (files.length !== 1 || !file) throw new ImportError(t('一次只能导入一张图片。'));
      const decoded = await decodeImage(file, signal);
      candidate = decoded.url;
      const project = store.getState().project;
      if (signal.aborted || project?.backgroundId !== previous) return false;
      if (project?.layers.length && !window.confirm(t('打开新图片会清空当前文字图层。继续吗？')))
        return false;
      const id = crypto.randomUUID();
      if (saved && (saved.canvas.width !== decoded.width || saved.canvas.height !== decoded.height))
        throw new ImportError(t('底图尺寸不一致'));
      const result = saved
        ? store.restore({
            ...saved,
            backgroundId: id,
            assets: [
              {
                id,
                kind: 'image',
                fileName: file.name,
                width: decoded.width,
                height: decoded.height,
              },
            ],
          })
        : store.dispatch({
            type: 'open',
            id: crypto.randomUUID(),
            name: file.name.replace(/\.[^.]+$/, '').trim() || t('未命名工程'),
            image: { id, fileName: file.name, width: decoded.width, height: decoded.height },
          });
      if (!result.ok) throw new ImportError(t('图片信息无效，无法创建工程。'));
      const oldURL = currentURL.current;
      currentURL.current = candidate;
      setAsset({ id, ...decoded, file });
      candidate = undefined;
      if (oldURL) URL.revokeObjectURL(oldURL);
      return true;
    } catch (e) {
      if (!signal.aborted)
        setError(e instanceof ImportError ? t(e.message) : t('读取失败，请检查图片是否完整。'));
      return false;
    } finally {
      if (candidate) URL.revokeObjectURL(candidate);
      if (!signal.aborted) setLoading(false);
    }
  }
  return {
    asset: asset?.id === backgroundId ? asset : null,
    loading,
    error,
    load,
    dismiss: () => setError(''),
  };
}
