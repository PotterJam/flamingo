from pathlib import Path

import bpy
from mathutils import Color


def paint(material):
    rgb = Color(material.diffuse_color[:3]).from_scene_linear_to_srgb()
    return sum(round(v * 255) << shift for v, shift in zip(rgb, (16, 8, 0))) + (material.get('lit', 0) << 24)


def export(collection):
    lines = ['export default {']
    for obj in collection.objects:
        mesh = obj.data
        colors = [paint(m) for m in mesh.materials]
        points = []
        for vertex in mesh.vertices:
            x, y, z = obj.matrix_world @ vertex.co
            points.extend(round(v * 100) for v in (x, -y, z))

        faces = []
        for tri in mesh.loop_triangles:
            a, b, c = tri.vertices
            faces.extend((a, c, b, colors[tri.material_index]))

        lines.append(f'  "{obj.name.split(".")[0]}": [')
        for values in (points, faces):
            lines.append('    [' + ','.join(map(str, values)) + '],')
        lines.append('  ],')

    path = Path('assets/js/arena/tower/models')
    path.mkdir(exist_ok=True)
    (path / f'{collection.name}.ts').write_text('\n'.join(lines) + '\n};\n')


if __name__ == '__main__':
    for collection in bpy.context.scene.collection.children:
        export(collection)
