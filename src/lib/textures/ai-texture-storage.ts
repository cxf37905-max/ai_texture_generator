import 'server-only';
import sharp from 'sharp';
import { isAiTextureFileKey, type AiTextureMaps } from './ai-texture-types';
import { isFalImageUrl } from './ai-texture-result';
import { retryTextureStorage } from './retry-texture-storage';
import { textureR2Storage } from './texture-r2-storage';
export { textureR2Storage as aiTextureStorage } from './texture-r2-storage';

export async function archiveAiTextureMaps(id: string, maps: AiTextureMaps) {
  const deadline = AbortSignal.timeout(120000);
  const storage = textureR2Storage({ signal: deadline, timeout: 10000 });
  const stored = {} as AiTextureMaps;
  // 逐张保存全部返回图片，避免同时把大图留在后台内存中。
  for (const [channel, url] of Object.entries(maps)) {
    if (!isAiTextureFileKey(channel) || !isFalImageUrl(url))
      throw new Error(`无效的生成贴图地址：${channel}`);
    const key = `generations/${id}/${channel}.png`;
    await retryTextureStorage(async () => {
      const response = await fetch(url, {
        redirect: 'error',
        signal: AbortSignal.any([deadline, AbortSignal.timeout(10000)]),
      });
      if (!response.ok)
        throw new Error(`读取生成贴图失败：${channel}/${response.status}`);
      const bytes = await response.arrayBuffer();
      const saved = await storage.putObject(key, bytes, 'image/png');
      if (!saved.ok)
        throw new Error(`保存生成贴图失败：${channel}/${saved.status}`);
      if (channel === 'color') {
        const thumbnail = await sharp(Buffer.from(bytes))
          .resize({ width: 384, withoutEnlargement: true })
          .webp({ quality: 80 })
          .toBuffer();
        const preview = await storage.putObject(
          `generations/${id}/thumbnail.webp`,
          thumbnail,
          'image/webp'
        );
        if (!preview.ok)
          throw new Error(`保存材质缩略图失败：${preview.status}`);
      }
    });
    stored[channel] = key;
  }
  return stored;
}

export async function readStoredAiTexture(key: string) {
  if (
    !/^generations\/[0-9a-f-]{36}\/(?:(color|normal|roughness|height|metalness|extra_[1-9]\d*)\.png|thumbnail\.webp)$/.test(
      key
    )
  )
    throw new Error('无效的私有材质文件名');
  return textureR2Storage().getObjectResponse(key);
}
