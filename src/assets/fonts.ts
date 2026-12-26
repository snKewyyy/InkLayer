import { useSyncExternalStore } from 'react';
import type { Font } from 'opentype.js';
export const builtIns = ['sans-serif', 'serif', 'monospace', 'cursive'];
let fonts = [
  ...builtIns,
  'Microsoft YaHei',
  'SimSun',
  'KaiTi',
  'SimHei',
  'FangSong',
  'Yu Gothic',
  'Arial',
  'Georgia',
  'Segoe UI',
];
const listeners = new Set<() => void>();
const maps = new Map<string, Font>();
export function useFonts() {
  return useSyncExternalStore(subscribe, () => fonts);
}
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
function add(names: string[]) {
  fonts = Array.from(new Set([...fonts, ...names]));
  listeners.forEach((f) => f());
}
export async function listFonts() {
  const host = window as Window & { queryLocalFonts?: () => Promise<{ family: string }[]> };
  if (!host.queryLocalFonts) throw Error();
  const list = await host.queryLocalFonts();
  if (!list.length) throw Error();
  add(list.map((f) => f.family));
}
export async function register(file: File) {
  if (file.size > 32 * 1024 * 1024) throw Error();
  const name = file.name.replace(/\.[^.]+$/, '');
  if (!name || !/\.(ttf|otf)$/i.test(file.name) || /[;"\\]/.test(name)) throw Error();
  const id = 'IL · ' + name;
  if (maps.has(id)) throw Error();
  const bytes = await file.arrayBuffer();
  const { parse } = await import('opentype.js');
  const font = parse(bytes);
  const face = new FontFace(JSON.stringify(id), bytes);
  await face.load();
  document.fonts.add(face);
  maps.set(id, font);
  add([id]);
  return id;
}
export function missing(name: string, text: string) {
  const font = maps.get(name);
  if (!font) return '';
  return Array.from(new Set(Array.from(text).filter((c) => c.trim() && !font.charToGlyphIndex(c))))
    .slice(0, 20)
    .join('');
}
export function unavailable(name: string) {
  if (builtIns.includes(name) || maps.has(name)) return false;
  if (typeof CanvasRenderingContext2D === 'undefined') return false;
  const ctx = document.createElement('canvas').getContext('2d')!;
  const measure = (f: string) => {
    ctx.font = '42px ' + f;
    return ctx.measureText('WWWiiii墨层あ123').width;
  };
  return ['monospace', 'serif', 'sans-serif'].every(
    (f) => measure(JSON.stringify(name) + ',' + f) === measure(f),
  );
}
