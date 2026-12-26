import { build } from 'vite';
import fs from 'node:fs';
const result = await build({
  build: {
    write: false,
    assetsInlineLimit: 10000000,
    modulePreload: false,
    cssCodeSplit: false,
    rolldownOptions: { output: { codeSplitting: false } },
  },
});
const output = (Array.isArray(result) ? result : [result]).flatMap((r) => r.output);
function one(test) {
  const items = output.filter(test);
  if (items.length !== 1) throw Error('Unexpected build assets: ' + output.map((i) => i.fileName));
  return items[0];
}
const code = one((i) => i.type === 'chunk').code;
const css = one((i) => i.fileName.endsWith('.css')).source;
const html = one((i) => i.fileName === 'index.html').source;
const content = html
  .replace(
    /<script [^>]*src="[^"]+"[^>]*><\/script>/,
    () => '<script type="module">' + code.replace(/<\/script/gi, '<\\/script') + '</script>',
  )
  .replace(/<link rel="stylesheet"[^>]*>/, () => '<style>' + css + '</style>');
if (
  content.length < code.length ||
  !content.includes('<style>') ||
  output.some((i) => i.fileName.endsWith('.png'))
)
  throw Error('Incomplete inline build');
fs.mkdirSync('build/offline', { recursive: true });
fs.writeFileSync('build/offline/InkLayer.html', content);
fs.writeFileSync(
  'build/offline/THIRD_PARTY_LICENSES.md',
  one((i) => i.fileName === 'THIRD_PARTY_LICENSES.md').source,
);
for (const f of ['LICENSE', 'NOTICE.md']) fs.copyFileSync(f, 'build/offline/' + f);
console.log('Built build/offline/InkLayer.html');
