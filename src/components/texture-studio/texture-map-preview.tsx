'use client';

import type {
  MaterialSettings,
  TexturePreview,
} from '@/lib/textures/material-presets';
import { LoaderCircle } from 'lucide-react';
import Image from 'next/image';
import { useLayoutEffect, useState } from 'react';
import useSWR, { SWRConfig, unstable_serialize } from 'swr';

interface TextureMapPreviewProps {
  result: TexturePreview | null;
  channel: string;
  tiled: boolean;
  cachedImage?: Blob;
  rotation?: MaterialSettings['rotation'];
  createMap: (
    preview: TexturePreview,
    channel: string,
    tiled: boolean
  ) => Promise<Blob>;
}

export function TextureMapPreview(props: TextureMapPreviewProps) {
  const key = unstable_serialize([
    props.result,
    props.channel,
    props.tiled,
    props.createMap,
  ]);
  // 当前请求的状态独立保存，关闭或更换贴图后可释放，不堆积历史大图。
  return (
    <SWRConfig key={key} value={{ provider: () => new Map() }}>
      <TextureMapImage {...props} />
    </SWRConfig>
  );
}

function TextureMapImage({
  result,
  channel,
  tiled,
  createMap,
  cachedImage,
  rotation = 0,
}: TextureMapPreviewProps) {
  const key = result
    ? (['texture-map-image', result, channel, tiled, createMap] as const)
    : null;
  const { data: blob, error } = useSWR(
    key,
    ([, preview, map, repeated, create]) => create(preview, map, repeated),
    {
      fallbackData: cachedImage,
      revalidateOnMount: !cachedImage,
      revalidateIfStale: false,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      shouldRetryOnError: false,
    }
  );
  const [image, setImage] = useState<{ blob: Blob; url: string }>();
  const [loadedUrl, setLoadedUrl] = useState('');
  const [failedUrl, setFailedUrl] = useState('');
  const current = image?.blob === blob ? image : undefined;
  const failed = error || (current && failedUrl === current.url);
  const ready = current && loadedUrl === current.url;
  const dimensions =
    result?.maps.find((map) => map.id === channel)?.dimensions ??
    result?.originalPreview.dimensions;

  // 图片就绪后再创建显示地址；这里仅管理浏览器资源，不负责取图。
  useLayoutEffect(() => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    setImage({ blob, url });
    return () => URL.revokeObjectURL(url);
  }, [blob]);

  return (
    <>
      {!ready && !failed && (
        <output className="texture-map-loading">
          <LoaderCircle size={28} className="animate-spin" aria-hidden="true" />
          <span>Loading texture map…</span>
        </output>
      )}
      {failed && (
        <p role="alert">Unable to display this texture. Please try again.</p>
      )}
      {current && result && !failed && (
        <Image
          src={current.url}
          width={
            rotation === 90 || rotation === 270
              ? (dimensions?.height ?? result.size)
              : (dimensions?.width ?? result.size)
          }
          height={
            rotation === 90 || rotation === 270
              ? (dimensions?.width ?? result.size)
              : (dimensions?.height ?? result.size)
          }
          alt={`${channel} texture map${tiled ? ', repeated three by three' : ''}`}
          unoptimized
          loading="eager"
          decoding="async"
          style={{ visibility: ready ? 'visible' : 'hidden' }}
          onLoad={() => setLoadedUrl(current.url)}
          onError={() => setFailedUrl(current.url)}
        />
      )}
    </>
  );
}
