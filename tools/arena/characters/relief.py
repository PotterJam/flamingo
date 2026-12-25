import sys
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy
import numpy as np
from PIL import Image
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from surface import encode_surface, pack, raw_render


SIZE = 288
COLUMNS = 6
MELEE = 121
STRIDE = 18
CREST = 6
FAR = -1000
HEIGHT_STEPS = 3
HEIGHT_ROUNDING = 2
NORMAL_ROUNDING = 8
PLAIN, SOFT, INKED = 0, 1, 2


def prepare(scene):
    raw_render(scene)
    scene.render.resolution_x = scene.render.resolution_y = SIZE * 3

    for material in bpy.data.materials:
        encode_surface(material)

    parts = [part for part in bpy.data.objects if part.type == 'MESH']
    for index, part in enumerate(parts, 1):
        part.pass_index = index

    return np.array([INKED, *(part['Ink'] for part in parts)]), np.array([0, *(part['Smooth'] for part in parts)])


def record_passes(scene, folder):
    layer = scene.view_layers[0]
    layer.use_pass_z = layer.use_pass_object_index = True
    tree = scene.compositing_node_group = bpy.data.node_groups.new('Passes', 'CompositorNodeTree')
    nodes = tree.nodes
    layers = nodes.new('CompositorNodeRLayers')
    output = nodes.new('CompositorNodeOutputFile')
    output.directory = str(folder)
    output.file_name = ''
    output.format.media_type = 'IMAGE'
    output.format.file_format = 'OPEN_EXR'
    output.format.color_depth = '32'
    output.file_output_items.clear()

    for name, layer in (('Image', 'Image'), ('Depth', 'Depth'), ('IndexOB', 'Object Index')):
        output.file_output_items.new('RGBA', name)
        tree.links.new(layers.outputs[layer], output.inputs[name])


def read_pass(folder, name):
    image = bpy.data.images.load(str(folder / f'{name}.exr'))
    image.colorspace_settings.name = 'Non-Color'
    width, height = image.size
    pixels = np.empty(width * height * 4, np.float32)
    image.pixels.foreach_get(pixels)
    bpy.data.images.remove(image)
    return pixels.reshape(height, width, 4)[::-1]


def smooth_normals(normals, parts, radii):
    smoothed = np.zeros_like(normals)

    for index, box in enumerate(ndimage.find_objects(parts), 1):
        if box is None:
            continue

        margin = int(radii[index] * 3) + 1
        box = tuple(slice(max(0, side.start - margin), side.stop + margin) for side in box)
        mask = parts[box] == index
        blurred = np.stack([ndimage.gaussian_filter(normals[box][..., axis] * mask, radii[index]) for axis in range(3)], -1)
        smoothed[box] = np.where(mask[..., None], blurred, smoothed[box])

    return smoothed / np.maximum(np.linalg.norm(smoothed, axis=-1, keepdims=True), 1e-5)


def disc(radius):
    reach = int(radius) + 1
    y, x = np.ogrid[-reach : reach + 1, -reach : reach + 1]
    return x * x + y * y <= radius * radius


def interior_lines(parts, materials, height, styles, line):
    plain = styles[parts] == PLAIN
    soft = styles[parts] == SOFT
    nearest = ndimage.distance_transform_edt(plain, return_distances=False, return_indices=True)
    solid = parts[tuple(nearest)]
    lines = np.zeros(parts.shape, bool)

    for step in range(1, 5):
        brush = disc(max(1, line * step / 4))
        lines |= ndimage.grey_dilation(height, footprint=brush) - height > 0.35 + 0.42 * step**1.5
        if step > 2:
            continue

        seam = ndimage.grey_dilation(solid, footprint=brush) != solid
        blended = ndimage.binary_dilation(soft, brush)
        feathers = (ndimage.grey_dilation(materials * ~plain, footprint=brush) == materials) & (materials == CREST)
        lines |= seam & ~blended & ~feathers & ~plain

    return lines & (parts > 0)


def contour(inside, line):
    distance = ndimage.distance_transform_edt(~inside)
    down, across = np.gradient(ndimage.gaussian_filter(distance, 2))
    weight = 0.75 + 0.45 * np.clip(across * 0.45 + down * 0.8, -1, 1)
    return ~inside & (distance <= line * weight)


def draw(folder, frame, width, styles, smoothing):
    unit = SIZE * 3 / width
    colour = read_pass(folder, 'Image')
    materials = (colour[..., 2] * 255).round().astype(np.uint8)
    parts = read_pass(folder, 'IndexOB')[..., 0].round().astype(int)
    inside = materials > 0
    parts[~inside] = 0
    height = np.where(inside, -read_pass(folder, 'Depth')[..., 0], FAR)

    normals = colour[..., :3] * 2 - 1
    normals[..., 2] = np.sqrt(np.clip(1 - normals[..., 0] ** 2 - normals[..., 1] ** 2, 0, 1))
    normals[~inside] = 0
    normals = smooth_normals(normals, parts, np.maximum(0.6, smoothing * unit))

    line = 0.4 * unit * np.sqrt(width / 48)
    lines = np.where(inside, interior_lines(parts, materials, height, styles, line), contour(inside, line))
    rounded = (normals[..., :2] * 127.5 / NORMAL_ROUNDING).round() * NORMAL_ROUNDING
    pixels = np.dstack([(rounded + 127.5).clip(0, 255).round().astype(np.uint8), materials])
    pixels[~inside] = 0
    cel = pack(pixels, lines, STRIDE, frame)

    centre = height[1::3, 1::3]
    raised = (centre - height[inside].min()) / scene['Model scale'] * HEIGHT_STEPS + 6
    rounded = (raised / HEIGHT_ROUNDING).round() * HEIGHT_ROUNDING
    relief = np.where(centre > FAR, rounded.clip(HEIGHT_ROUNDING, 254), 0).astype(np.uint8)
    return cel, Image.fromarray(relief)


def save(sheet, path):
    with TemporaryDirectory(dir=path.parent) as folder:
        draft = Path(folder) / 'sheet.tmp'
        sheet.save(draft, format='WEBP', lossless=True, method=6)
        draft.replace(path)


scene = bpy.context.scene
styles, smoothing = prepare(scene)
animal = Path(bpy.data.filepath).stem
sheets = [
    (name, first, *(Image.new(mode, (COLUMNS * SIZE, -(-count // COLUMNS) * SIZE)) for mode in ('RGB', 'L')))
    for name, first, count in ((animal, 0, MELEE), (f'{animal}-melee', MELEE, scene.frame_end - MELEE))
]

with TemporaryDirectory() as folder:
    folder = Path(folder)
    record_passes(scene, folder)

    for frame in range(1, scene.frame_end + 1):
        scene.frame_set(frame)
        bpy.ops.render.render()

        _, first, surfaces, heights = sheets[frame > MELEE]
        index = frame - 1 - first
        cell = (index % COLUMNS * SIZE, index // COLUMNS * SIZE)
        surface, height = draw(folder, frame, scene.camera.data.ortho_scale, styles, smoothing)
        surfaces.paste(surface, cell)
        heights.paste(height, cell)

output = Path('priv/static/images/arena')
for name, _, surfaces, heights in sheets:
    save(surfaces, output / f'{name}.webp')
    save(heights.convert('RGB'), output / f'{name}-height.webp')
