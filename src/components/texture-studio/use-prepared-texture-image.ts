import { useEffect, useRef, useState } from 'react';
import {
  AI_TEXTURE_MAX_UPLOAD_SIZE,
  getAiTextureImageTypeError,
} from '@/lib/textures/ai-texture-input-rules';

export function usePreparedTextureImage(initial?: {
  file?: File;
  originalName: string;
}) {
  const worker = useRef<Worker | null>(null);
  const [file, setFile] = useState<File | undefined>(initial?.file);
  const [originalName, setOriginalName] = useState(initial?.originalName ?? '');
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState<string>();

  // 表单销毁或离开页面时释放线程；切换 tab 时保留表单和本地图片处理。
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
