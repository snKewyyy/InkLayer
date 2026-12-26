import { chromium } from 'playwright';
import { preview } from 'vite';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const browser = await chromium.launch({ channel: process.env.INKLAYER_BROWSER || 'chrome' });
const server = await preview({ base: '/InkLayer/' });
try {
  for (const url of [
    pathToFileURL('build/offline/InkLayer.html').href,
    server.resolvedUrls.local[0],
  ]) {
    const local = url.startsWith('file:');
    if (!local) assert(url.includes('/InkLayer/'));
    const p = await browser.newPage();
    p.setDefaultTimeout(7000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('request', (r) => {
      if (!r.url().startsWith(url) && !r.url().startsWith('blob:') && !r.url().startsWith('data:'))
        errors.push('unexpected network request');
    });
    if (local) await p.context().setOffline(true);
    await p.goto(url);
    await p.locator('.empty').waitFor();
    assert(await p.locator('.studio-bar img').evaluate((el) => el.naturalWidth > 0));
    const data = await p.evaluate(() => {
      const c = globalThis.document.createElement('canvas');
      c.width = 800;
      c.height = 600;
      return c.toDataURL().split(',')[1];
    });
    await p.locator('.artboard input[type=file]').setInputFiles({
      name: '离线.png',
      mimeType: 'image/png',
      buffer: Buffer.from(data, 'base64'),
    });
    const click = (name) => p.getByRole('button', { name, exact: true }).first().click();
    await p.locator('.source-image').waitFor();
    await click('添加文字');
    await p.locator('#lines').fill('Offline 离线');
    if (process.env.INKLAYER_TEST_FONT) {
      await p.locator('input[accept=".ttf,.otf"]').setInputFiles(process.env.INKLAYER_TEST_FONT);
      await p.waitForFunction(() =>
        globalThis.document.querySelector('.properties select').value.startsWith('IL · '),
      );
    }
    await click('导出');
    const download = p.waitForEvent('download');
    await click('下载图片');
    const buf = fs.readFileSync(await (await download).path());
    assert.equal(buf.readUInt32BE(16), 800);
    assert.equal(buf.readUInt32BE(20), 600);
    assert.deepEqual(errors, []);
    console.log(local ? 'offline file' : 'nested path', 'launch, edit and PNG passed');
    await p.close();
  }
} finally {
  await server.close();
  await browser.close();
}
