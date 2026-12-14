---
name: designing-arena-art
description: "Guides Flamingo Arena’s 80s anime visual style. Use when designing or reviewing characters, portraits, equipment sprites, pickups, HUD, menus, results, impact frames, particles or film treatment, or when art feels out of place. For room layout, scenery and lighting use designing-arena-levels. Skip other Flamingo games and mechanics-only work."
---

# Designing Arena art

Paint the room. Ink what moves. Sam singled out [“the contrast of the hand painted scenery and cell shaded animated characters”](https://ampcode.com/threads/T-002e50d8-d658-4310-a0fb-74cd25cc85e3). Pause a fight at normal zoom. The eye should find the player, their facing and the action before it finds the brushwork in the carpet.

For playable character models, animations and other dynamic sprites that need room lighting, load [capturing-arena-cels](../capturing-arena-cels/SKILL.md). It covers the Blender workflow, including what transfers to equipment and pickups. Keep portraits, HUD illustrations and painted scenery separate.

## Give each reference a job

For a fresh character study, start with the winner portrait and keep the existing model out of sight until comparison. For revisions, start with the same subject in the running game. Open a relevant gameplay still, production cel or model sheet at full size. Pick a specific decision to borrow, such as how few marks describe a jacket against a detailed machine. Draw an original Arena version. Sam’s [correction on the grenade](https://ampcode.com/threads/T-01a26ea0-b720-71f9-985d-12831ee92520): “don't overindex on the exact palette, its the overal aesthetic.”

- **Orbitals for the layers.** Compare the moving figures with the painted surfaces in [Kepler’s gameplay gallery](https://kepler-interactive.com/games/orbitals). Read [Shapefarm’s rendering breakdown](https://www.unrealengine.com/tech-blog/stepping-inside-a-retro-anime-inspired-game-a-look-into-the-rendering-of-orbitals) for the cel, environment and film passes. The [Arena art direction gallery](https://ampcode.com/artifacts/arena-art-direction-c1ecc603-d617-442d-8168-8d5ce816c6ac) collects the views closest to our camera.
- **[Mobile Suit Gundam](https://gundam-official.com/series/mobile-suit-gundam) for industrial shapes.** Look at where broad panels meet, which seams are inked and how little space a caution marking needs.
- **[Evangelion](https://www.evangelion.jp/) for graphic cuts.** Compare the quiet frame before a cut with the sudden diagonal, change in value or emphatic lettering. Save that interruption for a moment worth stopping on.
- **Cowboy Bebop for things people use.** Compare the [mechanical drawings](https://www.cowboy-bebop.net/mechanic/) with [episode stills](https://www.cowboy-bebop.net/story/). Which signs of wear or use survive at a distance?

Use [Arena game design](https://ampcode.com/artifacts/arena-game-design-8c10390b-5615-4c7c-b67d-7862e116c800) for what players need to understand. Hotline Miami informs the pace. The anime references inform the picture. Early studies include proposals that changed: use Sam’s latest direction and the live game for decisions like animal players and greyscale fog.

## Draw like a cel

Block in a silhouette that reads without colour. Weight the outside ink more than the interior folds and seams. On a transparent sprite, take the dark ink straight to transparency. No white or cream sticker rim. Put a broken sliver of highlight **inside** the form. Check it over both a bright floor and dark carpet.

Choose the base, shadow and highlight separately. Cut a hard shadow shape around the volume, often shifting towards violet or blue. Spend detail on the material: a bevel can catch a narrow glint while fabric needs a broad fold. Keep equipment quieter than the action. The grenade’s gunmetal panels and small ochre band did more for it than recolouring the whole thing to match the pistol.

## Keep the animal recognisable

Use `priv/static/images/arena/winners/<animal>.webp` for identity. Match the head shape, outfit, proportions and signature accessory in motion. Sam rejected a well-painted flamingo because it didn’t look like *our* flamingo.

From directly above, make ears, beak, shoulders and stance explain facing. Simplify small marks and keep the larger shapes. Avoid oversized chibi heads and eyes on the crown. Check the pose facing away too. Feet should only show where the stance puts them beyond the body.

Turn, accelerate, stop. A scarf should “drape and sway and trail” in response, then settle. Avoid a perpetual idle bob. Walk through light from two directions: the hard shadow and highlights should turn around a solid form while the animal stays recognisable. Paint injury into the character across healthy, hurt and near-death poses. A decal floating over the art gives the game away.

## Keep the HUD quieter than the cut-in

Use `assets/css/arena.css` and `assets/js/arena/hud.ts` for the live colours, scale and alignment. During play, put the information directly over the scene. The illustrated pistol, top-aligned count and little bullets explain the magazine without a panel or reload instruction.

For menus and results, start with flat navy, ivory type and thin amber accents. Give character colour a small, deliberate role. Sam’s [HUD review](https://ampcode.com/threads/T-01a26aff-7321-7668-90b7-af9af89c47b8) went from liking dots to “too far into comic book rather than anime.” Skip halftones, gradients, coloured type shadows and floods of yellow. A winner’s name lands hard without a bounce. Let the crosses arrive separately so each reads.

## Time the interruption

Step through `effects.ts` and `ink.ts` in `assets/js/arena/`, then watch at full speed. Sam wanted the [three-cel impact](https://ampcode.com/threads/T-01a269a5-36a2-717f-b5e5-26f734ed1e23) “directly on the kill frame”. Reserve the full-frame contrast change for the decisive hit. Use character colour for the finisher, monochrome and a brief hold for the victim. Check the recovery too: let colour return gradually. Preserve the reduced-motion version.

For damage, follow [Arena destruction art](https://ampcode.com/artifacts/arena-destruction-art-b994b1c8-a532-42a1-bdc4-9fa69795afde). Sam rejected [generic cracks and plain triangles](https://ampcode.com/threads/T-ca421667-7086-423b-ab04-f6fdc8d9bf9a). Once the action stops, can someone tell what broke from the painted pieces alone?

Check `film.ts` on the whole scene. Look for slight optical softness, grain and warmth bleeding around bright light. Keep camera motion smooth and the HUD crisp. Fix a weak silhouette in the drawing before turning up bloom or reducing resolution.

For scenery, load [designing-arena-levels](../designing-arena-levels/SKILL.md). The period describes the paint. The [office](https://ampcode.com/threads/T-01a26b88-f78b-77b2-8b01-b95c90bc637e) is contemporary; its white walls were a poor fit for the [grotto](https://ampcode.com/threads/T-01a26b7b-7ac6-705f-b4e8-338b4f1b0529).

## Keep the previous version in view

When exploring, vary the silhouette, pose or composition first. Keep earlier candidates under distinct names and show them beside the new ones, at the same zoom and against the same background. Sam lost a comparison when a preview was overwritten. Label the alternatives so he can point back to one.

Judge the smallest use first. For example, check the grenade at 18×22 in flight, upright and rotated, before judging it at 45×54 beside the pistol. Use the actual HUD transform and shadow. Inspect an enlargement for stray edges, then return to game size. Show the chosen version in the running game and say where it reads least clearly.
