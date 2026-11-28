import { prepareAiTextureImage } from '@/lib/textures/prepare-ai-texture-image';

self.onmessage = async (event: MessageEvent<File>) => {
  try {
    self.postMessage({ file: await prepareAiTextureImage(event.data) });
  } catch (error) {
    self.postMessage({
      error:
        error instanceof Error
          ? error.message
          : 'Unable to read this image. Please try another image.',
    });
  }
};
