'use client';

import {
  type MaterialSettings,
  type ModelShape,
  type TexturePreview,
  defaultMaterialSettings,
} from '@/lib/textures/material-presets';
import { studioMaterialRenderSettings } from '@/lib/textures/studio-material-profile';
import {
  adjustedRoughness,
  materialRoughnessAdjustment,
} from '@/lib/textures/material-roughness-adjustments';
import {
  cubeModelRoot,
  environmentHdrUrl,
  textureAssetRoot,
} from '@/lib/textures/texture-asset-path';
import { useEffect, useRef, useState } from 'react';
import type { PreviewMessage } from './material-viewer.worker';
import models from '@/lib/textures/catalog/prepared-models.json';
import { startPreviewDownloads } from '@/lib/textures/preview-download';

interface ViewerProps {
  result: TexturePreview | null;
  settings: MaterialSettings;
  loading: boolean;
  downloadPercent: number | null;
  onStatusChange: (status: 'loading' | 'ready' | 'failed') => void;
  shape: ModelShape;
  active: boolean;
  autoRotate: boolean;
  tiled: boolean;
  resetKey: number;
  subdivide?: boolean;
  preloadModels?: boolean;
}

interface ViewerFrame {
  result: TexturePreview | null;
  shape: ModelShape;
  tiled: boolean;
  subdivide: boolean;
}

interface PreviewRenderer {
  canvas: HTMLCanvasElement;
  worker: Worker;
  ready: boolean;
  revision: number;
  release: () => void;
  frame?: ViewerFrame;
  material: { result: TexturePreview; settings: MaterialSettings } | null;
}

// 同一标签页只留一套 3D 资源，离开首页时暂停，返回时接回画布。
let cachedRenderer: PreviewRenderer | null = null;

function getPreviewRenderer(
  shape: ModelShape,
  subdivide: boolean
): PreviewRenderer | null {
  if (cachedRenderer) return cachedRenderer;
  const canvas = document.createElement('canvas');
  if (!canvas.transferControlToOffscreen) return null;

  const surface = canvas.transferControlToOffscreen();
  const worker = new Worker(
    new URL('./material-viewer.worker.ts', import.meta.url),
    { type: 'module' }
  );
  const controller = new AbortController();
  const preview: PreviewRenderer = {
    canvas,
    worker,
    ready: false,
    revision: 0,
    release,
    material: null,
  };
  function release() {
    controller.abort();
    worker.terminate();
    canvas.remove();
    if (cachedRenderer === preview) cachedRenderer = null;
  }
  worker.addEventListener('error', release);
  worker.addEventListener(
    'message',
    ({
      data,
    }: MessageEvent<{
      type: 'ready' | 'loading' | 'error';
      revision?: number;
    }>) => {
      if (data.type === 'error') release();
      else if (data.revision === preview.revision)
        preview.ready = data.type === 'ready';
    }
  );
  canvas.setAttribute(
    'aria-label',
    'Interactive texture preview. Drag to rotate. Click, then scroll to zoom.'
  );
  canvas.setAttribute('role', 'img');
  cachedRenderer = preview;
  const assetRoot = textureAssetRoot(window.location.origin);
  const environmentUrl = environmentHdrUrl(window.location.origin);
  const urls = [];
  if (environmentUrl === `${location.origin}/environments/studio-4k.hdr`)
    urls.push(environmentUrl);
  if (shape === 'table' && subdivide) {
    urls.push(new URL(models['storage-chest'].current.file, assetRoot).href);
    urls.push(new URL('showcase/v1-storage-chest.glb', assetRoot).href);
  }
  const downloads = startPreviewDownloads(urls, controller.signal);
  worker.postMessage(
    {
      type: 'init',
      canvas: surface,
      assetRoot,
      environmentUrl,
      downloads,
      modelsRoot: cubeModelRoot(window.location.origin),
      pixelRatio: Math.min(window.devicePixelRatio, 1.5),
    } satisfies PreviewMessage,
    [surface, ...Object.values(downloads)]
  );
  return preview;
}

