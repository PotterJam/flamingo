import bpy, math, os, sys
from pathlib import Path
REPO = Path(__file__).resolve().parents[5]
"""measure where the game must draw the gun or bat in every posed frame and write moves/cat.ts"""
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rig
s = bpy.context.scene; arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
for o in bpy.data.objects: o.hide_viewport = o.type == 'MESH'
def grip(f):
    s.frame_set(f); b = arm.evaluated_get(bpy.context.evaluated_depsgraph_get()).pose.bones; g = b['gun']; d = (g.tail - g.head).normalized(); yaw = math.atan2(d.x, -d.y); L = math.hypot(d.x, d.y)
    miss = [round((b['hand.' + q].head - b['hand_ik.' + q].head).length, 1) for q in 'RL']
    if max(miss) > .6: print('MISS', f, miss)
    back = 3.64 if rig.LONG(f) else 4.19; _, (cx, cy) = rig.view(f); r = 0 if rig.BAT(f) else back * L + 2 * d.z
    n = lambda v, k: (lambda q: '0' if q == 0 else f'{q:g}')(round(v, k))
    return n((g.head.x - cx) / 1.06 - math.sin(yaw) * r, 1), n((cy - g.head.y) / 1.06 - math.cos(yaw) * r, 1), n(-yaw, 2), n(L, 2)
row = lambda pad, q: f"{pad}[{', '.join(q)}],\n"
kicks = lambda a: ''.join(row(' ' * 10, grip(f)) for f in range(a, a + 9))
print('HOLD', grip(1), grip(77), [grip(f) for f in (2, 12, 13, 25, 78, 89, 101)])
out = f'''import type {{ Moves }} from "../choreography";

export const cat: Moves = {{
  stride: 38,
  guns: {{
    pistol: {{
      start: 0,
      hold: {grip(1)[1]},
      recoil: {{
        start: 67,
        ticks: [2, 2, 1],
        grips: [
{kicks(68)}        ],
      }},
    }},
    shotgun: {{
      start: 76,
      hold: {grip(77)[1]},
      recoil: {{
        start: 112,
        ticks: [3, 5, 4],
        grips: [
{kicks(113)}        ],
      }},
    }},
  }},
  fall: {{
    start: 50,
    ticks: [2, 2, 3, 3, 5, 4, 3, 3, 2, 1, 2],
    grips: [
{''.join(row(' ' * 6, grip(f)[:3]) for f in range(51, 62))}    ],
  }},
  dive: {{
    start: 61,
    poses: [0, 1, 2, 2, 3, 3, 4, 4, 5, 5],
    grips: [{', '.join(grip(f)[1] for f in range(62, 68))}],
  }},
  melee: {{ start: 121, guard: 142 }},
  bat: {{
    start: 154,
    grips: [
{''.join(row(' ' * 6, grip(f)) for f in range(155, 161))}    ],
    guard: 160,
    grip: [{', '.join(grip(161))}],
  }},
}};
'''
open(f'{REPO}/assets/js/arena/moves/cat.ts', 'w').write(out)
