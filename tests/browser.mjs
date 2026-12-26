import { createServer, preview } from 'vite';
import fs from 'node:fs';
import { chromium } from 'playwright';
fs.mkdirSync('test-results', { recursive: true });
import assert from 'node:assert/strict';
// Keep the visible canvas and the PNG encoder on one raster backend
// during the byte-for-byte comparison, even on virtual Windows displays.
const b = await chromium.launch({
  channel: process.env.INKLAYER_BROWSER || 'chrome',
  args: process.env.INKLAYER_NATIVE_GPU ? [] : ['--disable-accelerated-2d-canvas'],
});
const path = 'test-results/';
try {
  for (const prod of [false, true]) {
    const s = prod ? await preview() : await createServer();
    try {
      if (!prod) await s.listen();
      const p = await b.newPage({ viewport: { width: 1280, height: 720 }, locale: 'zh-CN' });
      const issues = [];
      p.setDefaultTimeout(15000);
      p.on('pageerror', (e) => issues.push(e.message));
      p.on('request', (r) => {
        if (!/^(blob:|data:|http:\/\/127\.0\.0\.1:)/.test(r.url())) issues.push('external request');
      });
      p.on('response', (r) => {
        if (r.status() >= 400) issues.push('HTTP ' + r.status());
      });
      await p.addInitScript(() => {
        const create = URL.createObjectURL.bind(URL),
          release = URL.revokeObjectURL.bind(URL);
        globalThis.urls = new Set();
        URL.createObjectURL = (f) => {
          const u = create(f);
          globalThis.urls.add(u);
          return u;
        };
        URL.revokeObjectURL = (u) => {
          globalThis.urls.delete(u);
          release(u);
        };
      });
      await p.goto(s.resolvedUrls.local[0]);
      const shot = async (n) => {
        let i = 1;
        while (fs.existsSync(path + n + i + '.png')) i++;
        await p.mouse.move(0, 0);
        await p.screenshot({ path: path + n + i + '.png' });
      };
      const choose = async (f) => {
        const fc = p.waitForEvent('filechooser');
        await p
          .getByRole('button', {
            name: (await p.locator('.source-image').count()) ? '换图' : '选择图片',
            exact: true,
          })
          .click();
        await (await fc).setFiles(f);
      };
      const generate = async (type, w, h) => {
        const bytes = await p.evaluate(
          ({ type, w, h }) => {
            const c = globalThis.document.createElement('canvas');
            c.width = w;
            c.height = h;
            const g = c.getContext('2d');
            g.scale(w / 1024, h / 1536);
            const box = (x, y, a, b, color) => {
              g.fillStyle = color;
              g.fillRect(x, y, a, b);
            };
            const sky = g.createLinearGradient(0, 0, 160, 1050);
            sky.addColorStop(0, '#8896d6');
            sky.addColorStop(0.65, '#ffd1b6');
            sky.addColorStop(1, '#fff4ca');
            box(0, 0, 1024, 1536, sky);
            g.fillStyle = '#fff5d5';
            g.beginPath();
            g.ellipse(725, 560, (145 * (h / 1536)) / (w / 1024), 145, 0, 0, Math.PI * 2);
            g.fill();
            box(0, 900, 1024, 640, '#406081');
            for (let i = 0; i < 10; i++)
              box(595 + i * 10, 915 + 15 * i, 265 - i * 20, 5, '#fbc999');
            const poly = (color, ...pts) => {
              g.fillStyle = color;
              g.beginPath();
              for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
              g.closePath();
              g.fill();
            };
            poly('#243657', 0, 950, 390, 890, 710, 1230, 1024, 1280, 1024, 1536, 0, 1536);
            poly('#fff4dc', 314, 510, 396, 510, 433, 933, 278, 933);
            box(307, 543, 95, 66, '#bc5262');
            box(298, 431, 114, 98, '#293755');
            box(317, 445, 76, 64, '#ffdf84');
            poly('#293755', 277, 432, 355, 360, 433, 432);
            for (const x of [0, 964]) for (const y of [0, 1476]) box(x, y, 60, 60, '#ffd275');
            return c.toDataURL(type).split(',')[1];
          },
          { type, w, h },
        );
        return {
          buffer: Buffer.from(bytes, 'base64'),
          mimeType: type,
          name: '灯塔.海边.' + type.split('/')[1],
        };
      };
      const png = await generate('image/png', 1024, 1536);
      const check = async (w, h) => {
        await p.getByText('尺寸 ' + w + ' × ' + h, { exact: true }).waitFor();
        await p.locator('.source-image').evaluate((img) => img.decode());
        assert.deepEqual(
          await p.locator('.source-image').evaluate((img) => [img.naturalWidth, img.naturalHeight]),
          [w, h],
        );
        assert.equal(await p.evaluate(() => globalThis.urls.size), 1);
        assert.equal(
          await p.evaluate(() => globalThis.document.body.scrollWidth - globalThis.innerWidth),
          0,
        );
      };
      await p.locator('.empty').waitFor();
      if (prod) await shot('empty-');
      await choose(png);
      await check(1024, 1536);
      if (!prod) {
        console.log('dev: PNG ok');
        continue;
      }
      const click = async (name) => p.getByRole('button', { name, exact: true }).first().click();
      const img = p.locator('.source-image');
      const rect = await img.boundingBox();
      await p.mouse.move(590, 240);
      await p.mouse.wheel(0, -250);
      await p.waitForTimeout(200);
      assert((await img.boundingBox()).width > rect.width);
      await click('适应窗口');
      await click('添加文字');
      await p.locator('#lines').fill('灯塔亮了。\n我们回去吧。');
      const box = p.locator('.text-box').first();
      const before = await box.boundingBox();
      await p.mouse.move(before.x + 10, before.y + 8);
      await p.mouse.down();
      await p.mouse.move(before.x + 37, before.y - 35, { steps: 6 });
      await p.mouse.up();
      await p.waitForTimeout(100);
      assert((await box.boundingBox()).x > before.x + 20);
      await click('复制图层');
      assert.equal(await p.locator('.text-box').count(), 2);
      await click('删除图层');
      await shot('studio-');
      await click('锁定');
      assert(await p.locator('#lines').isDisabled());
      await click('解锁');
      await click('隐藏');
      assert(!(await box.isVisible()));
      await click('显示');
      for (const mode of ['size', 'rotate']) {
        const handle = await p.locator('[data-mode=' + mode + ']').boundingBox();
        const x = handle.x + handle.width / 2,
          y = handle.y + handle.height / 2;
        const read = () => box.evaluate((el) => el.style.cssText);
        const old = await read();
        await p.mouse.move(x, y);
        await p.mouse.down();
        await p.mouse.move(x + 34, y - 16, { steps: 5 });
        await p.mouse.up();
        assert.notEqual(await read(), old);
        await click('撤销');
        assert.equal(await read(), old);
      }
      if (process.env.INKLAYER_TEST_FONT) {
        await p.locator('input[accept=".ttf,.otf"]').setInputFiles(process.env.INKLAYER_TEST_FONT);
        const fonts = p.locator('.properties select').first();
        await p.waitForFunction(() =>
          globalThis.document.querySelector('.properties select').value.startsWith('IL · '),
        );
        await click('收藏字体');
        await fonts.selectOption('sans-serif');
        console.log('FontFace import, favorite, reset OK');
      }
      for (const width of [1920, 1024, 640, 1280]) {
        await p.setViewportSize({ width, height: width === 1920 ? 1080 : 720 });
        await p.waitForTimeout(130);
        assert.equal(
          await p.evaluate(
            () => globalThis.document.documentElement.scrollWidth - globalThis.innerWidth,
          ),
          0,
        );
        if (width === 640) await shot('compact-');
      }
      console.log('resize, rotate, undo, visibility, lock, viewports OK');

      await click('样式');
      for (const name of ['描边 0', '阴影 0', '发光 0'])
        await p.getByLabel(name, { exact: true }).fill('4');
      await p.getByLabel('渐变', { exact: true }).check();
      await shot('effects-');

      await p.getByLabel('压暗 0', { exact: true }).fill('0.65');
      await p.getByLabel('模糊 0', { exact: true }).fill('8');
      await shot('background-');
      await click('撤销');
      await click('撤销');
      await p.getByLabel('压暗 0', { exact: true }).waitFor();
      await p.getByLabel('模糊 0', { exact: true }).waitFor();

      for (const format of ['png', 'layer', 'jpeg']) {
        await click('导出');
        await p.locator('dialog[open] select').selectOption(format);
        const done = p.waitForEvent('download');
        await click('下载图片');
        const d = await done;
        assert.equal(await p.locator('body > canvas').count(), 0);
        const bytes = fs.readFileSync(await d.path());
        const data = await p.evaluate(
          async ({ base, format }) => {
            const i = new globalThis.Image();
            i.src = 'data:image/' + (format === 'jpeg' ? 'jpeg' : 'png') + ';base64,' + base;
            await i.decode();
            const c = globalThis.document.createElement('canvas');
            c.width = i.width;
            c.height = i.height;
            const g = c.getContext('2d');
            g.drawImage(i, 0, 0);
            const blank = g.getImageData(0, 0, 1, 1).data[3];
            let diff = 0;
            if (format === 'layer') {
              const a = g.getImageData(0, 0, c.width, c.height).data;
              const b = globalThis.document
                .querySelector('canvas.overlay')
                .getContext('2d')
                .getImageData(0, 0, c.width, c.height).data;
              let maxDelta = 0;
              const bounds = (pixels) => {
                let left = c.width,
                  top = c.height,
                  right = -1,
                  bottom = -1;
                for (let n = 0; n < pixels.length / 4; n++) {
                  if (!pixels[4 * n + 3]) continue;
                  left = Math.min(left, n % c.width);
                  right = Math.max(right, n % c.width);
                  top = Math.min(top, Math.floor(n / c.width));
                  bottom = Math.max(bottom, Math.floor(n / c.width));
                }
                return [left, top, right, bottom];
              };
              for (let k = 3; k < a.length; k += 4) {
                if (a[k] !== b[k]) diff++;
                maxDelta = Math.max(maxDelta, Math.abs(a[k] - b[k]));
              }
              if (diff || bounds(a)[2] < 0) {
                throw Error(JSON.stringify({ diff, maxDelta, png: bounds(a), preview: bounds(b) }));
              }
            }
            return [i.width, i.height, blank, diff];
          },
          { base: bytes.toString('base64'), format },
        );
        assert.deepEqual(data, [1024, 1536, format === 'layer' ? 0 : 255, 0]);
        console.log(format, data);
      }

      const saving = p.waitForEvent('download');
      await click('保存工程');
      const doc = fs.readFileSync(await (await saving).path());
      assert.equal(JSON.parse(doc).layers.length, 1);
      p.on('dialog', (d) => d.accept());
      await click('工程管理');
      const fc = p.waitForEvent('filechooser');
      await click('打开工程');
      await (
        await fc
      ).setFiles({ name: 'test.inklayer.json', mimeType: 'application/json', buffer: doc });
      const origin = p.waitForEvent('filechooser');
      await click('关联原图');
      await (await origin).setFiles(png);
      await p.locator('dialog[open]').waitFor({ state: 'hidden' });
      assert.equal(await p.locator('.text-box').count(), 1);
      await click('工程管理');
      await p.getByLabel('本机自动备份（含底图）').check();
      await click('关闭');
      await p.waitForTimeout(1200);
      await p.reload();
      await click('工程管理');
      await click('恢复最近工程');
      await p.locator('.text-box').first().waitFor();
      console.log('JSON relink, recovery OK');

      await click('差分与批量');
      await click('保存当前差分');
      await click('关闭');
      await p.locator('#lines').fill('下一段');
      await click('差分与批量');
      await click('保存当前差分');
      await shot('variants-');
      const z = p.waitForEvent('download');
      await click('导出 ZIP');
      const { unzipSync } = await import('fflate');
      const variants = unzipSync(fs.readFileSync(await (await z).path()));
      const texts = Object.entries(variants)
        .filter(([name]) => name.endsWith('.json'))
        .map(([, v]) => JSON.parse(Buffer.from(v).toString()).layers[0].text);
      assert.equal(texts.length, 2);
      assert.notEqual(texts[0], texts[1]);
      console.log('ZIP snapshot isolation OK');
      await click('关闭');
      const unchanged = await p.locator('#lines').inputValue();
      await click('设置');
      const languages = p.getByLabel('Language');
      await languages.selectOption('en');
      await p.getByLabel('Theme').selectOption('light');
      await click('Close');
      await p.getByText('Add text', { exact: true }).waitFor();
      await shot('English-');
      await click('Settings');
      await languages.selectOption('ja');
      await click('閉じる');
      await p.getByText('文字を追加', { exact: true }).waitFor();
      assert.equal(await p.locator('#lines').inputValue(), unchanged);
      await shot('Japanese-');
      await click('設定');
      await languages.selectOption('zh-CN');
      await p.getByLabel('主题').selectOption('dark');
      await click('关闭');
      console.log('3 languages, theme, retained user input');

      await p.evaluate(() => {
        globalThis.indexedDB.open = () => {
          throw Error('quota');
        };
      });
      await p.locator('#lines').fill('test recovery failure');
      await p.getByText('自动保存失败，请手动保存', { exact: false }).first().waitFor();
      await click('关闭提示');
      console.log('visible backup failure warning OK');
      // Reopen in a fresh page so that temporary download URLs do not affect asset counts.
      await p.reload();
      await p.locator('.empty').waitFor();
      const big = await generate('image/png', 4096, 4096);
      const wide = await generate('image/webp', 1536, 1024);
      const start = Date.now();
      for (let i = 0; i < 3; i++) {
        await choose(wide);
        await check(1536, 1024);
        await choose(big);
        await check(4096, 4096);
      }
      await click('添加文字');
      await p.locator('#lines').fill('灯塔亮了。'.repeat(400));
      assert.equal((await p.locator('#lines').inputValue()).length, 2000);
      await click('导出');
      const large = p.waitForEvent('download');
      await click('下载图片');
      const buf = fs.readFileSync(await (await large).path());
      assert.equal(buf.readUInt32BE(16), 4096);
      assert.equal(buf.readUInt32BE(20), 4096);
      console.log(
        '3 large swaps, one live source URL, 2000 chars, 4096 square PNG in ms',
        Date.now() - start,
      );
      console.log('checks complete', issues);
      assert.deepEqual(issues, []);
    } finally {
      await s.close();
    }
  }
} finally {
  await b.close();
}
