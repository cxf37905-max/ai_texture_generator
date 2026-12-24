import 'server-only';
import { DuplicateAiTextureError } from './duplicate-ai-texture-error';
import { TextureSafetyError } from './texture-safety';

// 只包住生成请求发出前的准备；首次失败后最多再试两次。
export async function retryTexturePreparation<T>(prepare: () => Promise<T>) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await prepare();
    } catch (error) {
      if (
        attempt === 2 ||
        error instanceof DuplicateAiTextureError ||
        error instanceof TextureSafetyError ||
        (error instanceof Error &&
          (error.message.startsWith('Insufficient credits') ||
            error.message.includes('does not match the original request')))
      )
        throw error;
      await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
    }
  }
}
