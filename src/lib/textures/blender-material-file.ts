import { gunzipSync, strToU8 } from 'fflate';
import type { MaterialRenderSettings } from './material-render-settings';

interface ImageSlot {
  length: number;
  pointer: number;
  block: number;
  path: number;
  packedPath: number;
}

interface TemplateConnection {
  address: string;
  next: number;
  prev: number;
  socketLink: number;
  conditions: string[];
}

interface BlenderTemplateLayout {
  materialName: number;
  images: Record<string, ImageSlot>;
  settings: { offset: number; key: string }[];
  links: TemplateConnection[];
  treeLinks: number;
}

export interface BlenderImage {
  file: string;
  bytes: Uint8Array;
}

let templateRequest:
  | Promise<{ bytes: Uint8Array; layout: BlenderTemplateLayout }>
  | undefined;

async function readTemplate() {
  const templateRoot = new URL('/texture-export/', globalThis.location.origin);
  const [binary, descriptor] = await Promise.all([
    fetch(new URL('material-template.blend.gz', templateRoot)),
    fetch(new URL('material-template.json', templateRoot)),
  ]);
  if (!binary.ok || !descriptor.ok)
    throw new Error('The Blender export template is unavailable.');
  return {
    bytes: gunzipSync(new Uint8Array(await binary.arrayBuffer())),
    layout: (await descriptor.json()) as BlenderTemplateLayout,
  };
}

function reconnectMaterial(
  view: DataView,
  layout: BlenderTemplateLayout,
  images: Record<string, BlenderImage>
) {
  const enabled = layout.links.filter(({ conditions }) =>
    conditions.every((channel) =>
      channel.startsWith('!')
        ? !images[channel.slice(1)]
        : Boolean(images[channel])
    )
  );
  for (const link of layout.links)
    view.setBigUint64(link.socketLink, BigInt(0), true);
  enabled.forEach((link, index) => {
    view.setBigUint64(
      link.prev,
      BigInt(enabled[index - 1]?.address ?? 0),
      true
    );
    view.setBigUint64(
      link.next,
      BigInt(enabled[index + 1]?.address ?? 0),
      true
    );
    view.setBigUint64(link.socketLink, BigInt(link.address), true);
  });
  view.setBigUint64(layout.treeLinks, BigInt(enabled[0]?.address ?? 0), true);
  view.setBigUint64(
    layout.treeLinks + 8,
    BigInt(enabled.at(-1)?.address ?? 0),
    true
  );
}

export async function createBlenderMaterial(
  images: Record<string, BlenderImage>,
  settings: MaterialRenderSettings,
  name = 'Texture Material'
) {
  templateRequest ??= readTemplate().catch((error) => {
    templateRequest = undefined;
    throw error;
  });
  const { bytes, layout } = await templateRequest;
  const template = bytes.slice();
  const view = new DataView(template.buffer);
  template.fill(0, layout.materialName, layout.materialName + 64);
  template.set(
    strToU8(name.replace(/[^a-z0-9 _-]/gi, ' ').slice(0, 63)),
    layout.materialName
  );
  const { displacement, ...surface } = settings;
  const mapping = settings.textureMapping;
  const rotation = ((mapping?.rotationDegrees ?? 0) * Math.PI) / 180;
  const values = {
    ...surface,
    scatteringStrength: surface.scatteringStrength ?? 1,
    scatteringWeight: images.scatteringScaleMap ? 1 : 0,
    'displacement.scale': displacement.scale,
    'displacement.midlevel': displacement.midlevel,
    'mapping.offset.x': mapping?.offset[0] ?? 0,
    'mapping.offset.y': mapping?.offset[1] ?? 0,
    'mapping.scale.x': mapping?.scale[0] ?? 1,
    'mapping.scale.y': mapping?.scale[1] ?? 1,
    'mapping.rotation': rotation,
    'mapping.normalRotation': -rotation,
  };
  for (const { offset, key } of layout.settings) {
    const value = values[key as keyof typeof values];
    if (typeof value !== 'number' || !Number.isFinite(value))
      throw new Error(`Invalid Blender material setting: ${key}.`);
    view.setFloat32(offset, value, true);
  }

  reconnectMaterial(view, layout, images);
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let cursor = 0;
  const slots = Object.entries(layout.images).sort(
    (a, b) => a[1].block - b[1].block
  );
  // 所有字段先写完，再替换图片块。块地址是文件内的引用标识。
  for (const [index, [channel, slot]] of slots.entries()) {
    const image = images[channel];
    if (!image) continue;
    const address =
      BigInt('0x4000000000000000') + BigInt(index) * BigInt(2 ** 32);
    view.setUint32(slot.length, image.bytes.length, true);
    view.setBigUint64(slot.pointer, address, true);
    view.setBigUint64(slot.block + 8, address, true);
    const path = strToU8(`//${image.file}\0`);
    template.set(path, slot.path);
    template.set(path, slot.packedPath);
  }
  for (const [channel, slot] of slots) {
    const image = images[channel];
    if (!image) continue;
    const oldLength = view.getUint32(slot.block + 4, true);
    const newLength = Math.ceil(image.bytes.length / 4) * 4;
    view.setUint32(slot.block + 4, newLength, true);
    parts.push(template.subarray(cursor, slot.block + 24));
    parts.push(new Uint8Array(image.bytes));
    if (newLength > image.bytes.length)
      parts.push(new Uint8Array(newLength - image.bytes.length));
    cursor = slot.block + 24 + oldLength;
  }
  parts.push(template.subarray(cursor));
  return new Blob(parts, { type: 'application/octet-stream' });
}
