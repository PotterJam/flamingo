from math import cos, pi, sin

import bpy
from mathutils import Color


def material(rgb):
    name = f'{rgb & 0xffffff:06x}' + ('-lit' if rgb >> 24 else '')
    if name not in bpy.data.materials:
        mat = bpy.data.materials.new(name)
        color = Color([(rgb >> shift & 255) / 255 for shift in (16, 8, 0)])
        mat.diffuse_color = (*color.from_srgb_to_scene_linear(), 1)
        mat['lit'] = rgb >> 24
    return bpy.data.materials[name]


class Part:
    def __init__(self, name):
        self.name = name
        self.vertices = {}
        self.faces = []
        self.colors = []

    def face(self, color, *points):
        self.faces.append([self.vertices.setdefault(p, len(self.vertices)) for p in reversed(points)])
        self.colors.append(color)

    def loft(self, rings):
        lower = None
        for color, ring in rings:
            if lower:
                for i, p in enumerate(ring):
                    self.face(color, lower[i - 1], lower[i], p, ring[i - 1])
            else:
                self.face(color, *reversed(ring))
            lower = ring
        self.face(color, *ring)

    def disk(self, x, y, rings, steps=12):
        angles = [2 * pi * i / steps for i in range(steps)]
        self.loft((color, [(x + r * cos(a), y + r * sin(a), z) for a in angles])
                  for z, r, color in rings)

    def pad(self, x, y, w, h, radius, rings, warp=lambda x, y, z: (x, y, z)):
        def rim(inset, z):
            a, b = w / 2 - inset, h / 2 - inset
            r = min(radius, a * .8, b * .8)
            return [warp(x + u, y + v, z) for u, v in [
                (-a + r, -b), (a - r, -b), (a, -b + r), (a, b - r),
                (a - r, b), (-a + r, b), (-a, b - r), (-a, -b + r),
            ]]
        self.loft((color, rim(inset, z)) for z, inset, color in rings)

    def link(self, collection):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata([(x, -y, z) for x, y, z in self.vertices], [], self.faces)
        palette = list(dict.fromkeys(self.colors))
        for color in palette:
            mesh.materials.append(material(color))
        for face, color in zip(mesh.polygons, self.colors):
            face.material_index = palette.index(color)
        assert not mesh.validate(), self.name
        collection.objects.link(bpy.data.objects.new(self.name, mesh))
