import numpy as np
from PIL import Image


def encode_surface(material):
    material.use_nodes = True
    nodes = material.node_tree.nodes
    link = material.node_tree.links.new
    nodes.clear()

    geometry = nodes.new('ShaderNodeNewGeometry')
    encode = nodes.new('ShaderNodeVectorMath')
    encode.operation = 'MULTIPLY_ADD'
    encode.inputs[1].default_value = (0.5, -0.5, 0)
    encode.inputs[2].default_value = (0.5, 0.5, material.pass_index / 255)
    link(geometry.outputs['Normal'], encode.inputs[0])

    emission = nodes.new('ShaderNodeEmission')
    link(encode.outputs[0], emission.inputs['Color'])
    link(emission.outputs[0], nodes.new('ShaderNodeOutputMaterial').inputs['Surface'])


def pack(pixels, lines, stride, frame):
    height, width = lines.shape
    coverage = lines.reshape(height // 3, 3, width // 3, 3).sum(axis=(1, 3))
    cel = pixels[1::3, 1::3].copy()
    cel[:, :, 2] += coverage.round().astype(np.uint8) * stride
    if cel[[0, -1], :, 2].any() or cel[:, [0, -1], 2].any():
        raise ValueError(f'Clipped ink on frame {frame}')
    return Image.fromarray(cel)


def raw_render(scene):
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 1
    scene.cycles.use_denoising = False
    scene.cycles.filter_width = 0.01
    scene.render.dither_intensity = 0
    scene.view_settings.view_transform = 'Raw'
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.color_depth = '8'
    scene.render.resolution_percentage = 100
