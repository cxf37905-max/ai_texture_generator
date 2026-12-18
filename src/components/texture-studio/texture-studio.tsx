'use client';

import { materialDisplayName } from '@/lib/textures/material-list';
import { registerExternalMaterial } from '@/lib/textures/external-materials';
import { aiTexturePreset } from '@/lib/textures/ai-texture-preset';
import type { AiTextureJob } from '@/lib/textures/ai-texture-types';
import {
  aiPreviewModels,
  type AiPreviewModel,
  type AiPreviewSettings,
} from '@/lib/textures/ai-preview-settings';
import { AiModelNavigation } from './ai-model-navigation';
import {
  studioPreviewSnapshot,
  type StudioSnapshot,
} from './studio-preview-snapshot';
import { useAiTextureGeneration } from './use-ai-texture-generation';
import { useAiPreviewSave } from './use-ai-preview-save';
import type { GenerationMethod } from './texture-generation-input';

import { Button } from '@/components/ui/button';
import {
  type MaterialSettings,
  getMaterialPreset,
  type MaterialId,
  type TextureChannel,
  type TextureExportTarget,
} from '@/lib/textures/material-presets';
import { studioMaterialDefaults } from '@/lib/textures/studio-material-profile';
import { materialPresentation } from '@/lib/textures/material-presentation';
import type { MaterialCategory } from '@/lib/textures/material-categories';
import {
  ArrowDownToLine,
  ChevronDown,
  Expand,
  LoaderCircle,
  Minimize,
  RotateCcw,
} from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import useSWR from 'swr';
import { usePathname } from 'next/navigation';
import {
  takeTextureLoginDraft,
  type TextureLoginDraft,
} from '@/lib/textures/texture-login-draft';
import MaterialViewer from './material-viewer';
import { TextureExportSelect } from './texture-export-select';
import { TextureLibrary } from './texture-library';
import { TextureMapPreview } from './texture-map-preview';
import { TextureMapThumbnails } from './texture-map-thumbnails';
import { TextureAppearanceControls } from './texture-appearance-controls';
import { useTextureWorker } from './use-texture-worker';
import {
  type FullscreenPageLayout,
  preserveFullscreenPage,
} from './fullscreen-page-layout';
import './texture-studio.css';

function savedMaterialSettings(job?: AiTextureJob) {
  if (!job) return studioMaterialDefaults('wood');
  const preset = aiTexturePreset(job, job.category as MaterialCategory);
  registerExternalMaterial(preset);
  const { model: _model, ...adjustments } = job.previewSettings ?? {};
  return { ...studioMaterialDefaults(preset.id), ...adjustments };
}

