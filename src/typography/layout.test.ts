import { it, expect } from 'vitest';
import { makeText, wrap } from './layout';
it('preserves blank lines, emoji, and punctuation', () => {
  expect(wrap('ab。c\n\n🧑‍🎨', 2, (t) => t.length)).toEqual(['ab。', 'c', '', '🧑‍🎨']);
  expect(makeText({ width: 1024, height: 1536 }, 'txt')).toMatchObject({
    width: 500,
    bottom: 90,
    centerX: 275,
  });
});
it('keeps opening punctuation off the end of a wrapped line', () => {
  expect(wrap('灯「塔」', 2, (t) => t.length)).toEqual(['灯', '「塔」']);
});
