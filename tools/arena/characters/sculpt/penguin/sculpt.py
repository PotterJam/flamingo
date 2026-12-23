import sys, os, pickle, time
from multiprocessing import Pool
os.environ.setdefault('OMP_NUM_THREADS', '1')
import numpy as np
import sdf, parts


def build(i):
    d = parts.PARTS[i]; t = time.time()
    if 'f' in d:
        try: v, f = sdf.mesh(d['f'], d['lo'], d['hi'], d['res'])
        except ValueError: raise SystemExit('EMPTY ' + d['name'])
    else: v, f = d['verts'], d['polys']
    if 'head' in d['bones']: v = parts.grow(np.asarray(v, np.float32))
    return dict(name=d['name'], verts=np.asarray(v, np.float32), polys=[tuple(map(int, q)) for q in f], mat=d['mat'], bones=d['bones'], mirror=d['mirror'], faces=d.get('faces')), time.time() - t


if __name__ == '__main__':
    only = sys.argv[1].split(',') if len(sys.argv) > 1 else None
    ids = [i for i, d in enumerate(parts.PARTS) if not only or any(d['name'].startswith(o) for o in only)]
    path = '/tmp/peng3d/parts.pkl'; os.makedirs('/tmp/peng3d', exist_ok=True)
    kept = {d['name']: d for d in pickle.load(open(path, 'rb'))} if only and os.path.exists(path) else {}
    with Pool(4) as pool:
        for d, t in pool.imap_unordered(build, sorted(ids, key=lambda i: -(parts.PARTS[i].get('faces') or 0)), 1):
            kept[d['name']] = d
            if t > 8 or len(d['polys']) < 50: print(f"{d['name']}: {len(d['polys'])} faces {t:.1f}s", flush=True)
    names = [d['name'] for d in parts.PARTS]
    pickle.dump([kept[n] for n in names if n in kept], open(path, 'wb'))
    print('parts', len(kept))
