# Building Spellslingers maps

A map is registered in five places, all keyed by the same id:

- `catalog.ex` `@maps`: id and display name.
- `terrain.ex` `map_shape/2`: the land, as a function of cell centre.
- `assets/js/hooks/arena_art.ts` `PALETTES`: sky, hills, water, grass, soil, rock.
- `priv/static/images/spellslingers/bg_<id>.webp` (backdrop) and `tex_<id>.webp` (ground texture), which `loadArt` in `arena_art.ts` fetches by id.

## Left and right edges

The playable world stops at column 0 and column `width - 1`, marked on screen by a dashed line at each side (`drawEdgeLines` in `spell_arena.ts`). Walking, flying and jumping stop at the line as at a wall (`Units.blocked?/4`). A knock is the one thing that carries a wizard past it (`arc_step(:knock, …)` in `physics.ex`). Past the line there is nothing to land on, so the wizard falls until the sea gets them; crossing the line itself does no harm.

The map itself never visibly ends. The camera can pan `EDGE_VIEW` (14) cells past each side, and the client fills everything past the line with the outer `EDGE_FADE` (22) columns of the map, mirrored, so the ground and sea carry on seamlessly beyond the line and off the screen (`buildEdges`). Shape the outer columns with that in mind:

- **Whatever is in the outer 22 columns is what players see past the edge.** Low, wide ground or open sea reads best. A tall cliff, tower or overhang at the edge is mirrored as a twin on the far side of the line.
- **Remember that land past the line is scenery.** A wizard knocked over the line falls past it into the sea, so ground near an edge is where a good knock wins the duel.
- **Cave maps** (top row mostly rock, like `cavern`) also get their ceiling continued upward. A solid rock wall down the edge columns is fine, and is how the cavern stops people walking off its sides.
- **Never let the continued land go translucent over the backdrop.** An earlier edge faded the mirrored land to partial opacity, which showed up as a pink, ghostly copy of the cliff hanging in the sky. A later one sloped the land down into the sea as a headland just past the edge, which still looked like the map stopping. The mirrored land is drawn solid, at full strength, with no slope.

## Checking a new map

Start a Spells match on the new arena with one AI flamingo (turn length at most 120 s, or Start does nothing), skip the tour, then pan to each edge (right-drag or sideways trackpad scroll) at the default zoom and zoomed out (scroll). Look at both edges: the land should run on past the dashed line to the screen's edge. Blast land near an edge to check that the continuation updates with the crater. Check the backdrop's parallax at both extremes too: the painting should never run out.

# Adding a spell

A spell is described once, in `catalog.ex` `@spells`: its numbers, how it is aimed, its ammo and unlock in `@arsenal`, and how clients show it (`sprite`, `size`, `spin`, `faces`, `heading`, its sound `school`, its `traits` tags). Clients receive the whole entry, so a spell that flies and blasts like an existing one needs nothing else.

- What it does is its `effect` clause in `spells.ex`. Numbers it needs beyond the common ones go in its catalog entry (see `scatter` and `walk`), not in the clause.
- A trait tag that does not exist yet is added to `@traits` in `lib/flamingo_web/components/spellslingers_components.ex`.
- Only a spell with a look or sound of its own needs client code: a branch by id in `drawProjectile` (`spell_arena.ts`) or in `cast`/`land` (`spell_sounds.ts`).

# Spells

Every spell is one entry in `spellbook.exs` (fields and defaults in `Spellbook`), which `Catalog` compiles in. Edit it by hand or in the spell workshop at `/dev/workshop` (Flamingo.DevTools players), which rewrites the file and recompiles on Save, so comments in it are lost. A spell's `effect` is a hand-written `Spells.effect/6` clause, or `:recipe` for one built from parts (`Recipe`): a new kind of part goes in `Recipe.parts/0` and a `run_part/6` clause, and the workshop's form picks it up from there. Try a spell in the workshop's practice arena (`Sandbox`) before a match.

## Players' spell ideas

Signed-in players build spells at `/spells` (the workshop's editor and practice arena, without its dev extras) and submit up to 10 ideas (`Flamingo.GameModes.Spellslingers.SpellIdeas`, table `spell_ideas`). A maker's change sends theirs back for review. Devs review them in `/dev/workshop`: Save changes, Enable, Disable, Reject (deletes) or Copy to spellbook. Enabled ideas form the community book (`Catalog.community/0`, in `:persistent_term`, refreshed by `SpellIdeas.publish/0` on every change and at boot), named "<spell> by <maker>". A duel only carries them when the host picks "Standard + community", which adds them to the arsenal as they were at the start; standard duels never change. Like map ideas, this relies on the app running on one machine.
