import sys
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy
import numpy as np
from PIL import Image, ImageFilter

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from surface import encode_surface, pack, raw_render


def ink(image, weight):
    pixels = np.array(image.convert('RGB'))
    ids = image.getchannel('B')
    inside = pixels[:, :, 2] > 0
    mask = Image.fromarray(inside).convert('L')
    rim = np.asarray(mask.filter(ImageFilter.GaussianBlur(weight))) > 30
    adjacent = np.asarray(ids.filter(ImageFilter.MaxFilter(7)))
    seam = (adjacent > pixels[:, :, 2]) & (adjacent != 4)
    return pack(pixels, np.where(inside, seam, rim), 11, scene.frame_current)


scene = bpy.context.scene
raw_render(scene)
for material in bpy.data.materials:
    encode_surface(material)

views = [
    ('pistol', 304, 168, 9),
    ('held', 56, 132, 6),
    ('grenade', 180, 216, 10),
    ('shotgun', 304, 168, 9),
    ('shotgun-held', 84, 192, 6),
    ('bat', 304, 168, 9),
    ('bat-held', 48, 204, 6),
]
output = Path('priv/static/images/arena/equipment')
output.mkdir(parents=True, exist_ok=True)
with TemporaryDirectory() as folder:
    scene.render.filepath = str(Path(folder) / 'cel.png')
    for i, (name, width, height, weight) in enumerate(views, 1):
        scene.frame_set(i)
        scene.render.resolution_x = width * 3
        scene.render.resolution_y = height * 3
        bpy.ops.render.render(write_still=True)
        with Image.open(scene.render.filepath) as image:
            ink(image, weight).save(output / f'{name}.webp', lossless=True, method=6)
