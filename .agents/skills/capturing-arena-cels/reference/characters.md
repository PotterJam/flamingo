# Arena character capture contract

For a fresh interpretation, use only the matching `priv/static/images/arena/winners/<animal>.webp`, primary reference crops, technique notes and geometry-free `tools/arena/characters/capture.py`. Keep existing models, sprite sheets, gameplay comparisons and drawing code out of the design pass. If separate artists are requested, give each an isolated workspace with those inputs. Collect the self-contained model, palette, numbered studies, motion preview and decisions before comparing with the game. For a revision, edit the selected `.blend` directly.

## Fit the player and animate the weight

Look down −Z, +X right, facing −Y (screen down), centred at the origin. Use a clear or black background. The living upper body is about 36 units wide inside a 48-unit orthographic square. Bring the hands together 16–19 units forward. Keep a sliver of eye under the brow for recognition. If the face looks up at the viewer, shorten the visible face rather than tilting the camera.

Arena supplies living legs, trailing tails and scarf, held equipment, turning and recoil. Animate shoulder counter-rotation, changes of grip silhouette, loose clothing and ears in the model. Check that these meet the engine-drawn parts even at the extremes of a stride.

Blender starts at frame 1. `drawCharacter` in `assets/js/arena/characters.ts` indexes the sheet from zero.

- Frames 1–12: rest, eight running cels at 12 Hz starting with the screen-right foot forward, left plant, right plant, brake. Rest also serves reduced motion.
- Frames 13–24 and 25–36: repeat at hurt and critical. Change posture and break the clothing silhouette. Make the first injury visible under the hat and during the downbeat.
- Frames 37–38: widen the camera to 96 units. Include the whole body without equipment, with all ink inside radius 46 for rotation. For shot, collapse into one connected silhouette with blood following the folds on the model. For blast, separate many irregular fragments and retain a few recognisable pieces, including the head. A sprawled intact body reads as a pose. Arena supplies the floor pools and moves the settled cel during knockback.

Animate an Empty named `Santa` on all 38 frames. Place its world XY at the middle of the lower brim edge, rotate around Z with the head and scale uniformly from a 16-unit brim. Allow about 12 units towards local +Y for the crown. The exporter instances the `Santa hat` collection from `santa.blend` for the Grotto. Leave the base model bare. Fit the brim around eyes, goggles and ears, including on the detached head.

## Match the exporter to the palette

Give each material a `pass_index` and an integer custom property `Ink layer`. Equal ink layers suppress internal seams. Layers 5 and above separate the head from the clothing. Keep the same layer for every use of a given material ID.

- IDs 1–15 correspond in order to the 15 `[shadow, base, highlight]` triples in `assets/js/arena/celPaint.ts`. Supply `ink`, the `head` material IDs that cast onto clothing, shadow `reach` in world units, and `cut` and `glint` thresholds. Start near 1.5, 0.28 and 0.95 respectively. For a blind handoff, use those field names in `palette.json` with six-digit hex strings for colours.
- Reserve 16 and 17 for soaked and fresh blood on the death cels, ink layer 6. The shared hat supplies 18–21. The packing stride is 18 bare and 22 dressed, including ID 0. `blender.ts` owns the shared colours.

## Recapture both variants

Run from the repository root with Blender 4.3.2 and NumPy and Pillow available to Blender’s Python. Replace `cat` with the animal name. The exporter rewrites material nodes in memory, so run it in a separate Blender process after saving the editable source.

```sh
t=tools/arena/characters
blender -b "$t/cat.blend" --python-exit-code 1 -P "$t/capture.py"
blender -b "$t/cat.blend" --python-exit-code 1 -P "$t/capture.py" -- grotto
```

Check `priv/static/images/arena/cat.webp` and `priv/static/images/arena/grotto/cat.webp`. Each holds 38 distinct 288×288 tiles, six across, with four empty slots at the end. A shared hat edit requires recapturing every dressed sheet.

In the running app open `/dev/arena?animal=cat&bots=0&map=twilight_tower#compare` and repeat with `map=santas_grotto`. Left is the original drawing, right the capture. Check acceleration, both turns, braking, settling and a rear view. Use a firing bot (`bots=1&fire=on`) for injuries. Inspect both deaths after the impact effect, including the cached body in normal play. Verify the next round restores the healthy pose. Use `verifying-gameplay-end-to-end` for multiplayer changes.
