---
name: painting-arena-props
description: "Designs new Flamingo Arena props from scratch, paints scenery sprites and their damage stages, and reviews existing art. Use when adding furniture, foliage, machinery, food or decorations, or fixing blurry, noisy, flat or tipped-over props. Skip room layout, character cels, pickups and mechanics-only changes."
---

# Painting Arena props

Paint the prop into the background. Keep the character the sharpest thing in the room. Even a destructible sofa belongs to the painting until it breaks. Use [designing-arena-art](../designing-arena-art/SKILL.md) for the shared look and [designing-arena-levels](../designing-arena-levels/SKILL.md) for placement and room light.

## Start a new prop in its room

Look at the intended spot beside a player. What was someone doing here? Pick one clue that will tell the player what the object is from directly above. For a record player it might be the arm crossing the vinyl. Sketch two silhouettes that arrange the parts differently. Test them at gameplay size before spending time on paint. If neither reads, change the shape before adding detail.

Set the footprint in world units against a nearby object of known size. Decide what players can walk through, see over and break. Plan where the object will split and which part will identify the wreckage. Check the map rotation now: at 90° the sprite’s right end points down the screen.

For a playable addition, register the sprite and unrotated `size` in `priv/static/images/arena/catalog.json`. Place it in `decals` in `priv/arena/levels/<map>.json` with `sprite`, centre `at` and `angle` in degrees. For a study without a requested map change, use a temporary placement and remove it after review.

- For walkable decoration, omit `hits`. A rug needs no damage sheet or debris.
- For breakable cover, `hits` makes the footprint solid. Set `blocks_view` only when it should hide players. The sprite name doubles as the material unless `material` names another. Reuse a material when its sound and debris fit. For a new one, follow an existing entry in `assets/js/arena/protocol.ts`, `acoustics.ts` and `debris.ts`.

**Repainting instead?** Capture the existing prop first. Resolve the placed sprite, preserve its gameplay and identify what reads poorly. The Grotto sofa uses `hearth-sofa`, not `sofa`. Check the PNG against the catalogue size before inheriting its resolution.

## Borrow the handling of the material

