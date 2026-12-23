#!/bin/bash
set -e
mkdir -p ~/blender
[ -x ~/blender/blender-4.3.2-linux-x64/blender ] || curl -fsSL https://download.blender.org/release/Blender4.3/blender-4.3.2-linux-x64.tar.xz | tar xJ -C ~/blender
uv pip install -q --python-version 3.11 --only-binary :all: --no-deps --target ~/bpylib pillow==10.4.0 scipy==1.13.1
[ -x ~/pv/bin/python ] || uv venv -q ~/pv --python 3.11
uv pip install -q --python ~/pv/bin/python pillow numpy scipy scikit-image
~/blender/blender-4.3.2-linux-x64/blender --version | head -1
