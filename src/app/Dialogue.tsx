import { t } from '../locales';
import { useRef, useState } from 'react';
import { useEditorStore } from './editorContext';
import type { TextLayer } from '../editor/model';
export function Dialogue({ layer, open }: { layer: TextLayer | null; open: boolean }) {
  const store = useEditorStore();
  const composing = useRef(false);
  const [draft, setDraft] = useState<string | null>(null);
  function commit(text: string) {
    if (layer) store.dispatch({ type: 'setText', id: layer.id, text });
    setDraft(null);
  }
  return (
    <textarea
      id="lines"
      maxLength={10000}
      hidden={!open}
      disabled={!layer || layer.locked}
      value={draft ?? layer?.text ?? ''}
      placeholder={layer ? t('输入台词…') : t('选择文字图层后编辑台词')}
      onCompositionStart={() => {
        composing.current = true;
      }}
      onCompositionEnd={(e) => {
        composing.current = false;
        commit(e.currentTarget.value);
      }}
      onChange={(e) => (composing.current ? setDraft(e.target.value) : commit(e.target.value))}
    />
  );
}
