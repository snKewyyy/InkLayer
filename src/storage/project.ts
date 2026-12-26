import type { Project } from '../editor/model';
import { initialState } from '../editor/model';
import { applyCommand } from '../editor/commands';

export function checkedProject(p: Project): Project {
  const bad = () => {
    throw Error('无效工程');
  };
  if (
    p.schemaVersion !== 1 ||
    !Array.isArray(p.assets) ||
    p.assets.length !== 1 ||
    !Array.isArray(p.layers) ||
    p.layers.length > 256 ||
    typeof p.name !== 'string' ||
    p.name.length > 256
  )
    throw Error('不支持的工程版本或内容');
  const a = p.assets[0];
  if (
    !a ||
    a.kind !== 'image' ||
    a.id !== p.backgroundId ||
    a.width !== p.canvas.width ||
    a.height !== p.canvas.height ||
    Math.max(a.width, a.height) > 32767 ||
    a.width * a.height > 67108864
  )
    return bad();
  const start = applyCommand(initialState(), { type: 'open', name: p.name, id: p.id, image: a });
  if (!start.ok) return bad();
  let state = start.state;
  for (const layer of p.layers) {
    if (
      layer.type !== 'text' ||
      typeof layer.visible !== 'boolean' ||
      typeof layer.locked !== 'boolean' ||
      typeof layer.text !== 'string' ||
      layer.text.length > 10000 ||
      layer.style.fontSize > 4096 ||
      layer.width > 100000 ||
      typeof layer.style.fill !== 'string' ||
      /[;"\\]/.test(layer.style.fontFamily)
    )
      return bad();
    const next = applyCommand(state, { type: 'addText', layer });
    if (!next.ok) return bad();
    state = next.state;
  }
  return state.project ?? bad();
}
export function parseProject(text: string) {
  if (text.length > 8000000) throw Error('工程过大');
  return checkedProject(JSON.parse(text));
}
export type Snapshot = { project: Project; file: File };
export function recovery(value?: Snapshot | null) {
  return new Promise<Snapshot | undefined>((resolve, reject) => {
    const request = indexedDB.open('InkLayer', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('snapshots');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction('snapshots', value === undefined ? 'readonly' : 'readwrite');
      const store = tx.objectStore('snapshots');
      const op =
        value === undefined
          ? store.get('last')
          : value === null
            ? store.delete('last')
            : store.put(value, 'last');
      tx.oncomplete = () => {
        db.close();
        resolve(value === undefined ? op.result : undefined);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}
