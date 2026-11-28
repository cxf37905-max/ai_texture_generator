import { gzipSync, strToU8 } from 'fflate';

export interface UnityAsset {
  path: string;
  guid: string;
  bytes: Uint8Array;
  meta: string;
}

// Unity 原生资源包使用 gzip 压缩的 tar。每个资源按自己的标识打包。
export function createUnityPackage(assets: UnityAsset[]) {
  const entries = assets.flatMap(({ path, guid, bytes, meta }) => [
    { path: `${guid}/pathname`, bytes: strToU8(path) },
    { path: `${guid}/asset`, bytes },
    { path: `${guid}/asset.meta`, bytes: strToU8(meta) },
  ]);
  const padded = (size: number) => Math.ceil(size / 512) * 512;
  const tar = new Uint8Array(
    1024 +
      entries.reduce(
        (total, entry) => total + 512 + padded(entry.bytes.length),
        0
      )
  );
  let offset = 0;
  for (const entry of entries) {
    const header = tar.subarray(offset, offset + 512);
    header.set(strToU8(entry.path));
    header.set(strToU8('0000644\0'), 100);
    header.set(strToU8('0000000\0'), 108);
    header.set(strToU8('0000000\0'), 116);
    header.set(
      strToU8(`${entry.bytes.length.toString(8).padStart(11, '0')}\0`),
      124
    );
    header.set(strToU8('00000000000\0'), 136);
    header.fill(32, 148, 156);
    header[156] = 48;
    header.set(strToU8('ustar\0' + '00'), 257);
    const checksum = header.reduce((sum, byte) => sum + byte, 0);
    header.set(strToU8(`${checksum.toString(8).padStart(6, '0')}\0 `), 148);
    tar.set(entry.bytes, offset + 512);
    offset += 512 + padded(entry.bytes.length);
  }
  return new Blob([new Uint8Array(gzipSync(tar, { level: 1 }))], {
    type: 'application/octet-stream',
  });
}
