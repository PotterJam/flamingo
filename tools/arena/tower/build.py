import sys
from pathlib import Path

import bpy

folder = Path(__file__).resolve().parent
sys.path.insert(0, str(folder))
from banquette import banquette
from bistro import bistro
from desks import desk, hotdesk, hub, studio, workstation
from export import export
from fittings import aquarium, bookcase, copier, drafting
from kitchen import coffee_station, espresso
from palm import palm
from plants import agave, plant, rubber
from poufs import beanbag, pouf
from seats import chair, terrace
from sofa import sofa
from tables import chess_table, coffee_table, lunch_table
from washroom import basin, toilet

scenes = {
    'lounge': (terrace, chair, bistro, banquette, beanbag, pouf),
    'plants': (palm, plant, agave, rubber),
    'office': (desk, workstation, studio, hotdesk, hub, sofa, drafting, bookcase, copier, aquarium),
    'kitchen': (espresso, coffee_station, lunch_table, coffee_table, chess_table),
    'washroom': (basin, toilet),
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
