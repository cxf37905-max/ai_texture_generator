import type {
  ModelShape,
  TextureResult,
} from '@/lib/textures/material-presets';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import type { createShowcaseModel } from './material-showcase-model';
import { createShowcaseModelCache } from './showcase-model-cache';
import {
  anisotropyPixels,
  specularLevelInAlpha,
} from '@/lib/textures/surface-effect-pixels';
import { hardcodedMetalPixels } from '@/lib/textures/hardcoded-metal';
import { connectSurfaceLightMaps } from './surface-light-maps';
import { connectDisplacementSeamWeights } from './displacement-seam-shader';
import { resetPreviewView } from './preview-view';
import { readPreparedShowcaseModel } from './read-prepared-showcase-model';
import { readHeightPng } from '@/lib/textures/read-height-png';
import {
  acceptPreviewDownloads,
  downloadPreviewAsset,
} from '@/lib/textures/preview-download';
import type { OriginalPreviewMaps } from '@/lib/textures/material-worker-messages';
import { connectPreviewMaterialControls } from './preview-material-controls';
import {
  type PreviewPattern,
  setPreviewTextureTransform,
} from './preview-texture-transform';

const previewChannels = ['color', 'normal', 'roughness', 'metalness'] as const;

interface PreviewSettings {
  type: 'settings';
  shape: ModelShape;
  active: boolean;
  autoRotate: boolean;
  tiled: boolean;
  resetKey: number;
  subdivide?: boolean;
}
interface PreviewMaterial {
  type: 'material';
  sourceKey: string;
  size: number;
  source: OriginalPreviewMaps;
  pattern: PreviewPattern;
  tint: string;
  tintStrength: number;
  brightness: number;
  saturation: number;
  roughnessAdjustment: number;
  renderSettings: import('@/lib/textures/material-render-settings').MaterialRenderSettings;
  pixelated?: boolean;
}

export type PreviewMessage =
  | {
      type: 'init';
      downloads: Record<string, MessagePort>;
      canvas: OffscreenCanvas;
      pixelRatio: number;
      assetRoot: string;
      environmentUrl: string;
      modelsRoot: string;
    }
  | { type: 'resize'; width: number; height: number }
  | PreviewSettings
  | PreviewMaterial
  | {
      type: 'scene';
      revision: number;
      settings: PreviewSettings;
      material?: PreviewMaterial;
    }
  | { type: 'rotate'; x: number; y: number }
  | { type: 'zoom'; factor: number }
  | { type: 'dragging'; value: boolean }
  | { type: 'preload-models' }
  | { type: 'suspend' };

