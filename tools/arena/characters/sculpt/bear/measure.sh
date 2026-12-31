#!/bin/bash
cd "$(dirname "$0")"; B=~/blender/blender-5.3.1-linux-x64/blender
$B -b /tmp/bear3d/model.blend --python-exit-code 1 -P margins.py 2>&1 | grep -E "^M|Error" > /tmp/bearmargins.log; grep -E "<<<|Error" /tmp/bearmargins.log
$B -b /tmp/bear3d/model.blend --python-exit-code 1 -P grips.py 2>&1 | grep -E "^G|Error" > /tmp/beargrips.log
python3 -I - <<'PY'
import re, ast
g = {int(m[1]): ast.literal_eval(m[2]) for m in re.finditer(r'G (\d+) (\[.*?\])', open('/tmp/beargrips.log').read())}
n = lambda v: str(int(v)) if v == int(v) else str(v)
row = lambda v, pad: ' ' * pad + '[' + ', '.join(n(q + 0) for q in v) + '],\n'
kick = lambda a: ''.join(row(g[f], 10) for f in range(a, a + 9))
open('../../../../../assets/js/arena/moves/bear.ts', 'w').write(f'''import type {{ Moves }} from "../choreography";

export const bear: Moves = {{
  stride: 38,
  guns: {{
    pistol: {{
      start: 0,
      hold: {n(g[1][1])},
      recoil: {{
        start: 67,
        ticks: [2, 2, 1],
        grips: [
{kick(68)}        ],
      }},
    }},
    shotgun: {{
      start: 76,
      hold: {n(g[77][1])},
      recoil: {{
        start: 112,
        ticks: [3, 5, 4],
        grips: [
{kick(113)}        ],
      }},
    }},
  }},
  fall: {{
    start: 50,
    ticks: [2, 2, 2, 2, 7, 3, 3, 3, 2, 2, 2],
    grips: [
{''.join(row(g[f][:3], 6) for f in range(51, 62))}    ],
  }},
  dive: {{
    start: 61,
    poses: [0, 1, 2, 2, 3, 3, 4, 4, 5, 5],
    grips: [{', '.join(n(g[f][1]) for f in range(62, 68))}],
  }},
  melee: {{ start: 121, guard: 142 }},
  bat: {{
    start: 154,
    grips: [
{''.join(row(g[f], 6) for f in range(155, 161))}    ],
    guard: 160,
    grip: [{', '.join(n(q + 0) for q in g[161])}],
  }},
}};
''')
PY
