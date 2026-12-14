import sys
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy
import numpy as np
from PIL import Image, ImageFilter


sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from surface import encode_surface, pack, raw_render


def ink(frame):
    pixels = np.array(frame.convert('RGB'))
    surface = pixels[:, :, 2]
    layers = ink_layers[surface]
    inside = surface > 0
    silhouette = Image.fromarray(inside).convert('L')
    scale = 48 / scene.camera.data.ortho_scale
    rim = np.array(silhouette.filter(ImageFilter.GaussianBlur(8 * scale))) > 22
    neighbours = np.asarray(Image.fromarray(layers).filter(ImageFilter.MaxFilter(2 * round(5 * scale) + 1)))
    head = Image.fromarray(layers >= 5).convert('L')
    separation = (layers < 5) & (np.asarray(head.filter(ImageFilter.GaussianBlur(7 * scale))) > 25)
    nx, ny = pixels[:, :, :2].astype(np.float32).transpose(2, 0, 1) / 127.5 - 1
    weight = np.clip(0.87 + ny * 0.38 - nx * 0.19, 0.4, 1)
    lines = np.where(inside, np.maximum((layers < neighbours) * weight, separation), rim)

    return pack(pixels, lines, len(ink_layers), scene.frame_current)


scene = bpy.context.scene
raw_render(scene)
size = 288
scene.render.resolution_x = scene.render.resolution_y = size * 3

output = Path('priv/static/images/arena')
grotto = sys.argv[-1] == 'grotto'
if grotto:
    output /= 'grotto'
    with bpy.data.libraries.load(str(Path(__file__).with_name('santa.blend'))) as (_, library):
        library.collections = ['Santa hat']

    hat = bpy.data.objects.new('Grotto', None)
    hat.instance_type = 'COLLECTION'
    hat.instance_collection = library.collections[0]
    scene.collection.objects.link(hat)
    crown = scene.objects['Santa']
    for frame in range(1, scene.frame_end + 1):
        scene.frame_set(frame)
        hat.matrix_world = crown.matrix_world
        hat.location.z = scene.camera.matrix_world.translation.z - 10
        for prop in ('location', 'rotation_euler', 'scale'):
            hat.keyframe_insert(prop, frame=frame)

ink_layers = np.zeros(22 if grotto else 18, dtype=np.uint8)
for material in bpy.data.materials:
    ink_layers[material.pass_index] = material['Ink layer']
    encode_surface(material)

poses = 6
atlas = Image.new('RGB', (poses * size, (scene.frame_end + poses - 1) // poses * size))
with TemporaryDirectory() as folder:
    scene.render.filepath = str(Path(folder) / 'cel.png')
    for i in range(scene.frame_end):
        scene.frame_set(i + 1)
        bpy.ops.render.render(write_still=True)
        with Image.open(scene.render.filepath) as frame:
            atlas.paste(ink(frame), (i % poses * size, i // poses * size))

animal = Path(bpy.data.filepath).stem
output.mkdir(parents=True, exist_ok=True)
with TemporaryDirectory(dir=output) as folder:
    sheet = Path(folder) / 'atlas.tmp'
    atlas.save(sheet, format='WEBP', lossless=True, method=6)
    sheet.replace(output / f'{animal}.webp')
