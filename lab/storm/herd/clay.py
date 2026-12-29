"""look at the three kinds as they are packed (work/kinds.npz), grey clay: python clay.py [kind] [head] -> clay.png"""
import sys, numpy as np
from PIL import Image
from see import render
Z = np.load('work/kinds.npz'); T = Z['T']; k = (sys.argv[1:] + ['bull'])[0]; P = Z[k].astype(float); M = P * (-1, 1, 1); Q = np.concatenate([P, M]); F = np.concatenate([T, T[:, ::-1] + len(P)]); h = 'head' in sys.argv
s = {'cow': 1, 'bull': 1.13, 'calf': .635}[k]; I = Image.new('RGB', (1800, 1400))
if h:
    for i, (yw, pt) in enumerate([(90, 3), (140, 6), (178, 6), (178, -30), (50, 8), (150, 35)]): I.paste(render(Q, F, yaw=yw, pitch=pt, W=600, H=700, sc=1050 / s, K=24, at=(0, 1.2 * s, 1.24 * s)), (i % 3 * 600, i // 3 * 700))
else:
    for o, a in (((0, 0), dict(yaw=90, pitch=3, W=1000, H=700)), ((1000, 0), dict(yaw=135, pitch=8, W=800, H=700)), ((0, 700), dict(yaw=178, pitch=4, W=600, H=700)), ((600, 700), dict(yaw=2, pitch=4, W=500, H=700)), ((1100, 700), dict(yaw=50, pitch=12, W=700, H=700))): I.paste(render(Q, F, sc=380 / s, K=22, at=(0, .2 * s, .78 * s), **a), o)
I.save('clay.png')
