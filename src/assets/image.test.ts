// @vitest-environment node
import { expect, it } from 'vitest';
import { decodeImage } from './image';

function read(bytes: number[]) {
  const file = new File([new Uint8Array(bytes)], '图.png', { type: 'image/png' });
  return decodeImage(file, new AbortController().signal);
}

const png = [137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82];
it('拒绝能读出尺寸但缺少结束标记的 JPEG', async () => {
  await expect(
    read([255, 216, 255, 192, 0, 11, 8, 0, 8, 0, 8, 1, 1, 17, 0, 255, 218]),
  ).rejects.toThrow('损坏');
});
it('拒绝超出内存预算的图片头，不调用浏览器解码器', async () => {
  await expect(read([...png, 0, 0, 32, 0, 0, 0, 32, 1])).rejects.toThrow('万像素');
});
it('按文件内容识别伪装的格式和截断图片', async () => {
  await expect(read([...new TextEncoder().encode('<svg width="1"/>')])).rejects.toThrow(
    '静态 WebP',
  );
  await expect(read(png)).rejects.toThrow('损坏');
});
it('拒绝带动画标记的 WebP 和 APNG', async () => {
  const webp = [
    82, 73, 70, 70, 22, 0, 0, 0, 87, 69, 66, 80, 86, 80, 56, 88, 10, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0,
    0, 0, 0,
  ];
  await expect(read(webp)).rejects.toThrow('动图');
  await expect(
    read([...png, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 8, 97, 99, 84, 76]),
  ).rejects.toThrow('动图');
});
