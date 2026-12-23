# Arena character capture contract

For a fresh interpretation, use only the matching `priv/static/images/arena/winners/<animal>.webp`, primary reference crops, technique notes and geometry-free `tools/arena/characters/capture.py`. Keep existing models, sprite sheets, gameplay comparisons and drawing code out of the design pass. If separate artists are requested, give each an isolated workspace with those inputs. Collect the self-contained model, palette, numbered studies, motion preview and decisions before comparing with the game. For a revision, edit the selected `.blend` directly.

## Fit the player and animate the weight

Look down −Z, +X right, facing −Y (screen down), centred at the origin. Use a clear or black background. The living upper body is about 36 units wide inside a 48-unit orthographic square. Bring the hands together 16–19 units forward. Keep a sliver of eye under the brow for recognition. If the face looks up at the viewer, shorten the visible face rather than tilting the camera.

Arena supplies living legs, trailing tails and scarf, held equipment, turning and recoil. Animate shoulder counter-rotation, changes of grip silhouette, loose clothing and ears in the model. Check that these meet the engine-drawn parts even at the extremes of a stride.

Blender starts at frame 1. `drawCharacter` in `assets/js/arena/characters.ts` indexes the sheet from zero.

- Frames 1–12: rest, eight running cels at 12 Hz starting with the screen-right foot forward, left plant, right plant, brake.
- Frames 13–24 and 25–36: repeat at hurt and critical. Change posture and break the clothing silhouette. Make the first injury visible under the hat and during the downbeat.
- Frames 37–38: widen the camera to 96 units. Include the whole body without equipment, with all ink inside radius 46 for rotation. For shot, collapse into one connected silhouette with blood following the folds on the model. For blast, separate many irregular fragments and retain a few recognisable pieces, including the head. A sprawled intact body reads as a pose. Arena supplies the floor pools and moves the settled cel during knockback.

Redrawn characters, starting with the flamingo, carry 121 frames from a full-height model with one skeleton, so they can be viewed from any side. Frames 1–38 follow the list above. The rest keep one order for every animal:

- Frames 39–50, 64 units: legs alone, in the order rest, eight strides, left plant, right plant, brake. Arena turns them to follow travel while the torso follows aim, so leave them out of frames 1–36.
- Frames 51–61, 96 units: the knockdown, from struck to ready. Model anything the game draws as a moving trail, such as the scarf tail, here and in the dash.
- Frames 62–67, 96 units: the dash, from crouch through the flat dive to recovery.
- Frames 68–76, 48 units: pistol recoil, three frames each for healthy, hurt and critical. The hands and muzzle jump first, the shoulder and back follow, then he pushes past the aim.
- Frames 77–112, 56 units: frames 1–36 again with the shotgun, stock in the shoulder and support hand on the barrels.
- Frames 113–121, 56 units: shotgun recoil, in the same order as the pistol’s.
- Frames 122–124 are for viewing only and stay out of the sheet: relaxed, portrait and the rest pose.

Recoil is posed on the skeleton. Never fake it by scaling the drawing.

Each redrawn animal has its own `assets/js/arena/moves/<animal>.ts`, listed in `choreography.ts`. It holds the frame starts, timings and grips. The `gun` bone marks where each pose holds the gun. After moving it, update the matching `hold` or `grips`, which place the drawn gun.

Animate an Empty named `Santa` on every frame that shows the head. Place its world XY at the middle of the lower brim edge, rotate around Z with the head and scale uniformly from a 16-unit brim. Allow about 12 units towards local +Y for the crown. The exporter instances the `Santa hat` collection from `santa.blend` for the Grotto. Leave the base model bare. Fit the brim around eyes, goggles and ears, including on the detached head. Redrawn characters have no hat and use one bare sheet on every map, so delete their Grotto sheet.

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

Check `priv/static/images/arena/cat.webp` and `priv/static/images/arena/grotto/cat.webp`. Each holds 288×288 tiles, six across, one per frame. A shared hat edit requires recapturing every dressed sheet.

Redrawn characters use `relief.py` instead, which also needs SciPy in Blender’s Python:

```sh
blender -b "$t/flamingo.blend" --python-exit-code 1 -P "$t/relief.py"
```

It writes `flamingo.webp` and `flamingo-height.webp`. Keep the pair under 3 MB, because players download every animal in their match. The second sheet stores how high each pixel stands, three steps to a unit, so `assets/js/arena/relief.ts` can cast the head’s shadow onto the shoulders and arms. Keep height out of the first sheet’s alpha channel, because image decoding corrupts the colour data there. Each part’s `Ink` property sets its lines (0 none, 1 outline only, 2 seams), and `Smooth` sets how far its normals are averaged. The `celPaint.ts` entry needs `ink` for the outline, `seam` for inner lines, `relief` and `colours`.

`relief.ts` shades by palette slot, the same for every animal, so choose slots by surface: 2 lacquered red, 3 silk, 6 hair, fur or feathers, 7 beak or other glossy skin, 10 metal, 11 gold, 14 twill. Slots 1–6 and 14 catch the back light. The others shade plainly.

In the running app open `/dev/arena?animal=cat&bots=0&map=twilight_tower#compare` and repeat with `map=santas_grotto`. Left is the original drawing, right the capture. Check acceleration, both turns, braking, settling and a rear view. Use a firing bot (`bots=1&fire=on`) for injuries. Inspect both deaths after the impact effect, including the cached body in normal play. Verify the next round restores the healthy pose. Use `verifying-gameplay-end-to-end` for multiplayer changes.
