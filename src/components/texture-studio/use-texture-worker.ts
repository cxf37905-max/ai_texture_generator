'use client';

import type {
  MaterialSettings,
  TextureExportTarget,
  TexturePreview,
  ModelShape,
} from '@/lib/textures/material-presets';
import { studioMaterialDefaults } from '@/lib/textures/studio-material-profile';
import type {
  TextureWorkerRequest,
  TextureWorkerResponse,
  TextureWorkerResult,
} from '@/lib/textures/material-worker-messages';
import { textureSourceRoot } from '@/lib/textures/texture-asset-path';
import { defaultMaterialManifest } from '@/lib/textures/default-material-source';
import { startPreviewDownloads } from '@/lib/textures/preview-download';
import { getExternalMaterial } from '@/lib/textures/external-materials';
import { materialMapSettings } from '@/lib/textures/material-map-settings';
import {
  cachedMaterialMap,
  loadMaterialMap,
} from '@/lib/textures/material-map-cache';
import { useCallback, useEffect, useRef, useState } from 'react';
import useSWR, { unstable_serialize, useSWRConfig } from 'swr';

interface PendingTexture {
  worker: Worker;
  resolve: (result: TextureWorkerResult) => void;
  reject: (error: Error) => void;
  timeout: ReturnType<typeof setTimeout>;
  progress: (percent: number | null) => void;
}

const cachedPreviewKeys: string[] = [];
let cachedHdPreviewKey: string | undefined;
type PreviewSize = 1024 | 2048;
const defaultPreviewKey = unstable_serialize([
  'source-author-preview-v10',
  'wood',
  2048,
]);

