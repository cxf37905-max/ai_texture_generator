'use client';

import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import type { AiPreviewSettings } from '@/lib/textures/ai-preview-settings';

export function useAiPreviewSave() {
  const waiting = useRef(new Map<string, AiPreviewSettings>());
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const saving = useRef<Promise<void> | null>(null);
  async function flush() {
    if (saving.current) return saving.current;
    saving.current = (async () => {
      while (waiting.current.size) {
        const [id, settings] = waiting.current.entries().next().value!;
        waiting.current.delete(id);
        try {
          const response = await fetch(`/api/texture-generation/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(settings),
            keepalive: true,
          });
          if (!response.ok)
            throw new Error(`保存预览调整失败：${response.status}`);
        } catch {
          toast.error('Your adjustments could not be saved. Please try again.');
        }
      }
    })().finally(() => {
      saving.current = null;
    });
    return saving.current;
  }
  useEffect(() => {
    const finish = () => {
      clearTimeout(timer.current);
      void flush();
    };
    window.addEventListener('pagehide', finish);
    return () => {
      window.removeEventListener('pagehide', finish);
      finish();
    };
  }, []);
  return (id: string, settings: AiPreviewSettings) => {
    waiting.current.set(id, settings);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 500);
  };
}
