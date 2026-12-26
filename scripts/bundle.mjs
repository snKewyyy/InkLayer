import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { zipSync, unzipSync } from 'fflate';
const input = path.resolve(process.argv[2] || '');
const name = path.basename(input);
if (path.dirname(input) !== path.resolve('build') || !/^InkLayer-\d{8}-\d{6}$/.test(name))
  throw Error('Pass the directory returned by desktop/build.ps1.');
const version = JSON.parse(fs.readFileSync('package.json', 'utf8')).version;
const prefix = 'InkLayer-' + version;
const out = path.join('build', 'releases', prefix + name.slice('InkLayer'.length));
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.mkdirSync(out);
const hashes = [];
function write(suffix, bytes) {
  const file = prefix + '-' + suffix;
  fs.writeFileSync(path.join(out, file), bytes, { flag: 'wx' });
  hashes.push(createHash('sha256').update(bytes).digest('hex') + '  ' + file);
}
function archive(files) {
  const zipped = zipSync(files, { level: 6 });
  const read = unzipSync(zipped);
  for (const [file, data] of Object.entries(files)) {
    if (!data.equals(read[file])) throw Error('Archive mismatch: ' + file);
  }
  return zipped;
}
function tree(root, filter) {
  const files = {};
  for (const file of fs.readdirSync(root, { recursive: true })) {
    const key = file.replaceAll('\\', '/');
    const full = path.join(root, file);
    const stat = fs.lstatSync(full);
    if (stat.isSymbolicLink()) throw Error('Unexpected link: ' + file);
    if (stat.isFile() && filter(key)) files[key] = fs.readFileSync(full);
  }
  return files;
}
const source = {};
for (const file of [
  '.gitattributes',
  '.gitignore',
  '.prettierignore',
  '.prettierrc.json',
  'AGENTS.md',
  'README.md',
  'README.en.md',
  'LICENSE',
  'NOTICE.md',
  'CHANGELOG.md',
  'CONTRIBUTING.md',
  'SECURITY.md',
  'package.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  'tsconfig.json',
  'tsconfig.app.json',
  'tsconfig.node.json',
  'index.html',
  'eslint.config.js',
  'vite.config.ts',
  'assets/branding/版本记录.md',
  'assets/branding/InkLayer_icon_v003.png',
  'assets/branding/InkLayer_wordmark_v002.png',
  'docs/screenshots/editor-v001.png',
]) {
  source[file] = fs.readFileSync(file);
}
for (const [root, pattern] of Object.entries({
  src: /\.(tsx?|css)$/,
  docs: /^[^/]+\.md$/,
  desktop: /\.(cs|ps1|manifest|txt)$/,
  tests: /\.mjs$/,
  scripts: /\.mjs$/,
  '.github': /\.(md|yml)$/,
})) {
  for (const [file, bytes] of Object.entries(tree(root, (f) => pattern.test(f))))
    source[root + '/' + file] = bytes;
}
for (const [file, bytes] of Object.entries(source)) {
  if (
    !file.endsWith('.png') &&
    /[A-Z]:[\\/]Users[\\/]|[\\/]\.codex[\\/]|-----BEGIN [A-Z ]*PRIVATE KEY-----/i.test(
      bytes.toString(),
    )
  )
    throw Error('Review ' + file);
}
write('Source.zip', archive(source));
write(
  'Site.zip',
  archive({
    ...tree('dist', () => true),
    LICENSE: source.LICENSE,
    'NOTICE.md': source['NOTICE.md'],
  }),
);
const offline = tree('build/offline', (key) =>
  ['InkLayer.html', 'NOTICE.md', 'LICENSE', 'THIRD_PARTY_LICENSES.md'].includes(key),
);
if (Object.keys(offline).length !== 4) throw Error('Build offline assets first');
write('Offline.zip', archive(offline));
const portable = fs.readFileSync(input + '-win-x64.zip');
// Windows PowerShell can produce ZIP entry names with backslashes.
const expanded = Object.fromEntries(
  Object.entries(unzipSync(portable)).map(([key, data]) => [key.replaceAll('\\', '/'), data]),
);
for (const file of [
  'InkLayer.exe',
  'WebView2Loader.dll',
  'www/index.html',
  'www/THIRD_PARTY_LICENSES.md',
]) {
  if (!expanded[file] || !fs.readFileSync(path.join(input, file)).equals(expanded[file]))
    throw Error('Bad portable archive: ' + file);
}
write('Windows-x64-Portable.zip', portable);
write('Windows-x64-Setup.exe', fs.readFileSync(input + '-Setup.exe'));
fs.writeFileSync(path.join(out, 'SHA256SUMS.txt'), hashes.join('\n') + '\n');
console.log(out, Object.keys(source).length, 'source files');
