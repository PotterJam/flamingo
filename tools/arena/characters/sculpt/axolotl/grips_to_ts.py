import ast, re
from pathlib import Path
REPO = Path(__file__).resolve().parents[5]
g = {int(m[1]): [v + 0 for v in ast.literal_eval(m[2])] for m in map(lambda l: re.match(r'G (\d+) (.*)', l), open('/tmp/axo/grips.txt')) if m}
num = lambda v: f'{0 if v == 0 else v:g}'
row = lambda f, n, pad: ' ' * pad + '[' + ', '.join(map(num, g[f][:n])) + '],\n'
kick = lambda a: ''.join(row(f, 4, 10) for f in range(a, a + 9))
open(f'{REPO}/assets/js/arena/moves/axolotl.ts', 'w').write(f'''import type {{ Moves }} from "../choreography";

export const axolotl: Moves = {{
  stride: 38,
  guns: {{
    pistol: {{
      start: 0,
      hold: {num(g[1][1])},
      recoil: {{
        start: 67,
        ticks: [2, 2, 1],
        grips: [
{kick(68)}        ],
      }},
    }},
    shotgun: {{
      start: 76,
      hold: {num(g[77][1])},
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
    ticks: [2, 2, 2, 2, 6, 4, 3, 3, 2, 2, 2],
    grips: [
{''.join(row(f, 3, 6) for f in range(51, 62))}    ],
  }},
  dive: {{
    start: 61,
    poses: [0, 1, 2, 2, 3, 3, 4, 4, 5, 5],
    grips: [{', '.join(num(g[f][1]) for f in range(62, 68))}],
  }},
  melee: {{ start: 121, guard: 142 }},
  bat: {{
    start: 154,
    grips: [
{''.join(row(f, 4, 6) for f in range(155, 161))}    ],
    guard: 160,
    grip: [{', '.join(map(num, g[161]))}],
  }},
}};
''')
