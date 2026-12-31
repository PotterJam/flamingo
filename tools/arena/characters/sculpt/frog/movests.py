import subprocess, re, ast, os
from pathlib import Path
REPO = Path(__file__).resolve().parents[5]
B = os.path.expanduser('~/blender/blender-5.3.1-linux-x64/blender'); here = os.path.dirname(os.path.abspath(__file__))
o = subprocess.run([B, '-b', '/tmp/frog3d/model.blend', '-P', here + '/grips.py'], capture_output=True, text=True).stdout
g = {int(m[1]): [0 if v == 0 else int(v) if v == int(v) else v for v in ast.literal_eval(m[2])] for m in re.finditer(r'^G (\d+) (\[.*\])', o, re.M)}
show = lambda v: '[' + ', '.join(map(str, v)) + ']'
rows = lambda a, b, pad, k=4: ''.join(' ' * pad + show(g[f][:k]) + ',\n' for f in range(a, b))
ts = f'''import type {{ Moves }} from "../choreography";

export const frog: Moves = {{
  stride: 38,
  guns: {{
    pistol: {{
      start: 0,
      hold: {g[1][1]},
      recoil: {{
        start: 67,
        ticks: [2, 2, 1],
        grips: [
{rows(68, 77, 10)}        ],
      }},
    }},
    shotgun: {{
      start: 76,
      hold: {g[77][1]},
      recoil: {{
        start: 112,
        ticks: [3, 5, 4],
        grips: [
{rows(113, 122, 10)}        ],
      }},
    }},
  }},
  fall: {{
    start: 50,
    ticks: [2, 2, 2, 2, 6, 3, 3, 4, 2, 2, 2],
    grips: [
{rows(51, 62, 6, 3)}    ],
  }},
  dive: {{
    start: 61,
    poses: [0, 1, 2, 2, 3, 3, 4, 4, 5, 5],
    grips: {show([g[f][1] for f in range(62, 68)])},
  }},
  melee: {{ start: 121, guard: 142 }},
  bat: {{
    start: 154,
    grips: [
{rows(155, 161, 6)}    ],
    guard: 160,
    grip: {show(g[161])},
  }},
}};
'''
open(f'{REPO}/assets/js/arena/moves/frog.ts', 'w').write(ts); print(ts)
