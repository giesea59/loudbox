"""the head from near, as clay: python near.py kind [h] -> work/near.png"""
import sys, numpy as np, body, mesh, shape
from PIL import Image
from see import render
kind = (sys.argv[1:] + ['cow'])[0]; h = float((sys.argv[2:] + ['.0035'])[0]); s = {'cow': 1, 'bull': 1.17, 'calf': .635}[kind]
B = body.build(kind); f = lambda x, y, z: np.minimum(B.f(x, y, z), B.eyeball(np.abs(x), y, z)); P, Q = mesh.nets(f, (-.36, .95, .85), (.36, 1.52, 1.48), h); P = shape.warp(kind, P); c = (P.max(0) + P.min(0)) / 2; I = Image.new('RGB', (2400, 1600))
for i, (yw, pt) in enumerate([(90, 2), (120, 6), (178, 4), (178, -28), (55, 10), (150, 32)]): I.paste(render(P, Q, yaw=yw, pitch=pt, W=800, H=800, sc=1350 / s, K=5, at=c), (i % 3 * 800, i // 3 * 800))
I.save('work/near.png')
