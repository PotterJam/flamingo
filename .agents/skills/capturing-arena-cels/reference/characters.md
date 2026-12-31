# Arena character capture contract

For a fresh interpretation, use only the matching `priv/static/images/arena/winners/<animal>.webp`, primary reference crops, technique notes and geometry-free `tools/arena/characters/relief.py`. Keep existing models, sprite sheets, gameplay comparisons and drawing code out of the design pass. If separate artists are requested, give each an isolated workspace with those inputs. Collect the self-contained model, palette, numbered studies, motion preview and decisions before comparing with the game. For a small revision, edit the selected `.blend` directly. To reshape an animal or start a new one, use the [sculpting scripts](../../../../tools/arena/characters/sculpt/README.md).

## Fit the player and animate the weight

Look down −Z, +X right, facing −Y (screen down), centred at the origin. Use a clear or black background. The living upper body is about 36 units wide inside a 48-unit orthographic square. Bring the hands together 16–19 units forward. Keep a sliver of eye under the brow for recognition. If the face looks up at the viewer, shorten the visible face rather than tilting the camera.

Arena supplies living legs, trailing tails and scarf, held equipment, turning and recoil. Animate shoulder counter-rotation, changes of grip silhouette, loose clothing and ears in the model. Check that these meet the engine-drawn parts even at the extremes of a stride.

Blender starts at frame 1. `drawCharacter` in `assets/js/arena/characters.ts` indexes the sheet from zero.

- Frames 1–12: rest, eight running cels at 12 Hz starting with the screen-right foot forward, left plant, right plant, brake.
- Frames 13–24 and 25–36: repeat at hurt and critical. Change posture and break the clothing silhouette. Make the first injury visible during the downbeat.
- Frames 37–38: widen the camera to 96 units. Include the whole body without equipment, with all ink inside radius 46 for rotation. For shot, collapse into one connected silhouette with blood following the folds on the model. For blast, separate many irregular fragments and retain a few recognisable pieces, including the head. A sprawled intact body reads as a pose. Arena supplies the floor pools and moves the settled cel during knockback.

Each character carries 172 frames from a full-height model with one skeleton, so they can be viewed from any side. Frames 1–38 follow the list above. The rest keep one order for every animal:

- Frames 39–50, 64 units: legs alone, in the order rest, eight strides, left plant, right plant, brake. Arena turns them to follow travel while the torso follows aim, so leave them out of frames 1–36.
- Frames 51–61, 96 units: the knockdown, from struck to ready. Model anything the game draws as a moving trail, such as the scarf tail, here and in the dash.
- Frames 62–67, 96 units: the dash, from crouch through the flat dive to recovery.
- Frames 68–76, 48 units: pistol recoil, three frames each for healthy, hurt and critical. The hands and muzzle jump first, the shoulder and back follow, then he pushes past the aim.
- Frames 77–112, 56 units: frames 1–36 again with the shotgun, stock in the shoulder and support hand on the barrels.
- Frames 113–121, 56 units: shotgun recoil, in the same order as the pistol’s.
- Frames 122–132, 96 units: the jab, cross and spinning kick.
- Frames 133–142, 96 units: the reaction to each hit, then the melee death.
- Frames 143–154, 56 units: the unarmed guard, in the order of frames 1–12.
- Frames 155–160, 96 units: the swing, from load through contact to the wrap over the left shoulder.
- Frames 161–172, 56 units: the bat held ready, in the order of frames 1–12.
- Frames 173–175 are for viewing only and stay out of the sheet: relaxed, portrait and the rest pose.

Frames 122–154 are posed in each animal’s `sculpt/<animal>/melee.py` and the bat in `sculpt/<animal>/bat.py`. In the running app, `/dev/arena?practice=fists&animal=cat` puts two of the same animal against each other. `/dev/arena?practice=bat&animal=flamingo&bots=3` starts you with a bat among bots that move but never attack, and R gives you a new one.

Pose the bat with `swing_from`, which seats both hands on the handle from where it is held and where it points. The sheet leaves the bat out: Arena draws it from the `gun` bone, using the `bat` grips in `moves/<animal>.ts`. The handle goes under the gloves and the barrel over everything.

Recoil is posed on the skeleton. Never fake it by scaling the drawing.

Each animal has its own `assets/js/arena/moves/<animal>.ts`, listed in `choreography.ts`. It holds the frame starts, timings and grips. The `gun` bone marks where each pose holds the gun. After moving it, update the matching `hold` or `grips`, which place the drawn gun.

## Match the exporter to the palette

Give each material the `pass_index` of its palette slot below. Set ink per part with the `Ink` property described under recapturing.

- IDs 1–15 correspond in order to the 15 `[shadow, base, highlight]` triples in `assets/js/arena/celPaint.ts`. Supply `ink` for the outline and `seam` for inner lines. For a blind handoff, use those field names in `palette.json` with six-digit hex strings for colours.
- Reserve 16 and 17 for soaked and fresh blood on the death cels. The packing stride is 18, including ID 0. `blender.ts` owns the shared colours.

## Recapture the sheets

Run from the repository root with Blender 5.3.1 and NumPy, Pillow and SciPy available to Blender’s Python. Replace `cat` with the animal name. The exporter rewrites material nodes in memory, so run it in a separate Blender process after saving the editable source.

```sh
t=tools/arena/characters
blender -b "$t/cat.blend" --python-exit-code 1 -P "$t/relief.py"
```

It writes `cat.webp` and `cat-height.webp` in `priv/static/images/arena/`, each holding 288×288 tiles, six across, one per frame. Keep the pair under 3 MB, because players download every animal in their match. Frames from 122 go to `cat-melee.webp` and `cat-melee-height.webp`, which every player loads at the start. The height sheet stores how high each pixel stands, three steps to a unit, so `assets/js/arena/relief.ts` can cast the head’s shadow onto the shoulders and arms. Keep height out of the first sheet’s alpha channel, because image decoding corrupts the colour data there. Each part’s `Ink` property sets its lines (0 none, 1 outline only, 2 seams), and `Smooth` sets how far its normals are averaged.

`relief.ts` shades by palette slot, the same for every animal, so choose slots by surface: 2 lacquered red, 3 silk, 6 hair, fur or feathers, 7 beak or other glossy skin, 10 metal, 11 gold, 14 twill. Slots 1–6 and 14 catch the back light. The others shade plainly.

In the running app open `/dev/arena?animal=cat&bots=0&map=twilight_tower#compare`. Left is the original drawing, right the capture. Check acceleration, both turns, braking, settling and a rear view. Use a firing bot (`bots=1&fire=on`) for injuries. Inspect both deaths after the impact effect, including the cached body in normal play. Verify the next round restores the healthy pose. Use `verifying-gameplay-end-to-end` for multiplayer changes.
