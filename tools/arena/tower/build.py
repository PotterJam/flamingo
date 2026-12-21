import sys
from pathlib import Path

import bpy

folder = Path(__file__).resolve().parent
sys.path.insert(0, str(folder))
from bistro import bistro
from export import export
from palm import palm
from seats import chair, terrace

bpy.ops.wm.read_factory_settings(use_empty=True)
for build in (terrace, chair, palm, bistro):
    collection = bpy.data.collections.new(build.__name__)
    bpy.context.scene.collection.children.link(collection)
    for part in build():
        part.link(collection)
    bpy.context.view_layer.update()
    export(collection)
    collection.hide_viewport = build != terrace

bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(folder / 'lounge.blend'), compress=True)
