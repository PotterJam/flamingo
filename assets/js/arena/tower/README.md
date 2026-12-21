# Twilight Tower rendering contract

The `tower=3d` experiment shares Arena's WebGL 2 context, fixed orthographic camera, character cels, fog, film and HUD. The server owns the map and decides when cover breaks. Meshes and moving fragments never change collision, visibility or network messages.

## Model space and surfaces

`mesh.ts` defines the model builder. One unit equals one Arena world unit. A prop's origin is the centre of its catalogue footprint at floor height. Local +X points right, +Y down and +Z toward the camera. Positive angles turn clockwise in radians. For Blender exports with +Z up, negate Y on positions and normals and reverse triangle winding. Bake scale before export. `geometry.ts` applies placement once to geometry and lights.

The GPU takes unindexed triangles with eight floats per vertex: XYZ, unit normal XYZ, packed `0xRRGGBB` albedo and finish. The last two values stay constant across each triangle. Finish 0 to 1 mixes lit paint with self-lit paint. Named `surface` values select procedural finishes. Self-lit pixels alone cast no light. Keep shadow casters between Z 0 and 64 for the height map. The renderer owns buffers, draw order, shadow maps and shader bindings.

## Parts and damage

`model.part(name, build, lamp?)` records a contiguous triangle range in vertex units. Give detachable parts unique, stable names within a model. Keep ranges disjoint. Unnamed geometry stays with the parent. Instances share the same geometry for a given name, footprint and damage fraction. Never mutate the cached mesh to animate a single instance.

An instance's `id` is its original index in `cover.pieces`. Decals have no ID. Identify a component by piece ID and part name, never by its current position in a draw list. On a cover revision, the displayed damage fraction selects the shape. Broken pieces leave all draw, shadow and lamp lists. A future fragment simulation must handle predicted breaks being reversed and clear on round reset. The existing debris sprites still handle final breaks.

## Light and exterior

`Lamp` specifies a local XYZ origin, RGB multipliers in 0–1, positive radius in world units and power. A missing part has no lamp. A surviving part can lose its lamp, as the CRT does. The current lights retain the prototype's effective height of 52. Transient gunfire and blasts get priority within the visible light budget. Ceiling and window spill still come from Arena's room lighting.

`city.ts` supplies `vec3 city(vec2 point)` in world coordinates. The exterior and glazing share this sample, so the skyline stays aligned when the camera moves. The city supplies colour only. Interior illumination belongs to the lighting pass and follows the window openings and occluders.