function connectCanvasInput(
  canvas: HTMLCanvasElement,
  send: (message: PreviewMessage) => void,
  signal: AbortSignal
) {
  const pointers = new Map<number, { x: number; y: number }>();
  let wheelZoomEnabled = false;
  const pointerDistance = () => {
    const [first, second] = pointers.values();
    return Math.hypot(first.x - second.x, first.y - second.y);
  };
  canvas.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button !== 0 || pointers.size >= 2) return;
      canvas.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 1) send({ type: 'dragging', value: true });
    },
    { signal }
  );

  canvas.addEventListener(
    'pointermove',
    (event) => {
      const previous = pointers.get(event.pointerId);
      if (!previous) return;
      const before = pointers.size === 2 ? pointerDistance() : 0;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 2) {
        const after = pointerDistance();
        if (before && after) send({ type: 'zoom', factor: before / after });
      } else {
        const sensitivity = (2 * Math.PI) / Math.max(1, canvas.clientHeight);
        send({
          type: 'rotate',
          x: (event.clientX - previous.x) * sensitivity,
          y: (event.clientY - previous.y) * sensitivity,
        });
      }
    },
    { signal }
  );

  canvas.addEventListener(
    'lostpointercapture',
    (event) => {
      if (pointers.delete(event.pointerId) && pointers.size === 0) {
        send({ type: 'dragging', value: false });
      }
    },
    { signal }
  );

  canvas.addEventListener(
    'click',
    (event) => {
      if (
        event.button === 0 &&
        document.elementFromPoint(event.clientX, event.clientY) === canvas
      ) {
        wheelZoomEnabled = true;
      }
    },
    { signal }
  );

  canvas.addEventListener(
    'pointerleave',
    () => {
      wheelZoomEnabled = false;
    },
    { signal }
  );

  canvas.addEventListener(
    'wheel',
    (event) => {
      const fullscreenPreview = document.fullscreenElement?.contains(canvas);
      if (!wheelZoomEnabled && !fullscreenPreview) return;
      event.preventDefault();
      const unit =
        event.deltaMode === 1
          ? 16
          : event.deltaMode === 2
            ? canvas.clientHeight
            : 1;
      const exponent = Math.max(-5, Math.min(5, (event.deltaY * unit) / 100));
      send({ type: 'zoom', factor: 1.1 ** exponent });
    },
    { signal, passive: false }
  );
}

