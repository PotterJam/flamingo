# Twilight Tower rendering contract

Twilight Tower renders in 3D wherever WebGL 2 is available. It shares Arena's WebGL 2 context, fixed orthographic camera, character cels, fog, film and HUD. The server owns the map and decides when cover breaks. Meshes and moving fragments never change collision, visibility or network messages.

## Model space and surfaces

`mesh.ts` defines the model builder. One unit equals one Arena world unit. A prop's origin is the centre of its catalogue footprint at floor height. Local +X points right, +Y down and +Z toward the camera. Positive angles turn clockwise in radians. For Blender exports with +Z up, negate Y on positions and normals and reverse triangle winding. Bake scale before export. `geometry.ts` applies placement once to geometry and lights.

The GPU takes unindexed triangles with eight floats per vertex: XYZ, unit normal XYZ, packed `0xRRGGBB` albedo and finish. The last two values stay constant across each triangle. Finish 0 to 1 mixes lit paint with self-lit paint. Named `surface` values select procedural finishes. Self-lit pixels alone cast no light. Keep shadow casters between Z 0 and 64 for the height map. The renderer owns buffers, draw order, shadow maps and shader bindings.

From the repository root, run `blender -b tools/arena/tower/lounge.blend -P tools/arena/tower/export.py` to export edits to the lounge seating. Do the same with `plants.blend`, `office.blend`, `kitchen.blend` and `washroom.blend`. The export updates those models in `priv/static/images/arena/tower.json`, which only the 3D tower downloads. The match waits for that file and falls back to the 2D tower if it fails to load. Keep object names stable: `props.ts` lists by name which parts each hit knocks off. `blender -b -P tools/arena/tower/build.py` rebuilds every source scene from the recipes and overwrites the blend files.

## Parts and damage

`model.part(name, build, lamp?)` records a contiguous triangle range in vertex units. Give detachable parts unique, stable names within a model. Keep ranges disjoint. Unnamed geometry stays with the parent. Instances share the same geometry for a given name, footprint and damage fraction. Never mutate the cached mesh to animate a single instance.

An instance's `id` is its original index in `cover.pieces`. Decals have no ID. Identify a component by piece ID and part name, never by its current position in a draw list. On a cover revision, the displayed damage fraction selects the shape. Broken pieces leave all draw, shadow and lamp lists. All breakable cover sheds model fragments. Missing parts detach first. The final hit releases the remaining parts whole and splits the ones named in `carcass` in `fracture.ts`, such as table tops, pots and frames. A shot scatters pieces a short way along its path. A blast hurls them outward from its centre until they meet standing cover, then along it. Prediction corrections and round resets remove obsolete bursts. Damage meshes and fractures are built while the map loads, so a break only starts motion.

## Light and exterior

`Lamp` specifies a local XYZ origin, RGB multipliers in 0–1, positive radius in world units and power. A missing part has no lamp. A monitor or laptop takes its lamp with it when it falls. When a break or hit changes a caster, the renderer projects the casters into directional and vertical height maps, then traces local lights into a half-resolution illumination map. Gunfire is traced per pixel each frame. Blasts light a wider area, so their shadows are traced into a half-resolution map first, one colour channel for each of the four newest. Ceiling and window spill still come from Arena's room lighting.

`city.ts` supplies `vec3 city(vec2 point)` in world coordinates. The exterior and glazing share this sample, so the skyline stays aligned when the camera moves. The city supplies colour only. Interior illumination belongs to the lighting pass and follows the window openings and occluders.

## Frame time

Avoid WebGL calls that wait for the GPU, such as `getError` and `checkFramebufferStatus`, after loading. A canvas read with `getImageData` needs `willReadFrequently`, and so does every canvas drawn into it, or Chrome reads it back from the GPU. Texture units 7, 8 and 10 hold the height map, lamp light and blast shadows for the whole match, so character drawing uses 9. `checkTextures` runs only when the canvas is created or resized. The 2D props, contact shadows and casts are painted when a 2D renderer reads them, so 3D matches never pay for them.
