import re, ast
from pathlib import Path
REPO = Path(__file__).resolve().parents[5]
g = {int(m[1]): ast.literal_eval(m[2]) for m in re.finditer(r'^G (\d+) (\[.*?\])', open('/tmp/ship.log').read(), re.M)}
n = lambda v: '0' if abs(v) < .005 else f'{v:g}'
row = lambda f, k: '[' + ', '.join(n(v) for v in g[f][:k]) + '],'
p = f'{REPO}/assets/js/arena/moves/penguin.ts'; s = open(p).read()
def swap(s, after, rows, pad): i = s.index(after); a = s.index('grips: [\n', i) + 9; b = s.index('\n' + ' ' * (pad - 2) + ']', a); return s[:a] + '\n'.join(' ' * pad + r for r in rows) + s[b:]
s = swap(s, 'pistol: {', [row(f, 4) for f in range(68, 77)], 10); s = swap(s, 'shotgun: {', [row(f, 4) for f in range(113, 122)], 10); s = swap(s, 'fall: {', [row(f, 3) for f in range(51, 62)], 6); s = swap(s, 'bat: {', [row(f, 4) for f in range(155, 161)], 6)
s = re.sub(r'(guard: 160,\s+grip: )\[.*\]', lambda m: m[1] + row(161, 4)[:-1], s)
s = re.sub(r'(start: 0,\s+hold: )[\d.]+', lambda m: m[1] + n(g[1][1]), s); s = re.sub(r'(start: 76,\s+hold: )[\d.]+', lambda m: m[1] + n(g[77][1]), s)
s = re.sub(r'grips: \[\d.*\]', 'grips: [' + ', '.join(n(g[f][1]) for f in range(62, 68)) + ']', s); open(p, 'w').write(s)
