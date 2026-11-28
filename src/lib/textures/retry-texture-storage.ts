import 'server-only';

// 只用于本系统的读写；付费生成接口绝不能传入这里。
export async function retryTextureStorage<T>(write: () => Promise<T>) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await write();
    } catch (error) {
      if (attempt === 2) throw error;
      await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
    }
  }
}
