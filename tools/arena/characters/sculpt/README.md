# Sculpting the Arena animals

These scripts build the models in `tools/arena/characters/*.blend`. For a small change, such as nudging a pose or recolouring a jacket, edit the `.blend` and recapture it as described in the [character capture contract](../../../../.agents/skills/capturing-arena-cels/reference/characters.md). Use the scripts to reshape an animal, change how a gun is held in every frame, or make a new animal.

An export overwrites that animal's `.blend`, its four sheets in `priv/static/images/arena/` and, except for the duck and flamingo, `assets/js/arena/moves/<animal>.ts`. Commit any edits made by hand in the `.blend` first, because a rebuild does not include them. Colours live in `assets/js/arena/celPaint.ts` and are edited there.

## Build an animal

Install `uv` and ImageMagick, then run `./setup.sh` once for Blender 5.3.1 and the Python tools. Run each animal's commands from its own folder. A full build and export takes 5 to 10 minutes. Working files go in `/tmp`, where several animals share names, so build one at a time.

| Animal | Build | Export |
| --- | --- | --- |
| axolotl | included in export | `./all.sh all` |
| bear | `bash run.sh all` | `cp /tmp/bear3d/model.blend ../../bear.blend`, `bash sheet.sh`, `bash measure.sh` |
| bunny | included in export | `./capture.sh all` |
| cat | `~/pv/bin/python sculpt.py` | `./export.sh` |
| dog | `./view.sh all 1,68,113 3` | `./export.sh` |
| duck | included in export | `./ship.sh all` |
| flamingo | `bash run.sh all` | `cp /tmp/new3d/model.blend ../../flamingo.blend`, `bash sheet.sh` |
| frog | `bash run.sh all` | `bash ship.sh` |
| penguin | included in export | `./ship.sh all`, `python3 wire.py` |
| pig | `./rebuild.sh all 1,37,77 3` | `./ship.sh` |

For the duck and flamingo, copy the grips printed by `grips.py` into the moves file by hand.

Where a build takes `all`, pass part names such as `"Head,Bill"` to rebuild only those parts, or `none` to re-pose without sculpting. When a step fails, `run.sh` exits with an error and the export scripts stop. Its log is `/tmp/go.log`, `/tmp/bear.log` for the bear or `/tmp/pgo.log` for the penguin.

## What the files do

- `sdf.py` holds the shape tools. `base.py` holds the joint landmarks and the helpers for folds and stitching.
- `head.py`, `jacket.py`, `legs.py`, `hands.py`, `wounds.py` and the animal's own files, such as `gills.py` or `mane.py`, make the parts. `parts.py` lists them and `sculpt.py` meshes them.
- `assemble.py` builds the Blender file. It takes its materials from `flamingo.blend`, so keep all 17 slots there. Slots 16 and 17 are blood.
- `rig.py` is the skeleton, with IK hands and feet and a `gun` bone. `moves.py` holds the poses, `melee.py` the unarmed ones and `bat.py` the bat. `blast.py` breaks the body up for the blast death.
- `margins.py`, `reachcheck.py` and `grips.py` print the room left in each tile, how far each hand misses its target and where the gun sits. Run them with `blender -b <model> -P <file>`.
- `frames.sh 1,68,113 3` draws those frames from overhead with the game's gun laid on, beside two 3D views, in three columns.

## Make a new animal

Copy the folder of the animal with the closest build, then change its name and `/tmp` folder throughout. Give it its own acting: a bear should run, fall and dash like a bear. Add its palette to `celPaint.ts` and its line to `choreography.ts`.

- Players see the animal from directly overhead, so check that view from the first blockout. The head has to win over the shoulders.
- Hold the pistol in a Weaver stance, gun arm straight and support elbow bent. Seat the shotgun stock in the shoulder with the support hand on the barrels.
- Pose the recoil: hands and muzzle jump, the shoulder and back follow, then he pushes past the aim.

## Traps

- The shoulder, elbow, wrist and head landmarks sit in both `base.py` and `rig.py`. Change both.
- Every mesh needs the `Ink` and `Smooth` properties that `rig.py` sets.
- "Clipped ink on frame N" means a part reached the tile edge. Leave about 0.6 units.
- An arm reaches about 23 units. When a hand misses its target, move the body forward or bring the gun closer.
- `hide_render` is keyed per frame, so clear those curves in memory before rendering the whole body.
- A failed export leaves the old sheets in place, so check their timestamps.
