'use client';

import useSWR from 'swr';
import { LocaleLink } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Box, LoaderCircle } from 'lucide-react';
import {
  isAiTexturePending,
  type AiTextureJob,
} from '@/lib/textures/ai-texture-types';

export const aiMethodLabels = {
  description: 'From Description',
  image: 'From Flat Image',
  photo: 'From Any Image',
};
interface HistoryPage {
  items: AiTextureJob[];
  hasMore: boolean;
}

export function AiMaterialHistory({
  initial,
  page,
}: {
  initial: HistoryPage;
  page: number;
}) {
  const { data = initial, error } = useSWR<HistoryPage>(
    `/api/texture-generation/history?page=${page}`,
    async (url) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error('Unable to load your textures.');
      return response.json();
    },
    {
      fallbackData: initial,
      refreshInterval: (records) =>
        records?.items.some(isAiTexturePending) ? 5000 : 0,
    }
  );
  return (
    <div className="flex flex-col gap-6 p-4 lg:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">My Textures</h1>
          <p className="text-muted-foreground mt-1">
            Track generation progress and open your textures to preview or
            download.
          </p>
        </div>
        <Button asChild>
          <LocaleLink href="/#texture-generator">Create a texture</LocaleLink>
        </Button>
      </div>
      {error && (
        <p role="alert">
          Unable to refresh your textures. Please try again later.
        </p>
      )}
      {!data.items.length ? (
        <div className="rounded-xl border border-dashed p-12 text-center">
          <Box className="mx-auto mb-4 size-8 text-muted-foreground" />
          <p>No textures yet.</p>
          <p className="text-muted-foreground mt-2">
            Generate your first texture to see it here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {data.items.map((job) => (
            <LocaleLink
              key={job.id}
              href={`/dashboard/materials/${job.id}`}
              className="group overflow-hidden rounded-xl border bg-card transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-primary"
            >
              <div className="relative flex aspect-square items-center justify-center bg-muted">
                {job.status === 'completed' ? (
                  <img
                    src={`/api/texture-generation/${job.id}/thumbnail`}
                    alt={job.prompt || 'Generated texture'}
                    loading="lazy"
                    decoding="async"
                    className="size-full object-cover"
                  />
                ) : isAiTexturePending(job) ? (
                  <LoaderCircle className="size-8 animate-spin text-muted-foreground" />
                ) : (
                  <Box className="size-8 text-muted-foreground" />
                )}
                <span className="absolute bottom-3 left-3 rounded-full bg-background/95 px-3 py-1 text-sm">
                  {job.status === 'completed'
                    ? 'Ready'
                    : job.status === 'failed'
                      ? 'Failed'
                      : 'Generating'}
                </span>
              </div>
              <div className="space-y-2 p-4">
                <p className="line-clamp-2 font-medium">
                  {job.prompt || aiMethodLabels[job.method]}
                </p>
                <div className="flex flex-wrap justify-between gap-2 text-sm text-muted-foreground">
                  <span>{aiMethodLabels[job.method]}</span>
                  <time dateTime={job.createdAt}>
                    {job.createdAt
                      ? new Date(job.createdAt).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                          timeZone: 'UTC',
                        })
                      : ''}
                  </time>
                </div>
              </div>
            </LocaleLink>
          ))}
        </div>
      )}
      <nav aria-label="Texture pages" className="flex justify-end gap-2">
        {page > 1 && (
          <Button variant="outline" asChild>
            <LocaleLink href={`/dashboard?page=${page - 1}`}>
              Previous
            </LocaleLink>
          </Button>
        )}
        {data.hasMore && (
          <Button variant="outline" asChild>
            <LocaleLink href={`/dashboard?page=${page + 1}`}>Next</LocaleLink>
          </Button>
        )}
      </nav>
    </div>
  );
}