Open the closest approved painting in `priv/static/images/arena/` and its damage sheet. Borrow how it treats the material. Give the new object its own silhouette and the palette of its room. [Sam’s Grotto review](https://ampcode.com/threads/T-01a2764c-3eb7-767a-8578-34295db88e4c) explains which versions he kept.

- `fir.png`: group foliage into a few overlapping washes of saturated colour. Pick out a few ornaments. Individual needles look noisy, a single soft mass looks like a bush. Compare the canopy in [Kiki’s Delivery Service](https://www.ghibli.jp/gallery/majo048.jpg).
- `hearth-sofa.png`: broad strokes turn the cushions. Pool darker paint where fabric meets fabric. Leave the weave out.
- `gifts.png`: a fold and a dab of light describe the bow. Quiet a busy surface by removing repeated patterns while keeping the paper colourful.
- `sleigh.png`: distinguish lacquer from velvet with one band of light along the rim. Follow the hooked runner from the [intact sleigh to the wreckage](https://ampcode.com/threads/T-45268651-8004-4bfc-9ee4-edc6d48026c6). The hook survives the break and still identifies the sleigh.
- `feast.png`: let hard materials keep fine, broken edges. A crescent on a plate, a cast shadow beneath it and a long reflection across the wood distinguish three surfaces. Compare [the food in Spirited Away](https://www.ghibli.jp/gallery/chihiro004.jpg) for where to spend highlights.

For a different material, inspect a relevant anime still and choose one painting decision to borrow. Use a real overhead view for geometry. Check every object within the prop: the table was overhead but the roast looked side-on until both drumsticks and tucked wings were visible. Rotate the whole painting a quarter turn. Redraw anything that tips over.

## Iterate in the room

For a prop study, work on one prop per review thread. Keep each pass under a distinct name. Make three passes before presenting it, inspecting each in the game beside a character:

1. Block in the overhead silhouette, coloured light and shadow. Check the perspective of the contents as well as the container. Check the visible edge against the space the player can walk around. Trace how someone would use the prop with its neighbours in place. Can a parcel travel from the wrapper across two conveyor sections without hitting an end rail? Correct the geometry even if the old sprite had the same fault.
2. Refine the material that reads least clearly. If a surface competes with the player, group the marks into larger shapes. Keep the colour and native resolution. Blurring a busy painting leaves the same clutter.
3. Refine the weakest detail at gameplay size. Check repeated placements for distracting patterns. For breakable props carry the painting through damage and destruction. A tear reveals stuffing, then springs. A broken box reveals the toy. Follow [Arena destruction art](https://ampcode.com/artifacts/arena-destruction-art-b994b1c8-a532-42a1-bdc4-9fa69795afde).

Ask from the first pass, for each state and in every subagent review: **Does this look like our painted anime backgrounds? Does it sit well beside our characters?** A no to either means revise and look again. If the changes stop helping, return to the source still and the strongest earlier pass.

## Check the actual sprite

Save `priv/static/images/arena/<sprite>.png` on transparency at four source pixels per world unit on each axis. Inspect edges over light and dark backgrounds. Paint contact shadows between parts, leaving the shadow on the floor to the game. A decoration or one-hit prop needs only the base painting. For multiple hits stack one equal frame per hit vertically in `<sprite>-stages.png`, starting with an exact copy of the base. Destruction removes the prop.

For damage, align the new painting to the intact canvas and use the same crop for every frame. Composite only the torn or missing area through a lightly feathered mask. Compare the source pixels outside the break: nothing else should move or change colour.

For variants like the three toy lines, keep common intact and damaged bases. Paint the contents on separate layers and clip their shadows to the supporting surface. Carry each revision into the damage and wreckage. Check every variant that uses a shared piece.

**The wreckage is the last painting of the prop.** Compare the intact, damaged and destroyed views side by side. Can you point to where each recognisable fragment came from? Cut pieces from the intact or damaged painting where possible and paint the torn edges. Keep the same materials, colours and level of detail.

Trace large pieces and small chips in `assets/js/arena/debris.ts` to `fragments.png`. Reuse a piece only if it still depicts the same object at game size. Repaint a cell only if this prop is its sole user. Otherwise add a dedicated piece. The atlas has four columns of 96×72 cells, numbered from zero across each row. Extend down by whole rows. When combining parallel studies, check for duplicate indices and move each new cell with its mapping. Compare unrelated cells pixel for pixel with the original atlas.

`size` is the world width of the entire cell, including padding. A piece 120 pixels wide in the 4× painting should span 30 world units. If it fills 72 of the cell’s 96 pixels, set `size` to 40. Split long pieces at a natural break if they blur. Put distinctive parts in `wreckage` once. `chipsByMaterial` repeats, so a bell there becomes a handful of bells.

Compare settled pieces with the intact prop under the same room light. The floor shows through debris and the game adds shadows. Check for dark rims, colour shifts and pieces drifting under neighbours, especially at walls and rotated placements.

## Review at gameplay size

Run `mix assets.arena` and open `/dev/arena?map=santas_grotto&bots=0&fog=off` or substitute `twilight_tower`. Check the placed angle, room lighting and walking clearance. Reload without `fog=off` to check visibility. For breakable props damage through each stage, break them and check the opening, shadow and debris. For a shared sprite check both maps.

For matched captures away from spawn, temporarily put a nearby player marker first in the dev map. Restore the original markers before handoff. If rotating repeated props, compare `Geometry.cells` before and after: rounding at a grid boundary can change bot navigation even when the footprint looks identical.

Show Sam the final painting beside a player and a matched crop of the first playable pass (the original for a repaint) from 3440×1440 gameplay captures. For destructible props include damage and settled wreckage. Link the playable room. Say which change mattered and where the painting still reads least clearly. Ask what to keep. In a skill trial, distinguish a missed instruction from a missing one and suggest the smallest reusable lesson after Sam’s verdict.