export default function MaterialViewer({
  result,
  settings,
  loading,
  downloadPercent,
  onStatusChange,
  shape,
  active,
  autoRotate,
  tiled,
  resetKey,
  subdivide = true,
  preloadModels = false,
}: ViewerProps) {
  const host = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<PreviewRenderer | null>(null);
  const [ready, setReady] = useState(() => cachedRenderer?.ready ?? false);
  const [renderedFrame, setRenderedFrame] = useState<ViewerFrame | undefined>(
    () => cachedRenderer?.frame
  );
  const [failed, setFailed] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updateMotion = () => setReduced(media.matches);
    updateMotion();
    media.addEventListener('change', updateMotion);
    let inViewport = false;
    const updateVisibility = () => setVisible(inViewport && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      inViewport = entry.isIntersecting;
      updateVisibility();
    });
    observer.observe(container);
    document.addEventListener('visibilitychange', updateVisibility);
    return () => {
      observer.disconnect();
      media.removeEventListener('change', updateMotion);
      document.removeEventListener('visibilitychange', updateVisibility);
    };
  }, []);

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    setFailed(false);
    const preview = getPreviewRenderer(shape, subdivide);
    if (!preview) {
      setFailed(true);
      return;
    }
    setReady(preview.ready);
    rendererRef.current = preview;
    const { canvas, worker } = preview;
    const listeners = new AbortController();
    const send = (message: PreviewMessage) => worker.postMessage(message);
    const fail = () => {
      setFailed(true);
      rendererRef.current = null;
      listeners.abort();
    };
    worker.addEventListener(
      'message',
      ({
        data,
      }: MessageEvent<{
        type: 'ready' | 'loading' | 'error';
        revision?: number;
      }>) => {
        if (data.type === 'error') fail();
        else if (data.revision === preview.revision) {
          setReady(data.type === 'ready');
          if (data.type === 'ready') setRenderedFrame(preview.frame);
        }
      },
      { signal: listeners.signal }
    );
    worker.addEventListener('error', fail, { signal: listeners.signal });
    container.appendChild(canvas);
    connectCanvasInput(canvas, send, listeners.signal);

    const resize = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height && rendererRef.current === preview)
        send({ type: 'resize', width, height });
    });
    resize.observe(container);
    return () => {
      resize.disconnect();
      listeners.abort();
      if (cachedRenderer === preview) send({ type: 'suspend' });
      rendererRef.current = null;
      canvas.remove();
    };
  }, [retryKey]);

  useEffect(() => {
    const preview = rendererRef.current;
    if (!preview) return;
    preview.canvas.tabIndex = -1;
    preview.canvas.setAttribute(
      'aria-label',
      'Interactive texture preview. Drag to rotate. Click, then scroll to zoom.'
    );
    const changedFrame =
      preview.frame?.result !== result ||
      preview.frame?.shape !== shape ||
      preview.frame?.tiled !== tiled ||
      preview.frame?.subdivide !== subdivide;
    if (changedFrame) {
      preview.revision++;
      preview.ready = false;
      preview.frame = { result, shape, tiled, subdivide };
      setReady(false);
    }
    let material: Extract<PreviewMessage, { type: 'material' }> | undefined;
    if (
      result &&
      (preview.material?.result !== result ||
        preview.material.settings !== settings)
    ) {
      const { originalPreview } = result;
      const baseline = defaultMaterialSettings(result.material);
      const renderSettings = studioMaterialRenderSettings(
        result.material,
        settings.relief,
        Boolean(originalPreview.pixels.hardcodedMetal) ||
          originalPreview.maps.some((map) => map.channel === 'metalness'),
        shape,
        settings.detailStrength ?? 1
      );
      if (!originalPreview.maps.some((map) => map.channel === 'height'))
        renderSettings.displacement.scale = 0;
      if (
        !originalPreview.pixels.roughness &&
        !originalPreview.maps.some((map) => map.channel === 'roughness')
      )
        renderSettings.roughness = adjustedRoughness(
          baseline.roughness,
          materialRoughnessAdjustment(settings, baseline.roughness)
        );
      material = {
        type: 'material',
        sourceKey: result.material,
        size: result.size,
        source: originalPreview,
        pattern: {
          material: settings.material,
          repeats: settings.repeats,
          seed: settings.seed,
          rotation: settings.rotation,
        },
        tint: settings.tint,
        tintStrength: settings.tintStrength,
        roughnessAdjustment: materialRoughnessAdjustment(
          settings,
          baseline.roughness
        ),
        brightness: settings.brightness ?? 0,
        saturation: settings.saturation ?? 1,
        renderSettings,
        pixelated:
          result.material.startsWith('Retro') ||
          result.material.startsWith('Voxel') ||
          result.material.startsWith('external:vx_'),
      };
      preview.material = { result, settings };
    }
    preview.worker.postMessage({
      type: 'scene',
      revision: preview.revision,
      settings: {
        type: 'settings',
        shape,
        active: active && visible && !loading && !!result,
        autoRotate: autoRotate && !reduced,
        tiled,
        resetKey,
        subdivide,
      },
      material,
    } satisfies PreviewMessage);
  }, [
    active,
    autoRotate,
    loading,
    reduced,
    resetKey,
    retryKey,
    settings,
    shape,
    subdivide,
    tiled,
    visible,
    result,
  ]);

  useEffect(() => {
    if (preloadModels)
      rendererRef.current?.worker.postMessage({
        type: 'preload-models',
      } satisfies PreviewMessage);
  }, [preloadModels, retryKey]);

  const upgrading =
    renderedFrame?.result?.material === 'wood' &&
    renderedFrame.result.size === 1024 &&
    result?.material === 'wood' &&
    result.size === 2048;
  const waiting =
    loading ||
    (!upgrading && (!ready || renderedFrame?.result !== result)) ||
    renderedFrame?.shape !== shape ||
    renderedFrame?.tiled !== tiled ||
    renderedFrame?.subdivide !== subdivide;

  useEffect(() => {
    onStatusChange(failed ? 'failed' : waiting ? 'loading' : 'ready');
  }, [failed, waiting, onStatusChange]);

  // 贴图有自己的下载计时。这里只给可见且应该出画面的场景计时。
  useEffect(() => {
    if (failed || loading || !waiting || !active || !visible) return;
    const preview = rendererRef.current;
    if (!preview) return;
    const timer = setTimeout(() => {
      if (preview.ready || rendererRef.current !== preview) return;
      preview.release();
      rendererRef.current = null;
      setFailed(true);
    }, 120000);
    return () => clearTimeout(timer);
  }, [active, failed, loading, result, shape, visible, waiting]);

  return (
    <div
      className="material-viewer"
      ref={host}
      data-testid="material-viewer"
      data-rendered-size={renderedFrame?.result?.size}
      data-mesh-mode={waiting ? 'loading' : subdivide ? 'current' : 'original'}
    >
      {failed ? (
        <div className="viewer-fallback" role="alert">
          <strong>3D preview is unavailable</strong>
          <p>You can still adjust and download the texture maps.</p>
          <button type="button" onClick={() => setRetryKey((key) => key + 1)}>
            Retry 3D preview
          </button>
        </div>
      ) : waiting ? (
        <output className="viewer-loading">
          <span className="loading-orb" />
          <span>
            {!loading
              ? 'Loading model and lighting…'
              : downloadPercent === null
                ? 'Loading textures…'
                : downloadPercent === 100
                  ? 'Textures downloaded 100% · Preparing preview…'
                  : `Loading textures… ${downloadPercent}%`}
          </span>
        </output>
      ) : null}
    </div>
  );
}