function createPreview(
  canvas: OffscreenCanvas,
  pixelRatio: number,
  assetRoot: string,
  environmentUrl: string,
  modelsRoot: string
) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  renderer.setPixelRatio(pixelRatio);
  renderer.transmissionResolutionScale = 0.5;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const sunLight = new THREE.DirectionalLight('#fff4e2', 2.4);
  sunLight.position.set(-3, 4, 3.5);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.left = -2.8;
  sunLight.shadow.camera.right = 2.8;
  sunLight.shadow.camera.top = 2.8;
  sunLight.shadow.camera.bottom = -2.8;
  sunLight.shadow.camera.near = 0.1;
  sunLight.shadow.camera.far = 16;
  sunLight.shadow.bias = -0.0003;
  sunLight.shadow.normalBias = 0.015;
  sunLight.shadow.camera.updateProjectionMatrix();
  const fillLight = new THREE.DirectionalLight('#cfe2ff', 0.35);
  fillLight.position.set(4, 1.5, -3);
  scene.add(sunLight, fillLight, new THREE.AmbientLight('#f5ede5', 0.08));
  const camera = new THREE.PerspectiveCamera(35, 1, 0.005, 100);
  camera.position.set(0, 0.25, 6.4);
  const controls = new OrbitControls(camera);
  controls.enableDamping = true;
  controls.minDistance = 0.03;
  controls.maxDistance = 80;

  function frameModel(shape: ModelShape) {
    const damping = controls.enableDamping;
    controls.enableDamping = false;
    controls.reset();
    controls.target.set(0, shape === 'table' ? -0.05 : 0, 0);
    resetPreviewView(camera, controls.target);
    showcase?.resetRotation();
    controls.update();
    controls.saveState();
    controls.enableDamping = damping;
  }

  let environment: THREE.WebGLRenderTarget | undefined;
  let studioLightingLoading: Promise<void> | undefined;
  function prepareStudioLighting() {
    studioLightingLoading ??= (async () => {
      const pmrem = new THREE.PMREMGenerator(renderer);
      try {
        const hdr = await downloadPreviewAsset(environmentUrl, (address) =>
          new HDRLoader().loadAsync(address)
        );
        hdr.mapping = THREE.EquirectangularReflectionMapping;
        environment = pmrem.fromEquirectangular(hdr);
        hdr.dispose();
      } catch (error) {
        console.warn(
          `Environment HDR failed to load from ${environmentUrl}; falling back to RoomEnvironment.`,
          error
        );
        const room = new RoomEnvironment();
        environment = pmrem.fromScene(room, 0.04);
        room.dispose();
      } finally {
        pmrem.dispose();
      }
    })();
    return studioLightingLoading;
  }

  const material = new THREE.MeshPhysicalMaterial({
    color: '#d9cbbb',
    roughness: 0.7,
  });
  const modelCache = createShowcaseModelCache(material, assetRoot, modelsRoot);
  const setSurfaceLightMaps = connectSurfaceLightMaps(material);
  const setPreviewMaterialControls = connectPreviewMaterialControls(material);
  // 最后接入：包裹前面所有 onBeforeCompile 注入，位移按接缝权重衰减。
  connectDisplacementSeamWeights(material);
  const surfaceGeometry = new THREE.BufferGeometry();
  const mesh = new THREE.Mesh(surfaceGeometry, material);
  mesh.receiveShadow = true;
  let showcase: Awaited<ReturnType<typeof createShowcaseModel>> | undefined;
  scene.add(mesh);

  let settings: Extract<PreviewMessage, { type: 'settings' }> | undefined;
  let sized = false;
  let viewWidth = 0;
  let viewHeight = 0;
  let dragging = false;
  let ready = false;
  let revision = 0;
  let lost = false;
  let queued = false;
  let needsDraw = true;
  let previousTime = 0;
  let textures: THREE.Texture[] = [];
  let materialLoading = false;
  let upgrading = false;
  let materialRequest = 0;
  let loadedSource: { key: string; size: number } | undefined;
  let texturePattern:
    | {
        pattern: PreviewPattern;
        width: number;
        height: number;
      }
    | undefined;

  let geometryRequest = 0;
  let sceneLoading = false;

  async function updateGeometry(
    shape: ModelShape,
    subdivide = true,
    preserveView = false
  ) {
    const request = ++geometryRequest;
    const keepView = preserveView && (Boolean(showcase) || shape === 'plane');
    const rotation = preserveView
      ? showcase?.model.rotation.clone()
      : undefined;
    sceneLoading = true;
    ready = false;
    self.postMessage({ type: 'loading', revision });
    try {
      const [nextModel, planeMeshes] = await Promise.all([
        shape !== 'plane' ? modelCache.get(shape, subdivide) : undefined,
        shape === 'plane'
          ? readPreparedShowcaseModel(assetRoot, 'plane', subdivide)
          : undefined,
        prepareStudioLighting(),
      ]);
      if (request !== geometryRequest) {
        for (const planeMesh of planeMeshes ?? []) planeMesh.geometry.dispose();
        return;
      }
      if (showcase) {
        scene.remove(showcase.model);
      }
      showcase = nextModel;
      if (showcase) {
        if (rotation) showcase.model.rotation.copy(rotation);
        scene.add(showcase.model);
      }
      scene.background = null;
      scene.backgroundIntensity = 0.88;
      scene.environment = environment?.texture ?? null;
      scene.environmentIntensity = 1;
      mesh.visible = shape === 'plane';
      if (planeMeshes) {
        if (planeMeshes.length !== 1)
          throw new Error('平面预计算文件的部件数量无效');
        mesh.geometry.dispose();
        mesh.geometry = planeMeshes[0].geometry;
      }
      if (!keepView) frameModel(shape);
      sceneLoading = false;
      previousTime = 0;
      invalidate();
    } catch (error) {
      if (request !== geometryRequest) return;
      self.postMessage({
        type: 'error',
        message:
          error instanceof Error
            ? error.message
            : 'Unable to load the preview model.',
      });
    }
  }

  function updateTextureTransforms(tiled: boolean) {
    if (!texturePattern) return;
    const { pattern, width, height } = texturePattern;
    for (const texture of textures) {
      texture.matrixAutoUpdate = false;
      setPreviewTextureTransform(texture.matrix, pattern, width, tiled, height);
    }
  }

  function scheduleFrame() {
    if (
      queued ||
      lost ||
      sceneLoading ||
      materialLoading ||
      !sized ||
      !settings?.active
    )
      return;
    queued = true;
    if (typeof self.requestAnimationFrame === 'function')
      self.requestAnimationFrame(drawFrame);
    else self.setTimeout(() => drawFrame(performance.now()), 34);
  }

  function drawFrame(now: number) {
    queued = false;
    if (lost || sceneLoading || materialLoading || !settings?.active) return;
    const rotating = settings.autoRotate && !dragging;
    if (!needsDraw && rotating && now - previousTime < 15.5) {
      scheduleFrame();
      return;
    }
    const delta = previousTime ? Math.min((now - previousTime) / 1000, 0.1) : 0;
    previousTime = now;
    const cameraMoved = controls.update();
    if (rotating && showcase) showcase.model.rotation.y += delta * 0.16;
    if (needsDraw || cameraMoved || rotating) {
      needsDraw = false;
      renderer.render(scene, camera);
      if (!ready && !upgrading) {
        ready = true;
        self.postMessage({ type: 'ready', revision });
      }
    }
    if (rotating || cameraMoved) scheduleFrame();
  }

  function invalidate() {
    needsDraw = true;
    scheduleFrame();
  }

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    lost = true;
    self.postMessage({ type: 'error' });
  });

  function updateSettings(next: Extract<PreviewMessage, { type: 'settings' }>) {
    const switched = settings?.shape !== next.shape;
    const changedSubdivision =
      (settings?.subdivide ?? true) !== (next.subdivide ?? true);
    if (!switched && settings?.resetKey !== next.resetKey) {
      frameModel(next.shape);
    }
    if (switched || settings?.tiled !== next.tiled) {
      updateTextureTransforms(next.tiled);
    }
    if (settings?.active !== next.active) previousTime = 0;
    settings = next;
    if (switched || changedSubdivision)
      void updateGeometry(next.shape, next.subdivide ?? true, !switched);
  }

  function applyPreviewValues({
    pattern,
    size,
    source,
    tint,
    tintStrength,
    brightness,
    saturation,
    roughnessAdjustment,
    renderSettings,
  }: PreviewMaterial) {
    const { scale, midlevel } = renderSettings.displacement;
    const { width, height } = source.dimensions ?? {
      width: size,
      height: size,
    };
    texturePattern = { pattern, width, height };
    // 深度已按展示模型校准，不再偷偷放大高度图；预览和下载使用同一组参数。
    material.displacementScale = scale;
    material.displacementBias = -scale * midlevel;
    updateTextureTransforms(settings?.tiled ?? false);
    setPreviewMaterialControls(
      roughnessAdjustment,
      tint,
      tintStrength,
      brightness,
      saturation,
      pattern.rotation
    );
    const normalIsDirectX = source.maps.some(
      (map) => map.channel === 'normal' && map.label.includes('DirectX')
    );
    material.normalScale.set(
      renderSettings.normalStrength,
      normalIsDirectX
        ? -renderSettings.normalStrength
        : renderSettings.normalStrength
    );
    material.roughness = renderSettings.roughness;
  }

  async function updateMaterial(message: PreviewMaterial) {
    const {
      sourceKey,
      source: {
        maps: sourceMaps,
        decodedHeight,
        pixels,
        colorAlpha,
        dimensions,
        pixelDimensions,
      },
      size,
      pixelated,
      renderSettings,
    } = message;
    const { width, height } = dimensions ?? { width: size, height: size };
    const request = ++materialRequest;
    upgrading =
      loadedSource?.key === sourceKey &&
      loadedSource.size === 1024 &&
      size === 2048;
    if (loadedSource?.key === sourceKey && loadedSource.size === size) {
      applyPreviewValues(message);
      materialLoading = false;
      return;
    }
    // 解码高清贴图时继续绘制上一帧材质，沿用相机、当前旋转和调节值。
    materialLoading = !upgrading;
    const sourceBitmaps = new Map<keyof TextureResult['pixels'], ImageBitmap>();
    const readableMaps = sourceMaps.filter(
      (map) =>
        !(decodedHeight && map.channel === 'height') &&
        map.channel &&
        [
          'color',
          'normal',
          'height',
          'roughness',
          'metalness',
          'occlusion',
          'opacity',
          'emission',
          'specular',
          'translucency',
          'scattering',
        ].includes(map.channel)
    );
    const decoded = await Promise.allSettled(
      readableMaps.map(async (map) => {
        const bitmap = await createImageBitmap(map.image, {
          imageOrientation: 'flipY',
          colorSpaceConversion:
            map.channel === 'color' ||
            map.channel === 'emission' ||
            map.channel === 'specular'
              ? 'default'
              : 'none',
          premultiplyAlpha: 'none',
        });
        sourceBitmaps.set(map.channel!, bitmap);
      })
    );
    const failure = decoded.find((result) => result.status === 'rejected');
    if (failure || request !== materialRequest) {
      for (const bitmap of sourceBitmaps.values()) bitmap.close();
      if (failure?.status === 'rejected') throw failure.reason;
      return;
    }
    let nativeHeight:
      | { pixels: Float32Array; width: number; height: number }
      | undefined;
    const sourceHeight = readableMaps.find((map) => map.channel === 'height');
    if (decodedHeight || sourceHeight) {
      try {
        if (decodedHeight) {
          const pixels = new Float32Array(await decodedHeight.arrayBuffer());
          const dimensions = pixelDimensions?.height ?? { width, height };
          if (pixels.length !== dimensions.width * dimensions.height)
            throw new Error('Unexpected height map dimensions.');
          nativeHeight = { pixels, ...dimensions };
        } else if (sourceHeight) {
          const bytes = new Uint8Array(await sourceHeight.image.arrayBuffer());
          if (bytes[0] === 137 && bytes[1] === 80 && bytes[24] === 16) {
            const header = new DataView(bytes.buffer);
            const width = header.getUint32(16),
              height = header.getUint32(20);
            const values = readHeightPng(bytes, width, height);
            if (values) nativeHeight = { pixels: values, width, height };
          }
        }
      } catch (error) {
        for (const bitmap of sourceBitmaps.values()) bitmap.close();
        throw error;
      }
    }
    if (request !== materialRequest) {
      for (const bitmap of sourceBitmaps.values()) bitmap.close();
      return;
    }
    const firstMaterial = material.map === null;
    const hadMetalness = material.metalnessMap !== null;
    const hadRelief = material.displacementMap !== null;
    const hadOcclusion = material.aoMap !== null;
    const hadOpacity = material.alphaMap !== null;
    const hadEmission = material.emissiveMap !== null;
    const hadAnisotropy = material.anisotropyMap !== null;
    const hadSpecular = material.specularColorMap !== null;
    const hadSpecularLevel = material.specularIntensityMap !== null;
    const wasTransparent = material.transparent;
    const hadTransmission = material.transmission > 0;
    const decodedMetal =
      pixels.hardcodedMetal && pixels.color && !sourceBitmaps.has('metalness')
        ? hardcodedMetalPixels(pixels.hardcodedMetal, pixels.color)
        : null;
    const renderedPixels = decodedMetal
      ? { ...pixels, ...decodedMetal }
      : pixels;
    const createTexture = (
      channel: keyof TextureResult['pixels'],
      rgba?: Uint8ClampedArray
    ) => {
      const bitmap = sourceBitmaps.get(channel);
      if (!bitmap && !rgba) return null;
      const imageSize = pixelDimensions?.[channel];
      const texture = bitmap
        ? new THREE.Texture(bitmap)
        : new THREE.DataTexture(
            rgba,
            imageSize?.width ?? width,
            imageSize?.height ?? height,
            THREE.RGBAFormat
          );
      texture.colorSpace =
        channel === 'color' || channel === 'emission' || channel === 'specular'
          ? THREE.SRGBColorSpace
          : THREE.NoColorSpace;
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.flipY = !bitmap;
      texture.magFilter = pixelated ? THREE.NearestFilter : THREE.LinearFilter;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.generateMipmaps = true;
      texture.anisotropy = Math.min(
        8,
        renderer.capabilities.getMaxAnisotropy()
      );
      texture.needsUpdate = true;
      return texture;
    };
    const primaryTextures = previewChannels.map((channel) =>
      createTexture(channel, renderedPixels[channel])
    );
    const occlusionMap = createTexture('occlusion');
    let heightMap: THREE.Texture | null = null;
    if (nativeHeight) {
      sourceBitmaps.get('height')?.close();
      heightMap = new THREE.DataTexture(
        nativeHeight.pixels,
        nativeHeight.width,
        nativeHeight.height,
        THREE.RedFormat,
        THREE.FloatType
      );
      heightMap.wrapS = heightMap.wrapT = THREE.RepeatWrapping;
      heightMap.flipY = true;
      const linearHeight =
        !pixelated && renderer.extensions.has('OES_texture_float_linear');
      heightMap.magFilter = !linearHeight
        ? THREE.NearestFilter
        : THREE.LinearFilter;
      heightMap.minFilter = heightMap.magFilter;
      heightMap.generateMipmaps = false;
      heightMap.needsUpdate = true;
    } else {
      heightMap = createTexture('height');
    }
    if (upgrading) {
      // Stage GPU uploads while the old set is still rotating. Swap all maps together.
      const pending = [...primaryTextures, occlusionMap, heightMap].filter(
        (texture) => texture !== null
      );
      let prepared = false;
      try {
        for (const texture of pending) {
          renderer.initTexture(texture);
          await new Promise<void>((resolve) => setTimeout(resolve, 18));
          if (request !== materialRequest || lost) return;
        }
        prepared = true;
      } finally {
        if (!prepared) {
          for (const texture of pending) texture.dispose();
          for (const bitmap of sourceBitmaps.values()) bitmap.close();
        }
      }
    }
    for (const texture of textures) {
      if (texture.image instanceof ImageBitmap) texture.image.close();
      texture.dispose();
    }
    [
      material.map,
      material.normalMap,
      material.roughnessMap,
      material.metalnessMap,
    ] = primaryTextures;
    textures = primaryTextures.filter((texture) => texture !== null);
    material.aoMap = occlusionMap;
    material.aoMapIntensity = 1;
    if (occlusionMap) textures.push(occlusionMap);
    const opacityMap = createTexture('opacity');
    const emissionMap = createTexture('emission');
    material.alphaMap = opacityMap;
    material.emissiveMap = emissionMap;
    material.emissive.setHex(emissionMap ? 0xffffff : 0x000000);
    material.transparent = Boolean(opacityMap) || colorAlpha;
    material.alphaTest = material.transparent ? 0.01 : 0;
    if (opacityMap) textures.push(opacityMap);
    if (emissionMap) textures.push(emissionMap);
    const translucencyMap = createTexture('translucency');
    const scatteringMap = createTexture('scattering');
    setSurfaceLightMaps(
      translucencyMap,
      scatteringMap,
      renderSettings.scatteringStrength
    );
    if (translucencyMap) textures.push(translucencyMap);
    if (scatteringMap) textures.push(scatteringMap);
    const effectChannels = [
      ['specular', 'specularColorMap'],
      ['specularLevel', 'specularIntensityMap'],
    ] as const;
    for (const [channel, map] of effectChannels) {
      const rgba = renderedPixels[channel];
      const texture = createTexture(
        channel,
        channel === 'specularLevel' && rgba ? specularLevelInAlpha(rgba) : rgba
      );
      material[map] = texture;
      if (texture) textures.push(texture);
    }
    const anisotropyMap = pixels.anisotropyStrength
      ? createTexture(
          'anisotropyStrength',
          anisotropyPixels(pixels.anisotropyStrength, pixels.anisotropyRotation)
        )
      : null;
    material.anisotropyMap = anisotropyMap;
    material.anisotropy = anisotropyMap ? 1 : 0;
    if (anisotropyMap) textures.push(anisotropyMap);
    material.displacementMap = heightMap;
    if (heightMap) textures.push(heightMap);
    applyPreviewValues(message);
    material.color.set('#ffffff');
    material.specularIntensity = 1;
    material.metalness = renderSettings.metalness;
    material.transmission = renderSettings.transmission;
    material.ior = renderSettings.ior;
    material.thickness = renderSettings.thickness;
    if (
      firstMaterial ||
      hadRelief !== Boolean(heightMap) ||
      hadMetalness !== Boolean(material.metalnessMap) ||
      hadOcclusion !== Boolean(material.aoMap) ||
      hadOpacity !== Boolean(material.alphaMap) ||
      hadEmission !== Boolean(material.emissiveMap) ||
      hadAnisotropy !== Boolean(material.anisotropyMap) ||
      hadSpecular !== Boolean(material.specularColorMap) ||
      hadSpecularLevel !== Boolean(material.specularIntensityMap) ||
      wasTransparent !== material.transparent ||
      hadTransmission !== material.transmission > 0
    )
      material.needsUpdate = true;
    loadedSource = { key: sourceKey, size };
    upgrading = false;
    materialLoading = false;
  }

  function displayMaterial(
    message: Extract<PreviewMessage, { type: 'material' }>
  ) {
    const request = materialRequest + 1;
    void updateMaterial(message)
      .then(() => {
        if (request === materialRequest) invalidate();
      })
      .catch((error) => {
        if (request !== materialRequest) return;
        materialLoading = false;
        if (upgrading) {
          upgrading = false;
          console.warn(
            'Keeping the current preview after texture decoding failed.',
            error
          );
          return;
        }
        self.postMessage({
          type: 'error',
          message:
            error instanceof Error
              ? error.message
              : 'Unable to read the original texture images.',
        });
      });
  }

  return (message: Exclude<PreviewMessage, { type: 'init' }>) => {
    if (message.type === 'preload-models') {
      void modelCache.preload((shape, success) => {
        self.postMessage({ type: 'model-ready', shape, success });
      });
      return;
    }
    if (message.type === 'scene') {
      if (revision !== message.revision) ready = false;
      revision = message.revision;
      // 模型设置和新贴图在同一条消息内更新，完成后才渲染第一帧。
      updateSettings(message.settings);
      if (message.material) displayMaterial(message.material);
      invalidate();
      return;
    }
    if (message.type === 'suspend') {
      if (settings) settings.active = false;
      dragging = false;
      controls.reset();
      previousTime = 0;
      return;
    }
    if (message.type === 'resize') {
      if (message.width === viewWidth && message.height === viewHeight) return;
      viewWidth = message.width;
      viewHeight = message.height;
      renderer.setSize(message.width, message.height, false);
      camera.aspect = message.width / message.height;
      camera.updateProjectionMatrix();
      sized = true;
      // 尺寸变化会清空画布，同一轮消息里重画，避免全屏时闪过空白帧。
      if (!lost && !sceneLoading && !materialLoading && settings?.active) {
        renderer.render(scene, camera);
      }
    } else if (message.type === 'settings') updateSettings(message);
    else if (message.type === 'material') displayMaterial(message);
    else if (message.type === 'rotate') {
      controls.rotateLeft(message.x);
      controls.rotateUp(message.y);
    } else if (message.type === 'zoom') {
      if (message.factor < 1) controls.dollyIn(message.factor);
      else controls.dollyOut(1 / message.factor);
    } else dragging = message.value;
    invalidate();
  };
}

let updatePreview: ReturnType<typeof createPreview> | undefined;
self.onmessage = ({ data }: MessageEvent<PreviewMessage>) => {
  try {
    if (data.type === 'init') {
      acceptPreviewDownloads(data.downloads);
      updatePreview = createPreview(
        data.canvas,
        data.pixelRatio,
        data.assetRoot,
        data.environmentUrl,
        data.modelsRoot
      );
    } else updatePreview?.(data);
  } catch (error) {
    self.postMessage({
      type: 'error',
      message:
        error instanceof Error
          ? error.message
          : 'Unable to display the 3D preview.',
    });
  }
};
