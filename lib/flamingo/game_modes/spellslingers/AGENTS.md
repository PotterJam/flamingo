# Building Spellslingers maps

Make maps in the map editor, `/dev/workshop/maps` (`FlamingoWeb.GameModes.Spellslingers.Workshop.MapsLive` and the `MapEditor` hook in `assets/js/hooks/map_editor.ts`), open to the `Flamingo.DevTools` allowlist. It paints and erases land on the 300 x 160 cell grid (`Rules` `@width`, `@height`) with a brush, rectangles, ellipses and fill, places spawn points and crate spots, sets the sea level, and picks a look. **Play** starts a duel against bots on the draft straight away, and the duel's menu and results lead back to the editor with the draft as it was.

## How a map is stored

A saved map is one file, `priv/spellslingers/maps/<id>.json`, committed with the code (`Spellslingers.Maps`):

- `id`, `name`: the file name (a–z, 0–9, `_`) and the name players pick it by.
- `look`: `backdrop` (`bg_<name>.webp`), `texture` (`tex_<name>.webp`) and `palette` (a key of `PALETTES` in `arena_art.ts`). Art added from the editor is saved as WebP under the map's id.
- `water_level`: the sea's top row, 20 to 159.
- `spawns`, `crates`: cells `[x, y]`. Each settles onto the ground under it (`Units.on_ground`). One with no ground under it above the sea is left out, and the editor shows it faded. Wizards spread over the spawns from left to right; with no spawns, or more wizards than spawns, they place themselves as on hand-built arenas. A map with crate spots drops crates only there.
- `rows`: the land, top row first, `#` for rock and `.` for air, so a change to a map reads as a diff.

Every file in the folder is an arena in the lobby's picker. The editor writes files only where the app runs from a source checkout (`:dev_routes`), so a map ships by committing its file and art. On the deployed site, **Play** still works and **Save** is hidden.

## Players' map ideas

