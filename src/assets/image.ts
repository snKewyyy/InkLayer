export class ImportError extends Error {}

const damaged = '图片损坏或不完整，请重新选择。';
const animated = '暂不支持动图，请选择静态图片。';
const unsupported = '请选择 PNG、JPEG 或静态 WebP 图片。';

// A single decoded RGBA surface can require 256 MiB at this size.
function checkSize(width: number, height: number) {
  if (!width || !height) throw new ImportError(damaged);
  if (Math.max(width, height) > 32767) throw new ImportError('图片单边不能超过 32767 像素。');
  if (width * height > 64 * 1024 * 1024) {
    throw new ImportError('图片超过 6710 万像素，请先缩小副本再导入。');
  }
}

// Browsers may display a partially downloaded JPEG. Require an end marker after
// the main frame, allowing trailing camera metadata and skipping EXIF thumbnails.
async function checkJpegEnd(file: Blob, frame: number, signal: AbortSignal) {
  for (let end = file.size; end > frame + 1; end -= 65536) {
    signal.throwIfAborted();
    const start = Math.max(frame, end - 65537);
    const bytes = new Uint8Array(await file.slice(start, end).arrayBuffer());
    for (let i = bytes.length - 1; i > 0; i--) {
      if (bytes[i] === 0xd9 && bytes[i - 1] === 0xff) return;
    }
  }
  throw new ImportError(damaged);
}

// Read small windows, skipping over potentially large ComfyUI metadata chunks.
async function inspect(file: Blob, signal: AbortSignal) {
  let start = 0;
  let buffer = new ArrayBuffer(0);
  async function read(offset: number, length: number) {
    signal.throwIfAborted();
    if (offset + length > file.size) throw new ImportError(damaged);
    if (offset < start || offset + length > start + buffer.byteLength) {
      start = offset;
      buffer = await file.slice(start, start + 4096).arrayBuffer();
    }
    return new DataView(buffer, offset - start, length);
  }
  if (file.size < 12) throw new ImportError(damaged);
  const head = await read(0, 12);
  const magic = head.getUint32(0);
  if (magic === 0x89504e47 && head.getUint32(4) === 0x0d0a1a0a) {
    const ihdr = await read(12, 12);
    if (ihdr.getUint32(0) !== 0x49484452 || head.getUint32(8) !== 13)
      throw new ImportError(damaged);
    checkSize(ihdr.getUint32(4), ihdr.getUint32(8));
    for (let offset = 33; offset < file.size;) {
      const chunk = await read(offset, 8);
      const type = chunk.getUint32(4);
      if (type === 0x6163544c) throw new ImportError(animated); // acTL
      offset += 12 + chunk.getUint32(0);
      if (offset > file.size) throw new ImportError(damaged);
      if (type === 0x49454e44) return 'image/png'; // IEND
    }
    throw new ImportError(damaged);
  }
  if (magic === 0x52494646 && head.getUint32(8) === 0x57454250) {
    if (head.getUint32(4, true) + 8 > file.size) throw new ImportError(damaged);
    const chunk = await read(12, Math.min(18, file.size - 12));
    if (chunk.byteLength < 13) throw new ImportError(damaged);
    switch (chunk.getUint32(0)) {
      case 0x56503858: {
        // VP8X
        if (chunk.byteLength < 18) throw new ImportError(damaged);
        if (chunk.getUint8(8) & 2) throw new ImportError(animated);
        const dimension = (i: number) =>
          1 + chunk.getUint16(i, true) + chunk.getUint8(i + 2) * 65536;
        checkSize(dimension(12), dimension(15));
        break;
      }
      case 0x5650384c: {
        // VP8L
        const bits = chunk.getUint32(9, true);
        checkSize((bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1);
        break;
      }
      case 0x56503820: // VP8
        if (chunk.byteLength < 18) throw new ImportError(damaged);
        checkSize(chunk.getUint16(14, true) & 0x3fff, chunk.getUint16(16, true) & 0x3fff);
        break;
      default:
        throw new ImportError(damaged);
    }
    return 'image/webp';
  }
  if (head.getUint16(0) === 0xffd8) {
    for (let offset = 2; offset < file.size;) {
      const marker = await read(offset, 4);
      if (marker.getUint8(0) !== 0xff) break;
      const code = marker.getUint8(1);
      if (code === 0xff) {
        offset++;
        continue;
      }
      if (code === 0xda || code === 0xd9) break;
      if (code >= 0xc0 && code <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(code)) {
        const size = await read(offset + 5, 4);
        checkSize(size.getUint16(2), size.getUint16(0));
        await checkJpegEnd(file, offset + 9, signal);
        return 'image/jpeg';
      }
      const length = marker.getUint16(2);
      if (length < 2) break;
      offset += length + 2;
    }
    throw new ImportError(damaged);
  }
  throw new ImportError(unsupported);
}

export async function decodeImage(file: File, signal: AbortSignal) {
  const mime = await inspect(file, signal);
  signal.throwIfAborted();
  const url = URL.createObjectURL(file.slice(0, file.size, mime));
  const image = new Image();
  const cancel = () => image.removeAttribute('src');
  signal.addEventListener('abort', cancel);
  try {
    image.src = url;
    await image.decode();
    signal.throwIfAborted();
    // Chromium reports natural dimensions after applying EXIF orientation.
    const { naturalWidth: width, naturalHeight: height } = image;
    checkSize(width, height);
    return { url, width, height };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error instanceof ImportError ? error : new ImportError(damaged);
  } finally {
    signal.removeEventListener('abort', cancel);
  }
}
