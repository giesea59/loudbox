"""python people/ease.py <from> <to>: takes the stiffness out of the man at the stop. One leg out, one drawn in with its toes tapping to something only he hears, his weight over to one side and onto the umbrella; he breathes.
   Works on the shipped people file alone (whoever has the avatars does the same in crown.py)"""
import gzip, struct, json, math, numpy as np, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from back import read, mats
A, Bf = sys.argv[1:3]; P = read(A); p = P['waits']; q = p['q']; S = p['S'].copy(); xs = q['xs']; N, NB = S.shape[:2]; X = S[..., 4:] * xs; Q = S[..., :4] / np.linalg.norm(S[..., :4], axis=2, keepdims=True); L = q['L']
UPPER, LL, RL, UMB = [*range(1, 30), *range(34, 53)], [30, 31, 32, 33], [53, 54, 55, 56], 57
def quat(ax, a): a = math.radians(a) / 2; return np.array([*(np.asarray(ax, float) / np.linalg.norm(ax) * math.sin(a)), math.cos(a)])
def mul(a, b): x, y, z, w = a; X_, Y_, Z_, W_ = b; return np.array([w * X_ + x * W_ + y * Z_ - z * Y_, w * Y_ - x * Z_ + y * W_ + z * X_, w * Z_ + x * Y_ - y * X_ + z * W_, w * W_ - x * X_ - y * Y_ - z * Z_])
def rot(r): return mats(r[None])[0]
def joint(k, a, b, guess):   # the place two bones share, as it stands now
    Ma, Mb = mats(Q[k, [a, b]]); d = Ma - Mb; e = X[k, b] - X[k, a]; g = np.asarray(guess, float); c = np.linalg.lstsq(np.vstack([d, .02 * np.eye(3)]), np.concatenate([e, .02 * g]), rcond=None)[0]; return (Ma @ c + X[k, a] + Mb @ c + X[k, b]) / 2
def turn(k, I, r, c):
    M = rot(r)
    for i in I: Q[k, i] = mul(r, Q[k, i]); X[k, i] = M @ (X[k, i] - c) + c
def at(k, i, v): return mats(Q[k, [i]])[0] @ np.asarray(v, float) + X[k, i]
def key(ks, t):
    for (a, x), (b, y) in zip(ks, ks[1:]):
        if a <= t <= b: s = (t - a) / max(1e-9, b - a); return x + (y - x) * s * s * (3 - 2 * s)
    return ks[-1][1]
FLOOR = min(at(0, 32, (-.13, -.03, .0))[2], at(0, 55, (.13, -.03, .0))[2]); TIP = np.array([.055, .475, .115]); lie = lambda k, a, b, u, v: (lambda d: math.degrees(math.atan2(d[2], math.hypot(d[0], d[1]))))(at(k, b, v) - at(k, a, u)); FL_, FR_ = lie(0, 32, 33, (-.13, -.05, 0), (-.17, .16, 0)), lie(0, 55, 56, (.13, -.05, 0), (.17, .16, 0))   # how a foot lies that is flat
for k in range(N):
    t = k / N * L; hip = joint(k, 0, 1, (0, 0, .98)); hl, hr = joint(k, 0, 30, (-.09, 0, .92)), joint(k, 0, 53, (.09, 0, .92))
    # his weight to one side, onto the umbrella
    h0 = at(k, UMB, (.055, .42, .965)); r = mul(quat((0, 1, 0), 4.5 + 1.0 * math.sin(2 * math.pi * t / L)), mul(quat((1, 0, 0), -5.5 - .7 * math.sin(2 * math.pi * t / (L / 4))), quat((0, 0, 1), 5.))); turn(k, UPPER, r, hip); h1 = rot(r) @ (h0 - hip) + hip; a, b = h0 - TIP, h1 - TIP; ax = np.cross(a, b); an = math.degrees(math.asin(min(1, np.linalg.norm(ax) / np.linalg.norm(a) / np.linalg.norm(b)))); u = quat(ax, an); turn(k, [UMB], u, TIP); s = h1 - (rot(u) @ (h0 - TIP) + TIP); X[k, UMB] += np.array([0, 0, 0]) ; [X[k].__setitem__(i, X[k, i] - s * 1.) for i in range(12, 30)]; [X[k].__setitem__(i, X[k, i] - s * 1.) for i in range(35, 53)]
    # one leg out, on its heel
    turn(k, LL, quat((0, 0, 1), 7), hl)
    for _ in range(3): kn = joint(k, 30, 31, (-.10, .0, .50))
    turn(k, [31, 32, 33], quat((1, 0, 0), 25), kn); heel = at(k, 32, (-.13, -.05, .0)); d = heel - hl; turn(k, LL, quat((1, 0, 0), math.degrees(math.atan2(FLOOR - heel[2], d[1]))), hl); an_ = joint(k, 31, 32, (-.12, -.01, .09)); fl = at(k, 33, (-.17, .16, .0)) - at(k, 32, (-.13, -.05, .0)); turn(k, [32, 33], quat((1, 0, 0), 14 + FL_ - math.degrees(math.atan2(fl[2], math.hypot(fl[0], fl[1])))), an_); heel = at(k, 32, (-.13, -.05, .0)); turn(k, LL, quat((1, 0, 0), math.degrees(math.atan2(FLOOR - heel[2], (heel - hl)[1]))), hl)
    # the other drawn in; its toes tap for a while, rest, tap again
    turn(k, RL, quat((0, 0, 1), -9), hr); kn = joint(k, 53, 54, (.10, .0, .50)); turn(k, [54, 55, 56], quat((1, 0, 0), -9), kn); an_ = joint(k, 54, 55, (.12, -.01, .09)); fl = at(k, 56, (.17, .16, .0)) - at(k, 55, (.13, -.05, .0)); on = key([(0, 1), (5.0, 1), (5.6, 0), (11.2, 0), (11.8, 1), (18, 1)], t); tap = on * 11 * max(0, math.sin(2 * math.pi * t / .6)) ** .8; turn(k, [55, 56], quat((1, 0, 0), tap + FR_ - math.degrees(math.atan2(fl[2], math.hypot(fl[0], fl[1])))), an_); heel = at(k, 55, (.13, -.05, .0)); turn(k, RL, quat((1, 0, 0), math.degrees(math.atan2(FLOOR + .022 - heel[2], (heel - hr)[1]))), hr)
top = float(np.abs(X).max()); nx = max(xs, top * 1.001); R = np.concatenate([Q, X / nx], 2)
for k in range(1, N): f = (R[k, :, :4] * R[k - 1, :, :4]).sum(1) < 0; R[k, f, :4] *= -1
b = bytearray(gzip.open(A).read()); n = struct.unpack('<I', b[4:8])[0]; h = json.loads(bytes(b[8:8 + n])); o = 8 + n; w = next(x for x in h['who'] if x['n'] == 'waits'); w['xs'] = nx; w['at'][2] = -.013; a = o + w['c']; d = np.round(R * 32767).astype('<i2').tobytes(); b[a:a + len(d)] = d; t = json.dumps(h, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4); open(Bf, 'wb').write(gzip.compress(bytes(b[:4]) + struct.pack('<I', len(t)) + t + bytes(b[o:]), 9)); print('eased', N, 'steps; furthest', round(top, 2), 'was', round(xs, 2), 'floor', round(FLOOR, 3))