Any signed-in player can use the same editor at `/maps` (the lobby's arena picker links to it). They draw, play against bots, and **Submit idea**; they can't save files or add art. Ideas are rows of `map_ideas` (`Flamingo.GameModes.Spellslingers.MapIdeas`), each player's capped at 10, with the land packed one bit per cell and gzipped, under a kilobyte for most maps.

A developer reviews them in the editor: **Open** lists every idea with its status. Open one, play it, **Save changes** to tweak it, then **Enable** (it becomes an arena for everyone straight away, named "<name> by <maker>", with the id `idea_<uuid>`), **Disable**, or **Reject** (deletes it). A maker's change to their idea sends it back for review. Enabled ideas are held in memory (`Maps.put_ideas/1`), loaded at boot and refreshed on every change, which is safe because the app runs on one machine; with more, each would need telling.

## Hand-built arenas

The five hand-built arenas are still code: `catalog.ex` `@maps` (id and name) and `terrain.ex` `map_shape/2` (the land, as a function of cell centre, partly random). Their look uses their id for the backdrop, texture and palette. Their 200 x 100 shapes sit `@sky` (35) rows down, and land reaching the canvas's bottom carries on down to the sea, so they have deep ground to burrow into; a cave's ceiling carries on up to the top. Map files must have exactly `@height` rows, so changing the height means padding every file in `priv/spellslingers/maps` (with air on top, moving the sea, spawns and crates down to match). To change one by hand, open it in the editor and save it under a new id.

The client draws the backdrop, land, edges and sea in `arena_land.ts` (`createLand`), which the arena and the editor share, so a map looks the same in both.

## Left and right edges

The playable world stops at column 0 and column `width - 1`, marked on screen by a dashed line at each side (`drawEdgeLines` in `arena_land.ts`). Walking, flying and jumping stop at the line as at a wall (`Units.blocked?/4`). A knock is the one thing that carries a wizard past it (`arc_step(:knock, …)` in `physics.ex`). Past the line there is nothing to land on, so the wizard falls until the sea gets them; crossing the line itself does no harm.

The map itself never visibly ends. The camera can pan `EDGE_VIEW` (14) cells past each side, and the client fills everything past the line with the outer `EDGE_FADE` (22) columns of the map, mirrored, so the ground and sea carry on seamlessly beyond the line and off the screen (`buildEdges` in `arena_land.ts`). The editor draws the same continuation, so check it there as you shape the edges. Shape the outer columns with that in mind:

- **Whatever is in the outer 22 columns is what players see past the edge.** Low, wide ground or open sea reads best. A tall cliff, tower or overhang at the edge is mirrored as a twin on the far side of the line.
- **Remember that land past the line is scenery.** A wizard knocked over the line falls past it into the sea, so ground near an edge is where a good knock wins the duel.
- **Cave maps** (top row mostly rock, like `cavern`) also get their ceiling continued upward. A solid rock wall down the edge columns is fine, and is how the cavern stops people walking off its sides.
- **Never let the continued land go translucent over the backdrop.** An earlier edge faded the mirrored land to partial opacity, which showed up as a pink, ghostly copy of the cliff hanging in the sky. A later one sloped the land down into the sea as a headland just past the edge, which still looked like the map stopping. The mirrored land is drawn solid, at full strength, with no slope.

## Checking a new map

Press **Play** in the editor (or start a Spells match on the arena with one AI flamingo, turn length at most 120 s), skip the tour, then pan to each edge (right-drag or sideways trackpad scroll) at the default zoom and zoomed out (scroll). Look at both edges: the land should run on past the dashed line to the screen's edge. Blast land near an edge to check that the continuation updates with the crater. Check the backdrop's parallax at both extremes too: the painting should never run out.

# Adding a spell

A spell is described once, in `catalog.ex` `@spells`: its numbers, how it is aimed, its ammo and unlock in `@arsenal`, and how clients show it (`sprite`, `size`, `spin`, `faces`, `heading`, its sound `school`, its `traits` tags). Clients receive the whole entry, so a spell that flies and blasts like an existing one needs nothing else.

- What it does is its `effect` clause in `spells.ex`. Numbers it needs beyond the common ones go in its catalog entry (see `scatter` and `walk`), not in the clause.
- A trait tag that does not exist yet is added to `@traits` in `lib/flamingo_web/components/spellslingers_components.ex`.
- Only a spell with a look or sound of its own needs client code: a branch by id in `drawProjectile` (`spell_arena.ts`) or in `cast`/`land` (`spell_sounds.ts`).

# Spells

Every spell is one entry in `spellbook.exs` (fields and defaults in `Spellbook`), which `Catalog` compiles in. Edit it by hand or in the spell workshop at `/dev/workshop` (Flamingo.DevTools players), which rewrites the file and recompiles on Save, so comments in it are lost. A spell's `effect` is a hand-written `Spells.effect/6` clause, or `:recipe` for one built from parts (`Recipe`): a new kind of part goes in `Recipe.parts/0` and a `run_part/6` clause, and the workshop's form picks it up from there. Try a spell in the workshop's practice arena (`Sandbox`) before a match.

## Players' spell ideas

Signed-in players build spells at `/spells` (the workshop's editor and practice arena, without its dev extras) and submit up to 10 ideas (`Flamingo.GameModes.Spellslingers.SpellIdeas`, table `spell_ideas`). A maker's change sends theirs back for review. Devs review them in `/dev/workshop`: Save changes, Enable, Disable, Reject (deletes) or Copy to spellbook. Enabled ideas form the community book (`Catalog.community/0`, in `:persistent_term`, refreshed by `SpellIdeas.publish/0` on every change and at boot), named "<spell> by <maker>". A duel only carries them when the host picks "Standard + community", which adds them to the arsenal as they were at the start; standard duels never change. Like map ideas, this relies on the app running on one machine.
