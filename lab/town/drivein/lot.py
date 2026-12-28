# lot.py <the crane's photograph> <out folder> : the car park from above. The camera looked a little down, so the screen's sides lean; the picture is laid straight until the screen is a true rectangle (as the seat's is),
# the white screen is taken out, small letters are rubbed off. Prints where the screen stands and where the horizon is: town/drivein.js needs both (LOTSCR, LOTHZ).
import sys, os, numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); src, out = sys.argv[1:3]; W, H = 2496, 1664; im = Image.open(src).convert('RGB'); a = np.asarray(im, np.float32); h, w = a.shape[:2]; g = a.mean(2)
def side(y): i = np.where(g[y, w // 4:3 * w // 4] > 225)[0]; return w // 4 + i[0], w // 4 + i[-1] + 1
def run(col): i = np.where(col > 225)[0]; n = np.where(np.diff(i) > 1)[0]; return i[0], (i[n[0]] if len(n) else i[-1]) + 1      # the first white stretch
top, bot = run(g[:, w // 2]); Y = np.arange(top + 20, bot - 20, 8); L = np.array([side(y) for y in Y]); pl = np.polyfit(Y, L[:, 0], 1); pr = np.polyfit(Y, L[:, 1], 1)
def edge(x, lo): return run(g[top - 20:, x])[0 if lo else 1] + top - 20
X = np.arange(int(pl[1] + pl[0] * bot) + 40, int(pr[1] + pr[0] * bot) - 40, 8); pt = np.polyfit(X, [edge(x, 1) for x in X], 1); pb = np.polyfit(X, [edge(x, 0) for x in X], 1)
def cross(v, u): y = (u[1] + u[0] * v[1]) / (1 - u[0] * v[0]); return v[1] + v[0] * y, y      # x = v(y), y = u(x)
P = [cross(pl, pt), cross(pr, pt), cross(pr, pb), cross(pl, pb)]; print('corners of the screen', [(round(x, 1), round(y, 1)) for x, y in P])
k = W / w; cx = np.mean([p[0] for p in P]) * k; sw = (P[1][0] - P[0][0] + P[2][0] - P[3][0]) / 2 * k; sh = sw * 822 / 1463; y1 = (P[2][1] + P[3][1]) / 2 * k; S = [W / 2 - sw / 2, y1 - sh, sw, sh]; Q = [(S[0], S[1]), (S[0] + sw, S[1]), (S[0] + sw, S[1] + sh), (S[0], S[1] + sh)]
A = []; b = []
for (x, y), (u, v) in zip(Q, P): A += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]; b += [u, v]
M = np.append(np.linalg.solve(A, b), 1).reshape(3, 3); yy, xx = np.mgrid[0:H, 0:W].astype(np.float64); d = M[2, 0] * xx + M[2, 1] * yy + 1; u = (M[0, 0] * xx + M[0, 1] * yy + M[0, 2]) / d; v = (M[1, 0] * xx + M[1, 1] * yy + M[1, 2]) / d; print('outside the photograph:', round(float(((u < 0) | (u > w - 1) | (v < 0) | (v > h - 1)).mean() * 100), 2), '% of the picture; the top corners reach', u[0, 0].round(), u[0, -1].round(), 'the bottom ones', u[-1, 0].round(), u[-1, -1].round(), v[-1, 0].round())
pad = 260; e = np.pad(a, ((pad, pad), (pad, pad), (0, 0)), mode='reflect'); U = np.clip(u + pad, 0, e.shape[1] - 2); V = np.clip(v + pad, 0, e.shape[0] - 2); x0 = U.astype(int); y0 = V.astype(int); fx = (U - x0)[..., None]; fy = (V - y0)[..., None]; r = (e[y0, x0] * (1 - fx) + e[y0, x0 + 1] * fx) * (1 - fy) + (e[y0 + 1, x0] * (1 - fx) + e[y0 + 1, x0 + 1] * fx) * fy
# letters: boxes in the finished picture, given on the command line as x0,y0,x1,y1
from letters import fill
for q in sys.argv[3:]: fill(r, *map(int, q.split(',')))
i = [int(round(t)) for t in S]; f = r[i[1] - 12:i[1] - 6, i[0]:i[0] + i[2]].mean((0, 1)); r[i[1] - 3:i[1] + i[3] + 3, i[0] - 3:i[0] + i[2] + 3] = f
Image.fromarray(np.uint8(np.clip(r + .5, 0, 255))).save(os.path.join(out, 'lot.webp'), quality=92, method=6, use_sharp_yuv=True); Image.fromarray(np.uint8(np.clip(r + .5, 0, 255))).save(sys.argv[1] + '.flat.png')
hz = 581 * w / 2337; ph = np.linalg.inv(M) @ np.array([w * .15, hz, 1]); print('LOTSCR', i, 'horizon', round(ph[1] / ph[2]), os.path.getsize(os.path.join(out, 'lot.webp')))
