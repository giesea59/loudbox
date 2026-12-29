"""does a stranger say "cow"? the head as a black shape and as clay, from the side, the front and from behind at an angle: python sil.py [cow bull calf] -> work/sil-<kind>.png"""
import sys, numpy as np, body, mesh, shape
from PIL import Image
from see import render
def one(kind, h=.0055):
    B = body.build(kind); f = lambda x, y, z: np.minimum(B.f(x, y, z), B.eyeball(np.abs(x), y, z)); P, Q = mesh.nets(f, (-.42, .30, .50), (.42, 1.56, 1.56), h); P = shape.warp(kind, P); s = {'cow': 1, 'bull': 1.17, 'calf': .635}[kind]; I = Image.new('RGB', (2100, 1400), 'white'); c = P[P[:, 1] > .9 * s].mean(0); at = (0, 1.08 * s if kind != 'calf' else .95 * s, 1.14 * s if kind != 'calf' else 1.08 * s)
    for i, (yw, pt) in enumerate([(90, 2), (178, 4), (50, 10)]):
        C = render(P, Q, yaw=yw, pitch=pt, W=700, H=700, sc=860 / s, K=5, at=at); I.paste(C, (i * 700, 700)); a = np.asarray(C).astype(int); bg = a[0, 350]; m = np.abs(a - bg).sum(2) > 6; I.paste(Image.fromarray(np.where(m[..., None], 0, 235).repeat(3, 2).astype(np.uint8)), (i * 700, 0))
    I.save('work/sil-%s.png' % kind)
if __name__ == '__main__':
    for k in sys.argv[1:] or ['cow', 'bull', 'calf']: one(k)
