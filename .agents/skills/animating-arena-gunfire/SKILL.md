---
name: animating-arena-gunfire
description: Draws and reviews Flamingo Arena’s anime muzzle flashes, bullet tracers and impact sparks. Use when tuning shot visuals or giving a new gun a distinct flash. Skip weapon models, sound, game mechanics and kill frames.
---

# Animating Arena gunfire

The flash tells players who fired. The tracer tells them where the shot went. **Scale the flash independently of the tracer.** Sam liked the [full burst](https://ampcode.com/threads/T-01a27648-62d0-73a4-a456-b441d99e3e98) but wanted larger flashes reserved for bigger guns.

Start with `drawTracer` in `assets/js/arena/tracer.ts`. Local and remote shots share this drawing. Use `flashScale` for the whole burst, including floor light and embers. The pistol uses 0.78 and the shotgun uses 1. For one flash per shell, set `Tracer.flash` to `"shotgun"` on the centre ray and `null` on the rest. Omitting it selects the pistol.

## Draw three different cels

Use [Arena art direction](../designing-arena-art/SKILL.md) for the ink and film treatment. Compare the same shot at these ages:

- **0 ms:** Anchor an uneven sweep to the tip of the held sprite. Cut a warm ivory core into a peach silhouette with a narrow vermilion edge. Leave gaps between the tips. Screen a little amber light onto the floor behind it. Check that the silhouette works with the light off.
- **45 ms:** Break the outer shape apart as the light falls away. Keep a small bright centre. Simply shrinking the first drawing makes it look like a pulsing star.
- **80 ms:** Leave only a few detached embers near the source. The eye should already be following the tracer.

## Keep the direction legible

For the pistol, give the moving head a bright tapered filament, a warm edge and a few broken slivers parallel to the path. Keep the connecting line thin and retract it from the source once the head arrives.

For the shotgun, check `/dev/arena?practice=shotgun&bots=7&fog=off`. Draw one burst of uneven fragments. Keep the brightest marks at the source and fade toward the tips. Repeating the pistol head on every path makes the spread look like nine separate bullets.

Draw sparks only on impact. Preserve the 130 ms cutoff. Reduced motion keeps just the fading line at full length.

Record before and after in `/dev/arena?map=office&fog=off&bots=1` at the same zoom. Check a long diagonal across light and dark flooring, then a shot beside cover. The burst should compress into the available space. Watch at full speed alongside a grenade blast. Can you still see the player, the direction and where the tracer stops? Ask every visual reviewer whether it looks like Arena. Revise on a no.
