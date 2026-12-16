'use client';

import useSWR from 'swr';
import {
  isAiTexturePending,
  type AiTextureJob,
} from '@/lib/textures/ai-texture-types';
import TextureStudio from './texture-studio';
import { aiMethodLabels } from './ai-material-history';

export function AiMaterialDetail({ initial }: { initial: AiTextureJob }) {
  const { data: job = initial, error } = useSWR<AiTextureJob>(
    `/api/texture-generation/${initial.id}`,
    async (url) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error('Unable to load your texture.');
      return response.json();
    },
    {
      fallbackData: initial,
      refreshInterval: (job) => (isAiTexturePending(job) ? 2000 : 0),
    }
  );
  return (
    <div className="ai-material-detail texture-home">
      <div className="mb-5">
        <p className="font-medium">{aiMethodLabels[job.method]}</p>
        {job.prompt && (
          <p className="mt-2 text-muted-foreground">{job.prompt}</p>
        )}
      </div>
      {error && (
        <p role="alert">
          Unable to refresh this texture. Please try again later.
        </p>
      )}
      {job.status === 'completed' ? (
        <TextureStudio key={job.id} initialJob={job} />
      ) : (
        <output className="block rounded-xl border p-12 text-center">
          {job.status === 'failed'
            ? 'Generation failed. Please try again.'
            : 'Generating, this may take a few minutes…'}
        </output>
      )}
    </div>
  );
}
