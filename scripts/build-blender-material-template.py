# 用 Blender 4.2 的后台模式运行。生成网页打包所用的固定模板。
import bpy
import base64
import gzip
import json
import re
import struct
import sys
from tempfile import TemporaryDirectory
from pathlib import Path

destination = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
destination.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.engine = "CYCLES"
bpy.context.preferences.filepaths.save_version = 0
material = bpy.data.materials.new("Texture Material")
material.use_fake_user = True
material.use_nodes = True
material.displacement_method = "BOTH"
material.asset_mark()
tree = material.node_tree
tree.nodes.clear()
gates = {}
settings = []
vector_settings = []

def node(kind, name, x, y):
    result = tree.nodes.new(kind)
    result.name = name
    result.label = name
    result.location = (x, y)
    return result

def link(source, target, *conditions):
    connection = tree.links.new(source, target, verify_limits=False)
    gates[connection.as_pointer()] = conditions

def setting(owner, index, key):
    settings.append((owner.inputs[index].as_pointer(), key))

def vector_setting(owner, index, keys):
    for component, key in enumerate(keys):
        if key:
            vector_settings.append((owner.inputs[index].as_pointer(), component, key))

shader = node("ShaderNodeBsdfPrincipled", "Surface", 500, 200)
output = node("ShaderNodeOutputMaterial", "Material Output", 850, 200)
link(shader.outputs["BSDF"], output.inputs["Surface"])
shader.inputs["Base Color"].default_value = (1, 1, 1, 1)
coordinates = node("ShaderNodeTexCoord", "Texture coordinates", -1300, 500)
mapping = node("ShaderNodeMapping", "Texture placement", -1100, 500)
mapping.vector_type = "POINT"
link(coordinates.outputs["UV"], mapping.inputs["Vector"])
vector_setting(mapping, "Location", ("mapping.offset.x", "mapping.offset.y", None))
vector_setting(mapping, "Rotation", (None, None, "mapping.rotation"))
vector_setting(mapping, "Scale", ("mapping.scale.x", "mapping.scale.y", None))
images = {}
placeholder_directory = TemporaryDirectory()
placeholder = Path(placeholder_directory.name) / "placeholder.png"
placeholder.write_bytes(base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=="
))
for index, channel in enumerate((
    "color", "roughness", "smoothness", "metalness", "normal", "normalDX", "height", "occlusion",
    "opacity", "emission", "specularLevel", "anisotropyStrength", "anisotropyRotation",
    "scattering", "scatteringScaleMap", "translucency",
)):
    image = bpy.data.images.load(str(placeholder), check_existing=False)
    image.name = channel
    image.colorspace_settings.name = "sRGB" if channel in ("color", "emission") else "Non-Color"
    image.pack()
    image.filepath = "//" + channel + ".png"
    image.packed_files[0].filepath = image.filepath
    texture = node("ShaderNodeTexImage", channel, -850, 260 - index * 280)
    texture.image = image
    link(mapping.outputs["Vector"], texture.inputs["Vector"])
    images[channel] = (texture, image)

def map_output(channel):
    return images[channel][0].outputs["Color"]

for channel, socket in (
    ("opacity", "Alpha"), ("emission", "Emission Color"),
    ("specularLevel", "Specular IOR Level"),
    ("anisotropyStrength", "Anisotropic"),
    ("anisotropyRotation", "Anisotropic Rotation"),
):
    link(map_output(channel), shader.inputs[socket], channel)

shader.inputs["Emission Strength"].default_value = 1
link(map_output("color"), shader.inputs["Base Color"], "color", "!occlusion")
occlusion = node("ShaderNodeMixRGB", "Ambient occlusion", -360, 260)
occlusion.blend_type = "MULTIPLY"
occlusion.inputs[0].default_value = 1
occlusion.inputs[1].default_value = (1, 1, 1, 1)
link(map_output("color"), occlusion.inputs[1], "color", "occlusion")
link(map_output("occlusion"), occlusion.inputs[2], "occlusion")
link(occlusion.outputs[0], shader.inputs["Base Color"], "occlusion")