export default function TextureStudio({
  initialJob,
}: {
  initialJob?: AiTextureJob;
} = {}) {
  const [settings, writeSettings] = useState(() =>
    savedMaterialSettings(initialJob)
  );
  const [method, setMethod] = useState<GenerationMethod>(
    initialJob?.method ?? 'selection'
  );
  const pathname = usePathname();
  const [loginDraft, setLoginDraft] = useState<TextureLoginDraft>();
  useSWR(
    initialJob ? null : ['texture-login-draft:v1', pathname],
    () => takeTextureLoginDraft(pathname),
    {
      revalidateOnMount: true,
      dedupingInterval: 0,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      shouldRetryOnError: false,
      onSuccess: (draft) => {
        if (!draft) return;
        setLoginDraft(draft);
        setMethod(draft.method);
        requestAnimationFrame(() =>
          document
            .getElementById('texture-generator')
            ?.scrollIntoView({ block: 'start' })
        );
      },
      onError: () => {
        toast.error('Unable to restore your sign-in input. Please try again.');
      },
    }
  );
  const [aiJob, setAiJob] = useState<AiTextureJob | null>(initialJob ?? null);
  const [previewModel, setPreviewModel] = useState<AiPreviewModel>(
    initialJob?.previewSettings?.model ?? aiPreviewModels[0].id
  );
  const snapshots = useRef<Partial<Record<GenerationMethod, StudioSnapshot>>>(
    {}
  );
  const savePreview = useAiPreviewSave();
  const [requestedGeneration, setRequestedGeneration] =
    useState<MaterialSettings | null>(null);
  const [draftMaterial, setDraftMaterial] = useState<MaterialId>(
    settings.material
  );
  const [draftMaterialCategory, setDraftMaterialCategory] =
    useState<MaterialCategory>(
      (initialJob?.category as MaterialCategory) ?? 'wood'
    );
  const [appliedMaterialCategory, setAppliedMaterialCategory] =
    useState<MaterialCategory>(
      (initialJob?.category as MaterialCategory) ?? 'wood'
    );
  const ai = useAiTextureGeneration(draftMaterialCategory, method, !initialJob);
  const previewOwner = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (ai.checkingSession || initialJob) return;
    const userId = ai.session?.user.id;
    if (previewOwner.current && previewOwner.current !== userId) {
      const selection = studioPreviewSnapshot(
        'selection',
        snapshots.current,
        false
      );
      snapshots.current = { selection };
      restoreSnapshot(selection);
    }
    previewOwner.current = userId;
  }, [ai.checkingSession, ai.session?.user.id, initialJob]);
  const isAi = method !== 'selection';
  const aiGenerating = isAi && (ai.checking || ai.busy);
  const waitingForAiPreview = isAi && (ai.loadingHistory || aiGenerating);
  const hasAiResult = isAi && Boolean(aiJob);
  const previewShape = hasAiResult
    ? previewModel
    : materialPresentation(settings.material).shape;
  const autoRotate = true;
  const [view, setView] = useState<'3d' | '2d'>('3d');
  const [channel, setChannel] = useState('color');
  const [tiled, setTiled] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [target, setTarget] = useState<TextureExportTarget>('blender');
  const [exporting, setExporting] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [interacting, setInteracting] = useState(false);
  const previewEnabled = Boolean(initialJob) || interacting || isAi;
  const activatePreview = interacting ? undefined : () => setInteracting(true);
  const defaultPreview =
    !initialJob &&
    !isAi &&
    settings.material === 'wood' &&
    !requestedGeneration &&
    !resetKey;

  // 首页先显示实拍的默认模型帧，滚动到预览区或操作工具后再启动完整渲染。
  useEffect(() => {
    if (previewEnabled) return;
    function checkStage() {
      const bounds = stage.current?.getBoundingClientRect();
      if (bounds && bounds.top < window.innerHeight && bounds.bottom > 0)
        setInteracting(true);
    }
    if (window.scrollY > 0) checkStage();
    window.addEventListener('scroll', checkStage, { passive: true });
    return () => window.removeEventListener('scroll', checkStage);
  }, [previewEnabled]);
  const fullscreenLayout = useRef<FullscreenPageLayout | null>(null);
  const { result, busy, error, createMap, cachedMap, createExport, retry } =
    useTextureWorker(settings, 2048, previewShape, channel, previewEnabled);
  const preset = getMaterialPreset(settings.material);
  const selectedMap =
    result?.maps.find((map) => map.id === channel)?.id ??
    result?.maps.find((map) => map.channel === 'color')?.id ??
    result?.maps[0]?.id ??
    'color';
  const previewStatus = aiGenerating
    ? 'GENERATING'
    : waitingForAiPreview
      ? 'LOADING'
      : fullscreen && !error
        ? busy || !result
          ? 'LOADING'
          : `${result.size} PX PREVIEW`
        : busy
          ? 'UPDATING'
          : 'LIVE PREVIEW';

  useEffect(() => {
    const syncFullscreen = () => {
      const expanded = document.fullscreenElement === frame.current;
      if (expanded) fullscreenLayout.current?.preserveScroll();
      else {
        fullscreenLayout.current?.restore();
      }
      setFullscreen(expanded);
    };
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      restoreFullscreenLayout();
    };
  }, []);

  function generateMaterial(material: MaterialId = draftMaterial) {
    setDraftMaterial(material);
    const changedMaterial = material !== settings.material;
    if (changedMaterial) setResetKey((key) => key + 1);
    if (changedMaterial || draftMaterialCategory !== appliedMaterialCategory)
      setTiled(false);
    setAppliedMaterialCategory(draftMaterialCategory);
    setView('3d');
    const next = changedMaterial ? studioMaterialDefaults(material) : settings;
    setRequestedGeneration(next);
    setSettings(next);
    if (!changedMaterial)
      void retry().catch(() => {
        toast.error('Unable to regenerate this texture. Please try again.');
      });
  }

  function previewAdjustments(
    next: MaterialSettings,
    model = previewModel
  ): AiPreviewSettings {
    return {
      model,
      tint: next.tint,
      tintStrength: next.tintStrength,
      brightness: next.brightness ?? 0,
      saturation: next.saturation ?? 1,
      detailStrength: next.detailStrength ?? 1,
      rotation: next.rotation,
      repeats: next.repeats,
      roughness: next.roughness,
      roughnessAdjustment: next.roughnessAdjustment,
      relief: next.relief,
      seed: next.seed,
    };
  }

  function setSettings(
    next: MaterialSettings | ((previous: MaterialSettings) => MaterialSettings)
  ) {
    const updated = typeof next === 'function' ? next(settings) : next;
    writeSettings(updated);
    if (aiJob && updated.material === settings.material)
      savePreview(aiJob.id, previewAdjustments(updated));
  }

  function changeMethod(nextMethod: GenerationMethod) {
    snapshots.current[method] = {
      settings,
      category: appliedMaterialCategory,
      job: aiJob,
      model: previewModel,
      draft: draftMaterial,
      draftCategory: draftMaterialCategory,
    };
    setMethod(nextMethod);
    restoreSnapshot(
      studioPreviewSnapshot(nextMethod, snapshots.current, Boolean(ai.session))
    );
  }

  function restoreSnapshot(previous: StudioSnapshot) {
    writeSettings(previous.settings);
    setAiJob(previous.job);
    setPreviewModel(previous.model);
    setDraftMaterial(previous.draft);
    setDraftMaterialCategory(previous.draftCategory);
    setAppliedMaterialCategory(previous.category);
    setRequestedGeneration(null);
    setView('3d');
    setTiled(false);
    setResetKey((key) => key + 1);
  }

  // 只同步已有记录到预览，避免浏览器先画出默认模型。
  useLayoutEffect(() => {
    const job = ai.previewJob;
    if (
      job?.status !== 'completed' ||
      job.id === aiJob?.id ||
      job.method !== method
    )
      return;
    const category = job.category as MaterialCategory;
    const next = savedMaterialSettings(job);
    setAiJob(job);
    setPreviewModel(job.previewSettings?.model ?? aiPreviewModels[0].id);
    setDraftMaterial(next.material);
    setDraftMaterialCategory(category);
    setAppliedMaterialCategory(category);
    setTiled(false);
    setView('3d');
    setResetKey((key) => key + 1);
    setRequestedGeneration(next);
    writeSettings(next);
  }, [ai.previewJob, aiJob?.id, method]);

  function reset() {
    setSettings(studioMaterialDefaults(settings.material));
    setDraftMaterial(settings.material);
    setDraftMaterialCategory(appliedMaterialCategory);
    setResetKey((key) => key + 1);
  }
  async function download() {
    setExporting(true);
    try {
      const archive = await createExport(target);
      const url = URL.createObjectURL(archive);
      const link = document.createElement('a');
      link.href = url;
      const extension =
        archive.type === 'application/zip' ? 'zip' : 'unitypackage';
      link.download = `texture-material-${target}.${extension}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      toast.success('Your download is ready. Download started.');
    } catch {
      toast.error(
        'Unable to download this texture right now. Please try again.'
      );
    } finally {
      setExporting(false);
    }
  }
  function restoreFullscreenLayout() {
    fullscreenLayout.current?.restore();
    fullscreenLayout.current = null;
  }

  async function expand() {
    const preview = frame.current;
    if (!preview) return;
    try {
      if (document.fullscreenElement === preview)
        await document.exitFullscreen();
      else {
        restoreFullscreenLayout();
        fullscreenLayout.current = preserveFullscreenPage(preview);
        await preview.requestFullscreen({
          navigationUI: 'hide',
        });
      }
    } catch {
      restoreFullscreenLayout();
      toast.error('Full-screen preview is not available in this browser.');
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <div
        className="texture-tool"
        onPointerMove={activatePreview}
        onPointerDownCapture={activatePreview}
        onFocusCapture={activatePreview}
      >
        <div
          id={initialJob ? undefined : 'texture-generator'}
          className={`texture-workspace scroll-mt-20 ${initialJob ? 'history-workspace' : ''}`}
          ref={frame}
        >
          {!initialJob && (
            <TextureLibrary
              loadCatalog={interacting}
              portalContainer={fullscreen ? frame.current : undefined}
              preset={getMaterialPreset(draftMaterial)}
              materialCategory={draftMaterialCategory}
              selectMaterial={(material, use) => {
                setDraftMaterial(material);
                setDraftMaterialCategory(use);
              }}
              generate={generateMaterial}
              method={method}
              changeMethod={changeMethod}
              ai={ai}
              loginDraft={loginDraft}
              generating={
                busy &&
                draftMaterial === settings.material &&
                draftMaterialCategory === appliedMaterialCategory
              }
            />
          )}

          <div className="preview-column">
            <div className="preview-stage" ref={stage}>
              <div className="stage-topbar">
                <div className="view-switch">
                  {(
                    [
                      ['3d', '3D preview'],
                      ['2d', 'Texture map'],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      type="button"
                      key={mode}
                      onClick={() => setView(mode)}
                      aria-pressed={view === mode}
                    >
                      {view === mode && <span aria-hidden="true" />}
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
                <div className="stage-top-actions">
                  <div
                    className={`live-badge ${busy ? 'is-busy' : ''}`}
                    aria-live="polite"
                  >
                    <span />
                    {previewStatus}
                  </div>
                </div>
              </div>
              {hasAiResult &&
                !waitingForAiPreview &&
                view === '3d' &&
                !tiled && (
                  <AiModelNavigation
                    value={previewModel}
                    onChange={(model) => {
                      setPreviewModel(model);
                      if (aiJob)
                        savePreview(
                          aiJob.id,
                          previewAdjustments(settings, model)
                        );
                    }}
                  />
                )}
              <div
                className={`three-stage ${defaultPreview ? 'default-preview' : ''} ${view === '2d' || waitingForAiPreview ? 'stage-hidden' : ''}`}
              >
                {!previewEnabled ? (
                  <div
                    className="oak-preview"
                    role="img"
                    aria-label="Natural oak storage chest"
                  />
                ) : (
                  <MaterialViewer
                    result={result}
                    settings={settings}
                    loading={
                      !result ||
                      result.material !== settings.material ||
                      (busy && requestedGeneration === settings)
                    }
                    shape={tiled ? 'plane' : previewShape}
                    preloadModels={isAi && (Boolean(aiJob) || ai.busy)}
                    active={view !== '2d' && !waitingForAiPreview}
                    autoRotate={view === '3d' && autoRotate && !tiled}
                    tiled={tiled}
                    resetKey={resetKey}
                  />
                )}
              </div>
              {waitingForAiPreview && (
                <output
                  className="viewer-loading generation-preview-loading"
                  aria-live="polite"
                >
                  <span className="loading-orb" aria-hidden="true" />
                  <span>
                    {aiGenerating
                      ? 'Generating, this may take a few minutes…'
                      : 'Loading 3D preview…'}
                  </span>
                </output>
              )}
              {view === '2d' && !waitingForAiPreview && (
                <div className="flat-panel">
                  <TextureMapThumbnails
                    image={result?.thumbnailStrip}
                    maps={result?.maps ?? []}
                    selected={selectedMap}
                    onSelect={setChannel}
                  />
                  <div className="flat-stage">
                    <TextureMapPreview
                      result={result}
                      channel={selectedMap}
                      tiled={tiled}
                      createMap={createMap}
                      cachedImage={
                        result
                          ? cachedMap(result, selectedMap, tiled)
                          : undefined
                      }
                      rotation={settings.rotation}
                    />
                  </div>
                </div>
              )}
              {view === '3d' && !tiled && previewShape === 'wall' && (
                <a
                  className="sr-only"
                  href="https://sketchfab.com/3d-models/pedestal-39c98c97598547d9951be09a1d8fb2fb"
                  target="_blank"
                  rel="noreferrer"
                  title="Pedestal by Treleau, CC BY 4.0. Ground removed, centered and subdivided for texture preview."
                >
                  Treleau · CC BY 4.0
                </a>
              )}
              {view === '3d' && !tiled && previewShape === 'creature' && (
                <a
                  className="sr-only"
                  href="https://polyhaven.com/a/bull_head"
                  target="_blank"
                  rel="noreferrer"
                  title="Bull Head by Tina, Poly Haven, CC0."
                >
                  Tina · Poly Haven · CC0
                </a>
              )}
              <div className="stage-bottom">
                <AnimatePresence mode="wait">
                  {!waitingForAiPreview && (
                    <motion.span
                      key={preset.id}
                      className="material-caption"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.16 }}
                    >
                      {preset.displayName ?? materialDisplayName(preset.name)}
                    </motion.span>
                  )}
                </AnimatePresence>
                <div className="stage-actions">
                  <button
                    type="button"
                    className="preview-expand"
                    title={
                      fullscreen
                        ? 'Exit fullscreen preview'
                        : 'Full-screen preview'
                    }
                    aria-label={
                      fullscreen
                        ? 'Exit fullscreen preview'
                        : 'Full-screen preview'
                    }
                    onClick={expand}
                  >
                    {fullscreen ? <Minimize size={15} /> : <Expand size={15} />}
                    <span>
                      {fullscreen ? 'Exit fullscreen' : 'Full screen'}
                    </span>
                  </button>
                </div>
              </div>
              {error && !waitingForAiPreview && (
                <div className="texture-error" role="alert">
                  <strong>Texture could not load.</strong>
                  <span>{error}</span>
                  <button type="button" onClick={() => retry()}>
                    Try again
                  </button>
                </div>
              )}
            </div>
          </div>

          <aside
            className="material-controls appearance-controls"
            aria-label="Texture Adjustments"
          >
            <div className="panel-heading">
              <span>Adjust Texture</span>
              <button
                type="button"
                onClick={reset}
                aria-label="Reset Texture"
                title="Reset Texture"
              >
                <RotateCcw size={14} />
              </button>
            </div>
            <TextureAppearanceControls
              settings={settings}
              onChange={setSettings}
              onShufflePosition={() => {
                const next = {
                  ...settings,
                  seed: Math.floor(Math.random() * 1000000),
                };
                setRequestedGeneration(next);
                setSettings(next);
              }}
            />
            <div className="export-controls">
              <TextureExportSelect
                value={target}
                onChange={setTarget}
                portalContainer={fullscreen ? frame.current : undefined}
              />
              <Button
                className="download-material"
                onClick={download}
                disabled={
                  (!defaultPreview && (!result || busy)) ||
                  Boolean(error) ||
                  waitingForAiPreview ||
                  exporting
                }
                aria-busy={exporting}
              >
                {exporting ? (
                  <LoaderCircle className="animate-spin" size={16} />
                ) : (
                  <ArrowDownToLine size={16} />
                )}
                Download
              </Button>
            </div>
          </aside>
        </div>
      </div>
    </MotionConfig>
  );
}
