import re, ast
from pathlib import Path
REPO = Path(__file__).resolve().parents[5]
G = {int(m[1]): ast.literal_eval(m[2]) for m in re.finditer(r'G (\d+) (\[.*?\])', open('/tmp/m.grips').read())}
n = lambda v: f'{v + 0:g}'.replace('-0', '0') if abs(v) < 1e-9 else f'{v:g}'
row = lambda f, k: '[' + ', '.join(n(v if i < 3 else (1 if v > .985 else v)) for i, v in enumerate(G[f][:k])) + ']'
rows = lambda fs, k, pad: '\n'.join(f'{" " * pad}{row(f, k)},' for f in fs)
open(f'{REPO}/assets/js/arena/moves/dog.ts', 'w').write(f'''import type {{ Moves }} from "../choreography";

export const dog: Moves = {{
  stride: 38,
  guns: {{
    pistol: {{
      start: 0,
      hold: {n(G[1][1])},
      recoil: {{
        start: 67,
        ticks: [2, 2, 1],
        grips: [
{rows(range(68, 77), 4, 10)}
        ],
      }},
    }},
    shotgun: {{
      start: 76,
      hold: {n(G[77][1])},
      recoil: {{
        start: 112,
        ticks: [3, 5, 4],
        grips: [
{rows(range(113, 122), 4, 10)}
        ],
      }},
    }},
  }},
  fall: {{
    start: 50,
    ticks: [2, 2, 2, 2, 6, 4, 3, 2, 2, 2, 3],
    grips: [
{rows(range(51, 62), 3, 6)}
    ],
  }},
  dive: {{
    start: 61,
    poses: [0, 1, 2, 2, 3, 3, 4, 4, 5, 5],
    grips: [{', '.join(n(G[f][1]) for f in range(62, 68))}],
  }},
  melee: {{ start: 121, guard: 142 }},
  bat: {{
    start: 154,
    grips: [
{rows(range(155, 161), 4, 6)}
    ],
    guard: 160,
    grip: {row(161, 4)},
  }},
}};
''')
