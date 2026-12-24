import { type Material, Mesh, Texture } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { downloadPreviewAsset } from '@/lib/textures/preview-download';

export function openAssetUrl(root: string, file: string) {
  return new URL(`showcase/v1-${file}`, root).href;
}

export async function loadOpenModel(root: string, asset: string) {
  const url = openAssetUrl(root, `${asset}.glb`);
  const buffer = await downloadPreviewAsset(url, async (address) => {
    const response = await fetch(address);
    if (!response.ok)
      throw new Error(
        `Failed to load model ${asset} (HTTP ${response.status}).`
      );
    return response.arrayBuffer();
  });

  const { scene } = await new GLTFLoader().parseAsync(
    buffer,
    new URL('.', url).href
  );
  const meshes: Mesh[] = [];
  scene.traverse((node) => {
    if (node instanceof Mesh) meshes.push(node);
  });

  const geometries = new Set(meshes.map((mesh) => mesh.geometry));
  const materials = new Set<Material>(meshes.flatMap((mesh) => mesh.material));
  const textures = new Set<Texture>();
  for (const material of materials)
    for (const value of Object.values(material))
      if (value instanceof Texture) textures.add(value);

  return {
    scene,
    meshes,
    dispose() {
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
      const images = new Set(Array.from(textures, (texture) => texture.image));
      for (const texture of textures) texture.dispose();
      for (const image of images)
        if (image instanceof ImageBitmap) image.close();
    },
  };
}
