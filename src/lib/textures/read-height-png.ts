import { unzlibSync } from 'fflate';

// 直接读取16位高度，避免经过画布后只剩256级高低。
export function readHeightPng(
  bytes: Uint8Array,
  size: number,
  outputHeight = size
) {
  if (bytes[0] !== 137 || bytes[1] !== 80) return undefined;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  if (bytes[24] !== 16) return undefined;
  const channels = ({ 0: 1, 2: 3, 4: 2, 6: 4 } as Record<number, number>)[
    bytes[25]
  ];
  if (!channels || bytes[28] !== 0)
    throw new Error(
      'This 16-bit height PNG uses an unsupported color or interlace format. It cannot be read without losing precision.'
    );
  const chunks: Uint8Array[] = [];
  for (let offset = 8; offset < bytes.length; ) {
    const length = view.getUint32(offset);
    if (offset + length + 12 > bytes.length)
      throw new Error('The height PNG contains an invalid chunk length.');
    if (view.getUint32(offset + 4) === 0x49444154)
      chunks.push(bytes.subarray(offset + 8, offset + 8 + length));
    offset += length + 12;
  }
  const compressed = new Uint8Array(
    chunks.reduce((length, chunk) => length + chunk.length, 0)
  );
  let offset = 0;
  for (const chunk of chunks) {
    compressed.set(chunk, offset);
    offset += chunk.length;
  }
  const scanlines = unzlibSync(compressed);
  const stride = width * channels * 2;
  if (scanlines.length !== (stride + 1) * height)
    throw new Error('The 16-bit height PNG has an invalid pixel count.');
  const raster = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = scanlines[y * (stride + 1)];
    if (filter > 4)
      throw new Error(`Invalid height PNG filter type: ${filter}.`);
    for (let x = 0; x < stride; x++) {
      const index = y * stride + x;
      const left = x >= channels * 2 ? raster[index - channels * 2] : 0;
      const above = y ? raster[index - stride] : 0;
      const diagonal =
        y && x >= channels * 2 ? raster[index - stride - channels * 2] : 0;
      let correction = 0;
      if (filter === 1) correction = left;
      if (filter === 2) correction = above;
      if (filter === 3) correction = Math.floor((left + above) / 2);
      if (filter === 4) {
        const prediction = left + above - diagonal;
        const fromLeft = Math.abs(prediction - left);
        const fromAbove = Math.abs(prediction - above);
        const fromDiagonal = Math.abs(prediction - diagonal);
        correction =
          fromLeft <= fromAbove && fromLeft <= fromDiagonal
            ? left
            : fromAbove <= fromDiagonal
              ? above
              : diagonal;
      }
      raster[index] = scanlines[y * (stride + 1) + x + 1] + correction;
    }
  }
  const sample = (x: number, y: number) => {
    const index = (y * width + x) * channels * 2;
    return (raster[index] * 256 + raster[index + 1]) / 65535;
  };
  const result = new Float32Array(size * outputHeight);
  for (let y = 0; y < outputHeight; y++) {
    const v = Math.max(
      0,
      Math.min(height - 1, ((y + 0.5) * height) / outputHeight - 0.5)
    );
    const top = Math.floor(v);
    for (let x = 0; x < size; x++) {
      const u = Math.max(
        0,
        Math.min(width - 1, ((x + 0.5) * width) / size - 0.5)
      );
      const left = Math.floor(u);
      const right = Math.min(left + 1, width - 1);
      const bottom = Math.min(top + 1, height - 1);
      const upper =
        sample(left, top) * (1 - u + left) + sample(right, top) * (u - left);
      const lower =
        sample(left, bottom) * (1 - u + left) +
        sample(right, bottom) * (u - left);
      result[y * size + x] = upper * (1 - v + top) + lower * (v - top);
    }
  }
  return result;
}
