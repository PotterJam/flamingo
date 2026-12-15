---
name: designing-arena-levels
description: "Guides art direction for Flamingo Arena maps and lighting. Use when designing or reviewing levels, furnishing rooms, tuning light and shadows, or making a map feel less repetitive or more believable. For individual scenery sprites use painting-arena-props. Skip HUD, character art and engine-only work."
---

# Designing Arena levels

Design the place as it was five minutes before the players arrived. What were people doing here? The player should be able to tell from above, at game scale, without a label.

For the shared anime look and moving cels, see [designing-arena-art](../designing-arena-art/SKILL.md). For individual sprites and their damage stages, use [painting-arena-props](../painting-arena-props/SKILL.md).

## Start with the place

Look at real examples of the specific place and period. Pick details a regular would remember. In a modern coworking space that might be the curve of the white upholstered seats following the atrium windows. Let the setting dictate the furniture. Keep the 1980s anime influence in the painted edges, colour and light.

Keep the distinctive shape and relationships in a sketch. Straighten accidental kinks, fit continuous curves and join wall ends cleanly. Read a blocked-out lift shaft as inaccessible depth. A dark recess behind a threshold sells that depth better than a front view of lift doors.

Walk in from the entrance. Where do you put your things, take a visitor, bring food through or fetch supplies? Put the kitchen beside dining and give the hallway somewhere to lead. Size each room for its activity, including space to use the furniture. Break up an oversized open floor with rooms people would actually need.

Don't mirror the map. Give the two sides different routes and landmarks. Check the walk from each spawn for choice of exits, distance to the first encounter and exposed stretches. Fix an unfair approach without copying the opposite wing.

## Furnish one room at a time

Choose the object that gives the room away. A sleigh and a rack of harnesses make a reindeer garage. More wrapped presents could go anywhere. If two rooms still read the same, change what happens in one before changing its rug.

Arrange objects in groups that someone could use. Then take each person's position:

- Sit in every chair. Find the keyboard, table, person or view it faces. Check the backrest against the actual rotated sprite. Turn sofas away from blank walls and towards the conversation or the view.
- Stand behind the café counter. Can you get in, reach the machine and serve someone on the other side? Leave room for the queue without sealing the through route.
- Trace each mounted object to its support. Give a display a solid wall or a visible stand. Check the partition underneath it isn't glass. Leave some screens off.
- Build the parts people move around. A washroom needs cubicle partitions, openings, toilets and basins. A painting of the entire room on the floor falls apart as soon as someone walks across it.

Repeat a family of furniture to tie the building together. Vary silhouettes and arrangements where the use changes. A broad plant beside a bench and a narrow one between desks do more than rotating the same pot in every corner. Leave some corners empty.

## Paint for the overhead camera

Paint **strictly from directly above**. Never show a prop's front, even when that would make it easier to recognise. A monitor reads as a thin top edge, stand and keyboard. A sofa reads through the thickness of its back, arms and seat cushions. Use seams, highlights and contact shadows to describe height. Keep the same perspective outside the windows.

Check the silhouette beside a player at normal zoom. Rotate the prop a quarter turn. If it now looks tipped over, redraw it. Keep the footprint close to the visible object so players can judge the gap beside it.

## Give the building a palette and a time of day

Choose wall colours for this map. White plaster might suit an office and drain the warmth from a grotto. Carry a couple of accent colours through upholstery, runners and rugs. Use a rug to gather a seating group or a runner to lead down a corridor. Check long runs of glass and painted wall for repeating highlights or seams that reveal the tiles.

## Light the activity in each room

Pick the first thing the eye should find on either side of a doorway. Vary the size, colour and spacing of the pools to tell those rooms apart. In the grotto, small amber pools gather around the hearth and dinner table. Broad blue overheads run along the warehouse aisles. The workshop mixes cool assembly lines with warm task lights at the benches. Choose a fresh balance for each setting.

**The roof is invisible. Keep the light from ceiling fixtures, but never draw the fixtures in play.** This includes pendants over desks and tables. Keep their placement in the editor. A lamp standing on a desk is visible. Start its glow at the bulb, even when the desk rotates.

Trace each pool back to its source. A freestanding lamp spills all around, a sconce lights away from its wall, and a screen casts a short wash in front. Leave some screens off. Follow moonlight from exterior windows in one direction through interior glass. Stop light at opaque walls and give sealed rooms their own sources.

Lower the ambient light until the pools read separately. Give the shadows colour and leave quieter stretches between sources. Soften abrupt cone edges without blurring the painted props or leaking through walls. Save distinct shafts for directional light such as moonlight. If a bright source loses its painted detail, ease the glow at its centre before dimming the room.

Compare the same views before and after at gameplay zoom. Walk a character from the darkest passage through the brightest pool. Check the silhouette, the direction of the cast shadow and the detail on the lit surface. Tune the map's sources first. If the renderer changes, check another map from the same camera for unintended changes.

## Play the room

Keep the editable map in `priv/arena/levels/` in the game repo and reuse the shared prop catalogue. Review the whole plan without fog, then walk each changed room in the real game with fog on. Check from both sides of a doorway.

- Separate walking from seeing. A low table or half-height counter stops feet but lets you see across it. A rug does neither. Keep props visible in dark greyscale beyond sightlines. Check that hidden players and their shadows stay hidden.
- Damage a prop once, then break it. Preserve the finish through partial damage: crack the paint instead of swapping a white partition for brown timber. Match the impact, break sound, fragments and their weight to the material. Porcelain drops in heavy opaque pieces. Glass scatters bright slivers. Only a desk with a keyboard sheds keys.
- Revisit the opening. Check what you can now walk through, see and light. Look for floating fittings, stale shadows and full colour leaking through a still-solid wall.
