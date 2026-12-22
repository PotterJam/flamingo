import sys
from pathlib import Path

import bpy

folder = Path(__file__).resolve().parent
sys.path.insert(0, str(folder))
from bistro import bistro
from desks import desk, hotdesk, hub, studio, workstation
from export import export
from palm import palm
from seats import chair, terrace
from sofa import sofa

scenes = {
    'lounge': (terrace, chair, palm, bistro),
    'office': (desk, workstation, studio, hotdesk, hub, sofa),
}
for name, builds in scenes.items():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for build in builds:
        collection = bpy.data.collections.new(build.__name__)
        bpy.context.scene.collection.children.link(collection)
        for part in build():
            part.link(collection)
        bpy.context.view_layer.update()
        export(collection)
        collection.hide_viewport = build != builds[0]

    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(folder / f'{name}.blend'), compress=True)
