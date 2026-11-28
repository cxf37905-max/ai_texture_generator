import { unzlibSync, zlibSync } from 'fflate';

export interface PngRaster {
  width: number;
  height: number;
  bitDepth: number;
  colorType: number;
  channels: number;
  pixels: Uint8Array;
  chunks: { type: string; bytes: Uint8Array }[];
}

function joinBytes(parts: Uint8Array[]) {
  const bytes = new Uint8Array(
    parts.reduce((sum, part) => sum + part.length, 0)
  );
  let offset = 0;
  for (const part of parts) {
    bytes.set(part, offset);
    offset += part.length;
  }
  return bytes;
}

function pngChunk(type: string, payload: Uint8Array) {
  const chunk = new Uint8Array(payload.length + 12);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, payload.length);
  for (let i = 0; i < 4; i++) chunk[4 + i] = type.charCodeAt(i);
  chunk.set(payload, 8);
  let crc = 0xffffffff;
  for (let i = 4; i < chunk.length - 4; i++) {
    crc ^= chunk[i];
    for (let bit = 0; bit < 8; bit++)
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  view.setUint32(chunk.length - 4, (crc ^ 0xffffffff) >>> 0);
  return chunk;
}

export function readPngRaster(bytes: Uint8Array): PngRaster {
  if (bytes.length < 33 || bytes[0] !== 137 || bytes[1] !== 80)
    throw new Error('Invalid PNG image.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint32(16),
    height = view.getUint32(20);
  const bitDepth = bytes[24],
    colorType = bytes[25];
  const channels = ({ 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 } as Record<number, number>)[
    colorType
  ];
  if (
    !width ||
    !height ||
    !channels ||
    ![1, 2, 4, 8, 16].includes(bitDepth) ||
    bytes[28] !== 0
  )
    throw new Error(
      'This PNG layout cannot be edited without losing its original precision.'
    );
  const chunks: PngRaster['chunks'] = [];
  const compressed: Uint8Array[] = [];
  for (let offset = 8; offset < bytes.length; ) {
    if (offset + 12 > bytes.length) throw new Error('Invalid PNG chunk.');
    const length = view.getUint32(offset);
    if (offset + length + 12 > bytes.length)
      throw new Error('Invalid PNG chunk size.');
    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8));
    if (type === 'IDAT')
      compressed.push(bytes.subarray(offset + 8, offset + length + 8));
    else if (type !== 'IHDR' && type !== 'IEND')
      chunks.push({ type, bytes: bytes.slice(offset, offset + length + 12) });
    offset += length + 12;
  }
  const stride = Math.ceil((width * channels * bitDepth) / 8);
  const step = Math.max(1, Math.ceil((channels * bitDepth) / 8));
  const scanlines = unzlibSync(joinBytes(compressed));
  if (scanlines.length !== (stride + 1) * height)
    throw new Error('Invalid PNG pixel count.');
  const pixels = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = scanlines[y * (stride + 1)];
    if (filter > 4) throw new Error(`Invalid PNG filter: ${filter}.`);
    for (let x = 0; x < stride; x++) {
      const index = y * stride + x;
      const left = x >= step ? pixels[index - step] : 0;
      const above = y ? pixels[index - stride] : 0;
      const diagonal = y && x >= step ? pixels[index - stride - step] : 0;
      let correction = 0;
      if (filter === 1) correction = left;
      if (filter === 2) correction = above;
      if (filter === 3) correction = Math.floor((left + above) / 2);
      if (filter === 4) {
        const prediction = left + above - diagonal;
        const a = Math.abs(prediction - left),
          b = Math.abs(prediction - above),
          c = Math.abs(prediction - diagonal);
        correction = a <= b && a <= c ? left : b <= c ? above : diagonal;
      }
      pixels[index] = scanlines[y * (stride + 1) + x + 1] + correction;
    }
  }
  return { width, height, bitDepth, colorType, channels, pixels, chunks };
}

export function writePngRaster(raster: PngRaster) {
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, raster.width);
  view.setUint32(4, raster.height);
  header[8] = raster.bitDepth;
  header[9] = raster.colorType;
  const stride = Math.ceil(
    (raster.width * raster.channels * raster.bitDepth) / 8
  );
  const scanlines = new Uint8Array((stride + 1) * raster.height);
  for (let y = 0; y < raster.height; y++)
    scanlines.set(
      raster.pixels.subarray(y * stride, (y + 1) * stride),
      y * (stride + 1) + 1
    );
  return joinBytes([
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', header),
    ...raster.chunks
      .filter(
        ({ type }) => !['tEXt', 'zTXt', 'iTXt', 'eXIf', 'dSIG'].includes(type)
      )
      .map(({ bytes }) => bytes),
    pngChunk('IDAT', zlibSync(scanlines)),
    pngChunk('IEND', new Uint8Array()),
  ]);
}
