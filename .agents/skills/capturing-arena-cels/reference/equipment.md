# Arena equipment views

Edit `tools/arena/equipment/equipment.blend`. The frame number selects a view, not a moment in an animation. Keep the camera looking down −Z and rotate the model instead. The encoder reads world normals.

- Frame 1: the pistol faces right. Check the negative space at 76×42 with the HUD’s shear and shadow. A dark solid wedge closed the gap in the first cut.
- Frame 2: the same pistol faces down between the hands. Check the stripe from overhead too. A raised plane hid it in this view even though the profile still looked right. Keep the existing hand anchor and recoil in `characters.ts`.
- Frame 3: one grenade serves the 18×22 throw, 26×32 pickup and 45×54 HUD. Check the hole in the loop and the gap beside the body at 18×22 first. Keep the shell to four rows of broad blocks. A finer grid went dark and busy at throw size.
- Frames 4 and 5: the shotgun in profile, then between the hands.
- Frame 6: the bat in profile for the pickup and HUD, tilted to fill the frame.
- Frame 7: the bat facing down for the hands. `heldRects` in `equipment.ts` sets its size, and `BAT_HANDLE` marks where the handle stops tucking under the gloves.

Run from the repo root with Blender 5.3.1, NumPy and Pillow. Save first: capture replaces material nodes in memory.

```sh
t=tools/arena/equipment
blender -b "$t/equipment.blend" --python-exit-code 1 -P "$t/capture.py"
```

Check the seven WebPs in `priv/static/images/arena/equipment/`. Material pass indices 1–10 follow `assets/js/arena/equipment.ts`, with clear at 0. If the palette grows, change the packing stride in `capture.py` too. Higher IDs ink the adjoining lower panel except the vermilion graphic (4).

Sample the room at the item, then call `lit` after the pickup tilt or flight rotation. Draw its returned canvas immediately: the next item reuses it. Keep the HUD on the separate fixed-light `icon` canvas. In `/dev/arena?animal=flamingo&bots=0`, check that turning changes the held cel without shifting the HUD, and that the grenade icon disappears on throw and returns on refill.
