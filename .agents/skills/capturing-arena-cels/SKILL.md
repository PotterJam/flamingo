---
name: capturing-arena-cels
description: "Builds and reviews Flamingo Arena character models, poses and animation using Blender captures and live cel shading. Use for new animals, injuries, Grotto outfits, sprite lighting, or giving dynamic equipment, weapons and pickups the same 3D-to-2D art treatment. Skip portraits, HUD, scenery and gameplay mechanics."
---

# Capturing Arena cels

Model the moving subject in Blender. Capture surface directions, material IDs and ink. **Let the room choose the shadow and highlight on every pose.** A painted beauty render looks right under one lamp and wrong as soon as the player turns.

Use [designing-arena-art](../designing-arena-art/SKILL.md) for the visual language. Before modelling, read [the character capture contract](reference/characters.md) for animals or [equipment views](reference/equipment.md) for held items, pickups and their HUD icons. For other dynamic sprites, start from their draw calls.

## Start from the art, then test the silhouette

Open the [primary reference crops](https://ampcode.com/artifacts/arena-character-references-6623cb1d-235b-4b76-810f-40cc6d0092f1) alongside the subject’s source art. Use [Orbitals gameplay](https://kepler-interactive.com/games/orbitals) for the gaps between moving forms and [Shapefarm’s breakdown](https://www.unrealengine.com/tech-blog/stepping-inside-a-retro-anime-inspired-game-a-look-into-the-rendering-of-orbitals) for the split between ink, light and film. Compare [Castle in the Sky frames 29 and 35](https://www.ghibli.jp/works/laputa/#frame) for unequal tips and one shadow crossing several folds, [Evangelion](https://ao-eva.exhibit.jp/highlight/) for broken glints and [Bebop](https://www.cowboy-bebop.net/story/img/02.png) for jacket shadows.

For a new design, keep at least three numbered cuts. Look at each at its smallest in-game size before making the next. Change the silhouette first, then the planes that catch light, then the movement. Keep a short decision log with the reference, what failed at play size, what changed and what still reads poorly.

Use a fixed orthographic camera and shape the mesh for that view. A ring of rounded forms still looks inflated with a two-tone shader. Cut a gap through the outline, offset paired shapes, taper the ends and direct groups of normals across broad planes. Reverse the light. If every small face lights up separately, fix the normals before adding more ink. Animate the part that carries weight first, then let loose tips lag and settle.

## Transfer the technique, not the character rig

Read `tools/arena/surface.py` beside `assets/js/arena/cel.ts`. Reuse `encode_surface` and `pack` to write a **data image**, then `decodeSurface`, `localLight` and `inkPalette` to shade it. Keep the subject’s ink rules and lighting decisions in its own exporter and renderer.

- Render raw emission with no display transform, dither or denoising. Sample the centre surface of each 3×3 block and combine its nine ink samples. Averaging material IDs invents colours along edges. Preserve the bytes in lossless WebP. Never resize or colour-correct the packed sheet.
- Red and green encode normal X and inverted Y. Blue packs the material plus ink coverage times the material count, including clear. Blue zero is transparent. Reconstruct positive Z and rotate the light into sprite space before choosing a hard shadow, base or glint from the palette. Preview the decoded result, not the packed RGB.
- Keep world placement, existing motion, contact shadow, spill and film in Arena. Capture only changes of shape or overlap. For instance, `assets/js/arena/pickups.ts` already lifts and tilts the 28×18 medkit above a separate glow. One relightable cel can follow that transform. A HUD illustration has a different scale and no room light.
- Establish the actual pivot, world footprint, draw order, visible states and largest display scale before choosing a tile size. Reuse the material and lighting approach without importing animal pose counts, injury slots or head shadows. Load only the needed sheets and keep the existing drawing available while they decode.

## Prove it moves under the room light

Compare the original and candidate on the same game frame, at the same scale, position, angle and light. Capture a still and a short turn or movement through light and dark areas. Check the ordinary game too: an enlarged comparison inset bypasses caches and can hide a low-resolution draw.

Reverse the light with the sprite fixed. Shading should swap sides without changing alpha. Turn both by 180° and rotate the result back: the shading should match. Inspect thin tips, seams, anchors and shadow offsets at native resolution. Trace every intermediate canvas, including cached states, if one pose goes soft. More backing pixels must not enlarge the world footprint.

Keep the editable `.blend`, the capture recipe, the palette and the generated sheets together in the change. Preserve comparisons separately from game assets. The [roster decision log](https://ampcode.com/artifacts/flamingo-decision-log-b59c17ce-b594-4551-b0e4-6e28efcc8deb) shows the accepted cuts and rejected alternatives. Open it after selection for a blind study.
