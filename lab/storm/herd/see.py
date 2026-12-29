"""look at the sculpture as grey clay: python see.py cow -> look.png (numpy only, light from the left and above)"""
import sys, time, numpy as np
from PIL import Image
import body, mesh
def render(P, Q, col=None, W=1500, H=900, yaw=90, pitch=5, at=(0, .1, .72), sc=480, K=6):
    T = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]) if Q.shape[1] == 4 else Q; y, p = np.radians(yaw), np.radians(pitch); q = P - np.array(at); X = q[:, 0] * np.cos(y) + q[:, 1] * np.sin(y); Y = -q[:, 0] * np.sin(y) + q[:, 1] * np.cos(y); sx = W / 2 + X * sc; sy = H / 2 - (q[:, 2] * np.cos(p) + Y * np.sin(p)) * sc; dz = Y * np.cos(p) - q[:, 2] * np.sin(p)
    A, B, C = [np.stack([sx, sy, dz], 1)[T[:, i]] for i in range(3)]; n = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); vn = np.zeros_like(P)
    for i in range(3): np.add.at(vn, T[:, i], n)
    vn /= np.maximum(np.linalg.norm(vn, axis=1), 1e-12)[:, None]; zb = np.full(W * H, 1e9); img = np.zeros((W * H, 3));    # splat: every triangle is small, sample it K x K
    us = [(i / K, j / K) for i in range(K + 1) for j in range(K + 1 - i)]
    for u, v in us:
        R = A * (1 - u - v) + B * u + C * v; ix = np.round(R[:, 0]).astype(int); iy = np.round(R[:, 1]).astype(int); ok = (ix >= 0) & (ix < W) & (iy >= 0) & (iy < H); k = iy[ok] * W + ix[ok]; z = R[ok, 2]; np.minimum.at(zb, k, z); w = z <= zb[k] + 1e-9; N = (vn[T[:, 0]] * (1 - u - v) + vn[T[:, 1]] * u + vn[T[:, 2]] * v)[ok][w]; img[k[w]] = N
    has = zb < 1e8; N = img; l = np.linalg.norm(N, axis=1); N = N / np.maximum(l, 1e-9)[:, None]; d = np.array([-np.cos(y) * .55 + np.sin(y) * .45, -np.sin(y) * .55 - np.cos(y) * .45, .70]); d /= np.linalg.norm(d); li = np.clip(N @ d, 0, 1) * .85 + .16 + .14 * N[:, 2]; c = np.where(has[:, None], np.clip(li, 0, 1)[:, None] * np.array([.80, .70, .62]), np.array([.33, .36, .40])); im = Image.fromarray((np.clip(c, 0, 1).reshape(H, W, 3)**(1 / 2.0) * 255).astype(np.uint8)); return im
if __name__ == '__main__':
    if sys.argv[1:2] == ['head']:
        kind = (sys.argv[2:] + ['cow'])[0]; B = body.build(kind); f = lambda x, y, z: np.minimum(B.f(x, y, z), B.eyeball(np.abs(x), y, z)); P, Q = mesh.nets(f, (-.34, .92, .92), (.34, 1.5, 1.56), .004); I = Image.new('RGB', (2100, 1400))
        for i, (yw, pt) in enumerate([(90, 3), (130, 6), (178, 6), (178, -25), (60, 8), (150, 35)]): I.paste(render(P, Q, yaw=yw, pitch=pt, W=700, H=700, sc=1250, K=5, at=(0, 1.2, 1.24)), (i % 3 * 700, i // 3 * 700))
        I.save('head.png'); sys.exit()
    kind = sys.argv[1] if len(sys.argv) > 1 else 'cow'; h = float(sys.argv[2]) if len(sys.argv) > 2 else .008; t0 = time.time(); B = body.build(kind); f = lambda x, y, z: np.minimum(B.f(x, y, z), B.eyeball(np.abs(x), y, z)); P, Q = mesh.nets(f, (-.42, -1.02, -.02), (.42, 1.52, 1.56), h); print(len(P), round(time.time() - t0, 1), 's'); np.savez('clay.npz', P=P, Q=Q)
    I = Image.new('RGB', (2400, 1500)); vs = [((0, 0), dict(yaw=90, pitch=4, W=1200, H=800, sc=430, at=(0, .2, .74))), ((1200, 0), dict(yaw=128, pitch=9, W=1200, H=800, sc=430, at=(0, .2, .74))), ((0, 800), dict(yaw=178, pitch=5, W=560, H=700, sc=430, at=(0, .2, .74))), ((560, 800), dict(yaw=2, pitch=5, W=560, H=700, sc=430, at=(0, .2, .74))), ((1120, 800), dict(yaw=145, pitch=5, W=640, H=700, sc=1150, K=12, at=(0, 1.2, 1.26))), ((1760, 800), dict(yaw=90, pitch=2, W=640, H=700, sc=1150, K=12, at=(0, 1.2, 1.26)))]
    for o, k in vs: I.paste(render(P, Q, **k), o)
    I.save('look.png'); print(round(time.time() - t0, 1), 's')
