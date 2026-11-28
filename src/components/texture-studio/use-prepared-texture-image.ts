import { useEffect, useRef, useState } from 'react';
import {
  AI_TEXTURE_MAX_UPLOAD_SIZE,
  getAiTextureImageTypeError,
} from '@/lib/textures/ai-texture-input-rules';

export function usePreparedTextureImage() {
  const worker = useRef<Worker | null>(null);
  const [file, setFile] = useState<File>();
  const [originalName, setOriginalName] = useState('');
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState<string>();

  // 切换生成方式或离开页面时，停止未完成的本地处理并释放线程。
  useEffect(() => () => worker.current?.terminate(), []);

  function selectImage(selected: File | undefined) {
    worker.current?.terminate();
    worker.current = null;
    setFile(undefined);
    setPreparing(false);
    setOriginalName(selected?.name ?? '');
    const message = selected ? getAiTextureImageTypeError(selected) : undefined;
    setError(message);
    if (!selected || message) return;
    if (selected.size <= AI_TEXTURE_MAX_UPLOAD_SIZE) {
      setFile(selected);
      return;
    }
    setPreparing(true);
    const preparation = new Worker(
      new URL('./texture-upload.worker.ts', import.meta.url),
      { type: 'module' }
    );
    worker.current = preparation;
    preparation.onmessage = (
      event: MessageEvent<{ file?: File; error?: string }>
    ) => {
      if (worker.current !== preparation) return;
      setFile(event.data.file);
      setError(event.data.error);
      setPreparing(false);
      preparation.terminate();
      worker.current = null;
    };
    preparation.onerror = () => {
      if (worker.current !== preparation) return;
      setError('Unable to prepare this image. Please try another image.');
      setPreparing(false);
      preparation.terminate();
      worker.current = null;
    };
    preparation.postMessage(selected);
  }

  return { file, originalName, preparing, error, selectImage };
}