export function useTextureWorker(
  settings: MaterialSettings,
  previewSize: PreviewSize = 2048,
  previewShape?: ModelShape,
  selectedChannel = 'color',
  enabled = true,
  showMaps = false,
  frameReady = false
) {
  const previewWorker = useRef<Worker | null>(null);
  const initialDownloads = useRef<AbortController | null>(null);
  const sequence = useRef(0);
  const requests = useRef(new Map<number, PendingTexture>());
  const { cache } = useSWRConfig();
  const [ready, setReady] = useState(false);
  const [transfer, setTransfer] = useState<{
    material: MaterialSettings['material'];
    percent: number | null;
  } | null>(null);
  const latestPreview = useRef(0);
  const [debouncedSettings, setDebouncedSettings] = useState(settings);

  useEffect(() => {
    setReady(true);
    return () => {
      previewWorker.current?.terminate();
      previewWorker.current = null;
      initialDownloads.current?.abort();
      for (const pending of requests.current.values()) {
        clearTimeout(pending.timeout);
        pending.reject(new Error('Material request cancelled.'));
      }
      requests.current.clear();
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSettings(settings), 65);
    return () => clearTimeout(timer);
  }, [settings]);

  const requestTexture = useCallback((request: TextureWorkerRequest) => {
    const owner = previewWorker;
    if (!owner.current) {
      const worker = new Worker(
        new URL('../../lib/textures/material.worker.ts', import.meta.url),
        { type: 'module' }
      );
      owner.current = worker;
      worker.onmessage = ({
        data: message,
      }: MessageEvent<TextureWorkerResponse>) => {
        const pending = requests.current.get(message.id);
        if (!pending) return;
        if ('percent' in message) {
          pending.progress(message.percent);
          return;
        }
        clearTimeout(pending.timeout);
        requests.current.delete(message.id);
        if ('error' in message) pending.reject(new Error(message.error));
        else pending.resolve(message.result);
      };
      worker.onerror = (event) => {
        worker.terminate();
        if (owner.current === worker) owner.current = null;
        for (const [id, pending] of requests.current) {
          if (pending.worker !== worker) continue;
          clearTimeout(pending.timeout);
          requests.current.delete(id);
          pending.reject(
            new Error(`Material renderer failed: ${event.message}`)
          );
        }
      };
    }

    const worker = owner.current;
    return new Promise<TextureWorkerResult>((resolve, reject) => {
      const id = ++sequence.current;
      if (request.type === 'preview') {
        latestPreview.current = id;
        setTransfer(null);
      }
      const expire = () => {
        requests.current.delete(id);
        reject(
          new Error('Texture processing took too long. Please try again.')
        );
      };
      const pending: PendingTexture = {
        worker,
        resolve,
        reject,
        timeout: setTimeout(expire, 120000),
        progress(percent) {
          clearTimeout(pending.timeout);
          pending.timeout = setTimeout(expire, 120000);
          if (request.type === 'preview' && latestPreview.current === id) {
            const material = request.settings.material;
            setTransfer((previous) =>
              previous?.percent === percent && previous.material === material
                ? previous
                : { material, percent }
            );
          }
        },
      };
      requests.current.set(id, pending);
      let downloads: Record<string, MessagePort> = {};
      if (
        request.type === 'preview' &&
        request.size === 1024 &&
        request.settings.material === 'wood'
      ) {
        const manifest = defaultMaterialManifest(location.origin, true, 1024);
        if (manifest.kind === 'images' && manifest.files) {
          initialDownloads.current?.abort();
          const controller = new AbortController();
          initialDownloads.current = controller;
          downloads = startPreviewDownloads(
            manifest.files.map((file) => file.url),
            controller.signal
          );
        }
      }
      worker.postMessage(
        {
          ...request,
          downloads,
          externalPreset:
            request.type === 'thumbnails'
              ? undefined
              : getExternalMaterial(request.settings.material),
          id,
        },
        Object.values(downloads)
      );
    });
  }, []);

  const requestImage = useCallback(
    async (request: TextureWorkerRequest) => {
      const image = await requestTexture(request);
      if (!(image instanceof Blob))
        throw new Error(
          'The texture service did not return the expected image file.'
        );
      return image;
    },
    [requestTexture]
  );

  // 只在首次打开默认木纹时分阶段加载。用不同的缓存键隔离后台请求和用户的新选择。
  const [fullSize, setFullSize] = useState(() =>
    Boolean(cache.get(defaultPreviewKey)?.data)
  );
  const starter =
    settings.material === 'wood' && previewSize === 2048 && !fullSize;
  const loadSize = starter ? 1024 : previewSize;
  const { data, error, isValidating, mutate } = useSWR<TexturePreview, Error>(
    ready && enabled
      ? ['source-author-preview-v10', settings.material, loadSize]
      : null,
    async ([, material, size]: [
      string,
      MaterialSettings['material'],
      PreviewSize,
    ]) => {
      const key = unstable_serialize([
        'source-author-preview-v10',
        material,
        size,
      ]);
      if (size === 2048) {
        if (
          cachedHdPreviewKey &&
          cachedHdPreviewKey !== key &&
          cachedHdPreviewKey !== defaultPreviewKey
        )
          cache.delete(cachedHdPreviewKey);
        cachedHdPreviewKey = key;
      } else if (key !== defaultPreviewKey) {
        const index = cachedPreviewKeys.indexOf(key);
        if (index !== -1) cachedPreviewKeys.splice(index, 1);
        cachedPreviewKeys.push(key);
        if (cachedPreviewKeys.length > 3) {
          const oldest = cachedPreviewKeys.shift();
          if (oldest) cache.delete(oldest);
        }
      }

      const result = await requestTexture({
        type: 'preview',
        size,
        settings: studioMaterialDefaults(material),
        assetRoot: textureSourceRoot(window.location.origin),
      });
      if (result instanceof Blob)
        throw new Error(
          'The texture service did not return the expected texture maps.'
        );
      const { originalPreview, thumbnailStrip, maps } = result;
      return {
        material,
        originalPreview,
        size: result.size,
        thumbnailStrip,
        maps: maps ?? originalPreview.maps,
      };
    },
    {
      keepPreviousData: true,
      revalidateIfStale: false,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      shouldRetryOnError: false,
      compare: (previous, next) => previous === next,
    }
  );

  const result = data?.material === settings.material ? data : null;
  useEffect(() => {
    if (!starter || error || showMaps || (frameReady && result))
      setFullSize(true);
  }, [starter, error, showMaps, frameReady, result]);
  const upgrading =
    result?.material === 'wood' && result.size === 1024 && loadSize === 2048;
  const blockingError = !starter && !upgrading && error;
  const loading = !upgrading && isValidating;
  const { data: thumbnails } = useSWR(
    showMaps && result && !result.thumbnailStrip
      ? (['texture-thumbnails', result] as const)
      : null,
    ([, preview]) =>
      requestImage({
        type: 'thumbnails',
        maps: preview.maps,
        size: preview.size,
      }),
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      revalidateIfStale: false,
      shouldRetryOnError: false,
    }
  );

  const mapSettings =
    debouncedSettings.material === settings.material
      ? debouncedSettings
      : settings;
  const selectedMap =
    data?.maps.find((map) => map.id === selectedChannel) ??
    data?.maps.find((map) => map.channel === 'color') ??
    data?.maps[0];
  const mapRequestKey = JSON.stringify(
    materialMapSettings(mapSettings, selectedMap)
  );
  const createMap = useCallback(
    (preview: TexturePreview, channel: string, tiled: boolean) => {
      const imageSettings = JSON.parse(mapRequestKey) as MaterialSettings;
      if (preview.material !== imageSettings.material)
        return Promise.reject(
          new Error('Wait for the selected texture to load.')
        );
      return loadMaterialMap(preview, imageSettings, channel, tiled, () =>
        requestImage({
          type: 'map',
          size: previewSize,
          settings: imageSettings,
          assetRoot: textureSourceRoot(window.location.origin),
          channel,
          tiled,
        })
      );
    },
    [mapRequestKey, previewSize, requestImage]
  );

  return {
    result,
    downloadPercent:
      transfer?.material === settings.material ? transfer.percent : null,
    thumbnailStrip: result?.thumbnailStrip ?? thumbnails,
    busy:
      enabled &&
      (loading || (!blockingError && data?.material !== settings.material)),
    error:
      blockingError && !loading
        ? 'Unable to load this texture right now. Please try again.'
        : null,
    retry: () => mutate(),
    createMap,
    cachedMap: (preview: TexturePreview, channel: string, tiled: boolean) =>
      cachedMaterialMap(
        preview,
        JSON.parse(mapRequestKey) as MaterialSettings,
        channel,
        tiled
      ),
    createExport: (target: TextureExportTarget) => {
      const firstOakExport = !data && settings.material === 'wood';
      if (
        (!firstOakExport &&
          (data?.material !== settings.material || loading)) ||
        blockingError
      )
        return Promise.reject(
          new Error('Wait for the texture preview to finish.')
        );
      return requestImage({
        type: 'export',
        target,
        settings,
        size: previewSize,
        previewShape,
        assetRoot: textureSourceRoot(window.location.origin),
      });
    },
  };
}