for index, (channel, socket) in enumerate((("roughness", "Roughness"), ("metalness", "Metallic"))):
    factor = node("ShaderNodeMath", socket + " factor", -360, -40 - index * 180)
    factor.operation = "MULTIPLY"
    setting(factor, 1, channel)
    setting(shader, socket, channel)
    link(map_output(channel), factor.inputs[0], channel)
    link(factor.outputs[0], shader.inputs[socket], channel)
    if channel == "roughness":
        inverse = node("ShaderNodeMath", "Smoothness to roughness", -580, -40)
        inverse.operation = "SUBTRACT"
        inverse.inputs[0].default_value = 1
        link(map_output("smoothness"), inverse.inputs[1], "smoothness", "!roughness")
        link(inverse.outputs[0], factor.inputs[0], "smoothness", "!roughness")
        link(factor.outputs[0], shader.inputs[socket], "smoothness", "!roughness")

normal = node("ShaderNodeNormalMap", "Normal detail", -360, -460)
normal_rotation = node("ShaderNodeVectorRotate", "Normal orientation", -500, -460)
normal_rotation.rotation_type = "AXIS_ANGLE"
normal_rotation.inputs["Center"].default_value = (0.5, 0.5, 0.5)
normal_rotation.inputs["Axis"].default_value = (0, 0, 1)
setting(normal_rotation, "Angle", "mapping.normalRotation")
link(map_output("normal"), normal_rotation.inputs["Vector"], "normal")
link(normal_rotation.outputs["Vector"], normal.inputs["Color"], "normal")
link(normal.outputs["Normal"], shader.inputs["Normal"], "normal")
directx = node("ShaderNodeVectorMath", "DirectX to OpenGL", -580, -680)
directx.operation = "MULTIPLY_ADD"
directx.inputs[1].default_value = (1, -1, 1)
directx.inputs[2].default_value = (0, 1, 0)
link(map_output("normalDX"), directx.inputs[0], "normalDX", "!normal")
link(directx.outputs["Vector"], normal_rotation.inputs["Vector"], "normalDX", "!normal")
link(normal_rotation.outputs["Vector"], normal.inputs["Color"], "normalDX", "!normal")
link(normal.outputs["Normal"], shader.inputs["Normal"], "normalDX", "!normal")
setting(normal, "Strength", "normalStrength")

height = node("ShaderNodeDisplacement", "Height displacement", 480, -520)
link(map_output("height"), height.inputs["Height"], "height")
link(height.outputs[0], output.inputs["Displacement"], "height")
setting(height, "Scale", "displacement.scale")
setting(height, "Midlevel", "displacement.midlevel")
setting(shader, "IOR", "ior")
setting(shader, "Transmission Weight", "transmission")

scattering = node("ShaderNodeMath", "Subsurface factor", -380, -900)
scattering.operation = "MULTIPLY"
setting(scattering, 1, "scatteringStrength")
link(map_output("scattering"), scattering.inputs[0], "scattering")
link(scattering.outputs[0], shader.inputs["Subsurface Weight"], "scattering")
link(map_output("translucency"), shader.inputs["Subsurface Weight"], "translucency", "!scattering", "!scatteringScaleMap")
scattering_scale = node("ShaderNodeMath", "Subsurface scale factor", -380, -1100)
scattering_scale.operation = "MULTIPLY"
setting(scattering_scale, 1, "scatteringStrength")
link(map_output("scatteringScaleMap"), scattering_scale.inputs[0], "scatteringScaleMap")
link(scattering_scale.outputs[0], shader.inputs["Subsurface Scale"], "scatteringScaleMap")
setting(shader, "Subsurface Weight", "scatteringWeight")

