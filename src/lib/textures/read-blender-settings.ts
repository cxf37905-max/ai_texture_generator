import { gunzipSync } from 'fflate';
import { decompress } from 'fzstd';
import type { AuthorMaterialSettings } from './author-material-settings';

interface Field {
  name: string;
  type: string;
  offset: number;
  length: number;
  pointer: boolean;
}
interface Structure {
  name: string;
  length: number;
  fields: Field[];
}
interface Block {
  address: bigint;
  start: number;
  length: number;
  structure: number;
  code: string;
}

// 只读取工程中的数据和连接，不运行工程里附带的任何脚本。
export function readBlenderSettings(input: Uint8Array): AuthorMaterialSettings {
  const bytes = input[0] === 31 && input[1] === 139 ? gunzipSync(input)
    : input[0] === 0x28 && input[1] === 0xb5 && input[2] === 0x2f && input[3] === 0xfd ? decompress(input)
      : input;
  const text = (offset: number, length: number) =>
    new TextDecoder()
      .decode(bytes.subarray(offset, offset + length))
      .split('\0')[0];
  const modern = text(7, 6) === '17-01v';
  if (text(0, 7) !== 'BLENDER' || (!modern && bytes[8] !== 118))
    throw new Error('This Blender material uses an unsupported file layout.');
  const pointerSize = modern ? 8 : bytes[7] === 45 ? 8 : bytes[7] === 95 ? 4 : 0;
  if (!pointerSize) throw new Error('Invalid Blender pointer layout.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const pointer = (offset: number) =>
    pointerSize === 8
      ? view.getBigUint64(offset, true)
      : BigInt(view.getUint32(offset, true));
  const blocks: Block[] = [];
  const blockHeaderSize = modern ? 32 : 16 + pointerSize;
  for (let offset = modern ? 17 : 12; offset + blockHeaderSize <= bytes.length; ) {
    const code = text(offset, 4),
      length = modern ? Number(view.getBigUint64(offset + 16, true)) : view.getUint32(offset + 4, true);
    const start = offset + blockHeaderSize;
    if (start + length > bytes.length)
      throw new Error('Invalid Blender block length.');
    blocks.push({
      code,
      length,
      start,
      address: pointer(offset + 8),
      structure: view.getUint32(offset + (modern ? 4 : 8 + pointerSize), true),
    });
    if (code === 'ENDB') break;
    offset = start + length;
  }
  const dna = blocks.find((block) => block.code === 'DNA1');
  if (!dna)
    throw new Error('The Blender material has no structure definitions.');
  let cursor = dna.start;
  const tag = (expected: string) => {
    if (text(cursor, 4) !== expected)
      throw new Error(`Invalid Blender structure section: ${expected}.`);
    cursor += 4;
  };
  const word = () => {
    const value = view.getUint16(cursor, true);
    cursor += 2;
    return value;
  };
  const count = () => {
    const value = view.getUint32(cursor, true);
    cursor += 4;
    return value;
  };
  const strings = (length: number) => {
    const values: string[] = [];
    for (let i = 0; i < length; i++) {
      const end = bytes.indexOf(0, cursor);
      if (end < cursor || end >= dna.start + dna.length)
        throw new Error('Invalid Blender structure string.');
      values.push(text(cursor, end - cursor));
      cursor = end + 1;
    }
    cursor = dna.start + ((cursor - dna.start + 3) & ~3);
    return values;
  };
  tag('SDNA');
  tag('NAME');
  const names = strings(count());
  tag('TYPE');
  const types = strings(count());
  tag('TLEN');
  const lengths = types.map(() => word());
  cursor = dna.start + ((cursor - dna.start + 3) & ~3);
  tag('STRC');
  const structures: Structure[] = [];
  for (let i = 0, length = count(); i < length; i++) {
    const type = word(),
      fieldCount = word();
    let offset = 0;
    const fields: Field[] = [];
    for (let j = 0; j < fieldCount; j++) {
      const fieldType = word(),
        name = names[word()];
      if (!name || lengths[fieldType] === undefined)
        throw new Error('Invalid Blender structure field.');
      const arraySize = [...name.matchAll(/\[(\d+)\]/g)].reduce(
        (product, match) => product * Number(match[1]),
        1
      );
      const length =
        (name.includes('*') ? pointerSize : lengths[fieldType]) * arraySize;
      fields.push({
        name: name.replace(/^\*/, '').replace(/\[.*$/, ''),
        type: types[fieldType],
        offset,
        length,
        pointer: name.includes('*'),
      });
      offset += length;
    }
    structures.push({ name: types[type], length: lengths[type], fields });
  }
  const alignments = new Map<string, number>();
  const alignmentOf = (type: string): number => {
    const known = alignments.get(type);
    if (known) return known;
    const structure = structures.find(entry => entry.name === type);
    const alignment = structure
      ? Math.max(1, ...structure.fields.map(field => field.pointer ? pointerSize : alignmentOf(field.type)))
      : Math.min(8, Math.max(1, lengths[types.indexOf(type)] ?? 1));
    alignments.set(type, alignment);
    return alignment;
  };
  for (const structure of structures) {
    let offset = 0;
    for (const field of structure.fields) {
      const alignment = field.pointer ? pointerSize : alignmentOf(field.type);
      offset = Math.ceil(offset / alignment) * alignment;
      field.offset = offset;
      offset += field.length;
    }
  }
  const offsetOf = (type: string, field: string) => {
    const structure = structures.find((entry) => entry.name === type);
    const offset = structure?.fields.find(
      (entry) => entry.name === field
    )?.offset;
    if (offset === undefined)
      throw new Error(`Unsupported Blender material field: ${type}.${field}.`);
    return offset;
  };
  // Blender 的文件地址是引用标识。先找整块，再检查块内的引用。
  const blocksByAddress = new Map(
    blocks.filter((block) => block.address !== BigInt(0)).map((block) => [block.address, block])
  );
  const location = (address: bigint) => {
    const block = blocksByAddress.get(address) ?? blocks.find(
      (entry) =>
        address >= entry.address &&
        address < entry.address + BigInt(entry.length)
    );
    if (!block)
      throw new Error(`The Blender material contains an invalid data pointer: ${address.toString(16)}.`);
    return block.start + Number(address - block.address);
  };
  const nodes = new Map<
    bigint,
    {
      type: string;
      inputs: Map<string, { address: bigint; value: number | undefined }>;
    }
  >();
  for (const block of blocks.filter(
    (entry) => structures[entry.structure]?.name === 'bNode'
  )) {
    const type = text(block.start + offsetOf('bNode', 'idname'), 64);
    const inputs = new Map<
      string,
      { address: bigint; value: number | undefined }
    >();
    let address = pointer(block.start + offsetOf('bNode', 'inputs'));
    const visited = new Set<bigint>();
    while (address) {
      if (visited.has(address))
        throw new Error('The Blender material contains a socket cycle.');
      visited.add(address);
      const socket = location(address),
        defaultAddress = pointer(
          socket + offsetOf('bNodeSocket', 'default_value')
        );
      const socketType = text(socket + offsetOf('bNodeSocket', 'idname'), 64);
      const value =
        defaultAddress && socketType.startsWith('NodeSocketFloat')
          ? view.getFloat32(
              location(defaultAddress) +
                offsetOf('bNodeSocketValueFloat', 'value'),
              true
            )
          : undefined;
      inputs.set(text(socket + offsetOf('bNodeSocket', 'name'), 64), {
        address,
        value,
      });
      address = pointer(socket);
    }
    nodes.set(block.address, { type, inputs });
  }
  const links = blocks
    .filter((entry) => structures[entry.structure]?.name === 'bNodeLink')
    .map((block) => ({
      from: pointer(block.start + offsetOf('bNodeLink', 'fromnode')),
      to: pointer(block.start + offsetOf('bNodeLink', 'tonode')),
      socket: pointer(block.start + offsetOf('bNodeLink', 'tosock')),
    }));
  const outputs = [...nodes.entries()].filter(
    ([, node]) => node.type === 'ShaderNodeOutputMaterial'
  );
  if (outputs.length !== 1)
    throw new Error(
      'The author project has multiple or missing output materials; its preview material is ambiguous.'
    );
  const [outputAddress, output] = outputs[0];
  const connectedNode = (target: bigint, socket: string) => {
    const input = nodes.get(target)?.inputs.get(socket);
    const link =
      input &&
      links.find((link) => link.to === target && link.socket === input.address);
    return link
      ? { address: link.from, node: nodes.get(link.from)! }
      : undefined;
  };
  const scalar = (address: bigint, name: string) => {
    const input = nodes.get(address)?.inputs.get(name);
    if (
      !input ||
      connectedNode(address, name) ||
      input.value === undefined ||
      !Number.isFinite(input.value)
    )
      throw new Error(
        `The author material uses an unsupported calculation for ${name}.`
      );
    return input.value;
  };
  const result: AuthorMaterialSettings = {};
  const displacement = connectedNode(outputAddress, 'Displacement');
  if (displacement) {
    if (displacement.node.type !== 'ShaderNodeDisplacement')
      throw new Error(
        'The author uses a displacement graph that cannot be transferred directly.'
      );
    result.displacement = {
      scale: scalar(displacement.address, 'Scale'),
      midlevel: scalar(displacement.address, 'Midlevel'),
    };
  } else result.usesDisplacement = false;
  const surface = connectedNode(outputAddress, 'Surface');
  if (surface?.node.type === 'ShaderNodeBsdfPrincipled') {
    const roughness = connectedNode(surface.address, 'Roughness');
    const diffuseRoughness = connectedNode(surface.address, 'Diffuse Roughness');
    if (roughness && diffuseRoughness?.address === roughness.address)
      result.usesRoughnessForDiffuse = true;
    const normal = connectedNode(surface.address, 'Normal');
    if (normal?.node.type === 'ShaderNodeNormalMap')
      result.normalStrength = scalar(normal.address, 'Strength');
    for (const [name, key] of [
      ['IOR', 'ior'],
      ['Transmission Weight', 'transmission'],
      ['Transmission', 'transmission'],
      ['Roughness', 'roughness'],
      ['Metallic', 'metalness'],
    ] as const) {
      if (
        surface.node.inputs.has(name) &&
        !connectedNode(surface.address, name)
      )
        result[key] = scalar(surface.address, name);
    }
  }
  if (!output.inputs.size)
    throw new Error(
      'The author material contains no transferable default settings.'
    );
  return result;
}
