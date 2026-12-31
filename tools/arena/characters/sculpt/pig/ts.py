import sys, re, ast
from pathlib import Path
REPO = Path(__file__).resolve().parents[5]
g = {int(m[1]): ast.literal_eval(m[2]) for m in re.finditer(r'^G (\d+) (\[.*?\])$', sys.stdin.read(), re.M)}
n = lambda v: '0' if v == 0 else repr(int(v)) if v == int(v) else repr(v)
row = lambda v, k: '[' + ', '.join(n(q) for q in v[:k]) + ']'
kick = lambda a: ''.join(f'\n          {row(g[f], 4)},' for f in range(a, a + 9))
fall = ''.join(f'\n      {row(g[f], 3)},' for f in range(51, 62))
open(f'{REPO}/assets/js/arena/moves/pig.ts', 'w').write(f'''import type {{ Moves }} from "../choreography";

export const pig: Moves = {{
  stride: 38,
  guns: {{
    pistol: {{
      start: 0,
      hold: {n(g[1][1])},
      recoil: {{
        start: 67,
        ticks: [2, 2, 1],
        grips: [{kick(68)}
        ],
      }},
    }},
    shotgun: {{
      start: 76,
      hold: {n(g[77][1])},
      recoil: {{
        start: 112,
        ticks: [3, 5, 4],
        grips: [{kick(113)}
        ],
      }},
    }},
  }},
  fall: {{
    start: 50,
    ticks: [2, 3, 2, 3, 6, 3, 3, 3, 1, 2, 2],
    grips: [{fall}
    ],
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
{''.join(f'      {row(g[f], 4)},{chr(10)}' for f in range(155, 161))}    ],
    guard: 160,
    grip: {row(g[161], 4)},
  }},
}};
''')