# 记录 Blender 保存的固定结构位置。运行时只填入图片数据和数值。
filename = destination / "material-template.blend"
bpy.ops.wm.save_as_mainfile(filepath=str(filename), compress=False)
raw = filename.read_bytes()
assert raw[:9] == b"BLENDER-v"
blocks = {}
position = 12
while position + 24 <= len(raw):
    code, size, address, dna, count = struct.unpack_from("<4sIQII", raw, position)
    blocks[address] = (position, size, dna)
    if code == b"DNA1":
        schema = position + 24
    position += 24 + size

def table(position, tag):
    assert raw[position:position + 4] == tag
    count = struct.unpack_from("<I", raw, position + 4)[0]
    cursor = position + 8
    values = []
    for _ in range(count):
        end = raw.index(b"\0", cursor)
        values.append(raw[cursor:end].decode())
        cursor = end + 1
    return values, schema + ((cursor - schema + 3) & ~3)

names, position = table(schema + 4, b"NAME")
types, position = table(position, b"TYPE")
assert raw[position:position + 4] == b"TLEN"
lengths = struct.unpack_from("<" + "H" * len(types), raw, position + 4)
position = schema + ((position + 4 + len(types) * 2 - schema + 3) & ~3)
assert raw[position:position + 4] == b"STRC"
count = struct.unpack_from("<I", raw, position + 4)[0]
position += 8
fields = {}
for _ in range(count):
    kind, total = struct.unpack_from("<HH", raw, position)
    position += 4
    offset = 0
    fields[types[kind]] = {}
    for _ in range(total):
        field_kind, field_index = struct.unpack_from("<HH", raw, position)
        position += 4
        name = names[field_index]
        fields[types[kind]][name.split("[")[0].lstrip("*")] = offset
        elements = 1
        for dimension in re.findall(r"\[(\d+)\]", name):
            elements *= int(dimension)
        offset += (8 if "*" in name else lengths[field_kind]) * elements
    assert offset == lengths[kind], types[kind]

def field(address, kind, name):
    return blocks[address][0] + 24 + fields[kind][name]

def pointer(position):
    return struct.unpack_from("<Q", raw, position)[0]

image_slots = {}
for channel, (_, image) in images.items():
    address = image.as_pointer()
    entry = pointer(field(address, "Image", "packedfiles"))
    packed = pointer(field(entry, "ImagePackedFile", "packedfile"))
    payload = field(packed, "PackedFile", "data")
    image_slots[channel] = {
        "length": field(packed, "PackedFile", "size"),
        "pointer": payload,
        "block": blocks[pointer(payload)][0],
        "path": field(address, "Image", "name"),
        "packedPath": field(entry, "ImagePackedFile", "filepath"),
    }

connections = []
for connection in tree.links:
    address = connection.as_pointer()
    connections.append({
        "address": str(address),
        "next": field(address, "bNodeLink", "next"),
        "prev": field(address, "bNodeLink", "prev"),
        "socketLink": field(connection.to_socket.as_pointer(), "bNodeSocket", "link"),
        "conditions": gates[address],
    })

# 材质的节点树内嵌在材质文件中，连接列表由节点树保存。
tree_links = field(tree.as_pointer(), "bNodeTree", "links")
description = {
    "materialName": field(material.as_pointer(), "Material", "id") + fields["ID"]["name"] + 2,
    "images": image_slots,
    "settings": [
        {"offset": field(pointer(field(socket, "bNodeSocket", "default_value")),
                         "bNodeSocketValueFloat", "value"), "key": key}
        for socket, key in settings
    ] + [
        {"offset": field(pointer(field(socket, "bNodeSocket", "default_value")),
                         "bNodeSocketValueVector", "value") + component * 4, "key": key}
        for socket, component, key in vector_settings
    ],
    "links": connections,
    "treeLinks": tree_links,
}
(destination / "material-template.json").write_text(json.dumps(description), encoding="utf8")
(destination / "material-template.blend.gz").write_bytes(gzip.compress(raw, mtime=0))
filename.unlink()
