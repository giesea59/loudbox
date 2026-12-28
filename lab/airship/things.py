# things.py: builds every model of the Airship room and writes rooms/airship-things.bin
#   blender -b -P lab/airship/things.py -- [only=<name,name>] [look=<folder>]      (on the processor; look: pictures of the models instead of the file)
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from kit import *
import balloon as B
arg = dict(a.split('=', 1) if '=' in a else (a, '1') for a in (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])); only = arg.get('only', '').split(',') if arg.get('only') else None; T0 = time.time(); F = File(); MODELS = {}
def put(name, make, size, rays=(56, 32, 16), far=.4, lods=3, lamps=(), occ=None, own=1., **more):
    if only and not any(name.startswith(o) for o in only): return
    L = []
    for k in range(lods): p = make(k); L.append(finish(p, rays[k], far, lamps, occ=occ(k) if occ else None, own=own))
    F.put(name, L, size, **more); MODELS[name] = L; print('  %.0f s' % (time.time() - T0), flush=True)
rig = lambda l: Part().add(B.basket(l), B.burner(l)); inside = lambda l: B.basket(1)
put('rig', rig, 2.1, far=.22)
put('gear', B.gear, 2.1, far=.10, lods=2, occ=inside)
for k, n in enumerate(('pilot', 'lady', 'man', 'child')): put(n, lambda l, k=k: B.person(k, l), 1.05, far=.20, sh=[round(float(v), 4) for v in B.SH], el=[round(float(v), 4) for v in B.EL])
put('dog', B.dog, 1.05, far=.20)
try:
    import ships as S; S.put_all(put, Part)
except ImportError as e: print('no ships yet', e)
if arg.get('look'): import look; look.pictures(MODELS, arg['look'], arg)
if not arg.get('look') and not only: F.write(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../rooms/airship-things.bin'))
