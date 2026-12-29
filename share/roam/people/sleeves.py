"""python people/sleeves.py <from> <to>: the tram driver's jacket. The cuffs go with the forearm instead of bending with the hand (every second point of their rim did, which folded the cloth into a zigzag of light and dark), and the upper arm loses the width it has when a jacket is made with its arms held out"""
import gzip, struct, json, numpy as np, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from back import read
A, B = sys.argv[1:3]; p = read(A)['driver']; r = p['r'].copy(); P = p['P'].copy(); q = p['q']; cl = (r['e'][:, 3] == p['h']['kinds']['cloth']) & (P[:, 2] > .9); W, I = r['w'].astype(int), r['b'].astype(int)
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
for s, fore, hand in ((-1, 13, range(14, 30)), (1, 36, range(37, 53))):
    x = P[:, 0] * s; m = cl & (x > .46); n = 0
    for i in np.where(m)[0]:
        h = np.isin(I[i], hand) & (W[i] > 0)
        if not h.any(): continue
        t = W[i][h].sum(); keep = .12; W[i][h] = np.round(W[i][h] * keep); j = np.where((I[i] == fore))[0]; j = j[0] if len(j) else int(np.where(h)[0][0])
        if I[i][j] != fore: W[i][j] = 0; I[i][j] = fore
        W[i][j] += 255 - W[i].sum(); n += 1
    e = cl & (x > .16) & (x < .46); xs = np.linspace(.20, .42, 9); C = np.array([(lambda k: (P[k].min(0) + P[k].max(0)) / 2)(cl & (np.abs(x - a) < .025)) for a in xs]); c0 = C[:3].mean(0); c1 = C[-3:].mean(0); d = (c1 - c0) / np.linalg.norm(c1 - c0); v = P[e] - c0; al = v @ d; per = v - al[:, None] * d; xa = np.abs(c0[0] + al * d[0]); f = 1 - .30 * sm(.165, .245, xa) * (1 - .80 * sm(.31, .45, xa)); P[e] = c0 + al[:, None] * d + per * f[:, None]; g = cl & (x > .10) & (x < .30) & (P[:, 2] > 1.2); xg = x[g]; k = 1 - .26 * sm(.105, .165, xg) * (1 - sm(.19, .29, xg)); P[g, 1] = c0[1] + (P[g, 1] - c0[1]) * k; print('shoulder', g.sum(), 'depth of the arm by x', [(round(float(a), 2), round(float(np.ptp(P[cl & (np.abs(x - a) < .02) & (P[:, 2] > 1.2)][:, 1])), 3)) for a in np.arange(.12, .44, .04)]); print('side', s, 'cuff points', n, 'sleeve points', e.sum())
r['w'] = W; r['b'] = I; lo, hi = np.array(q['lo']), np.array(q['hi']); r['p'] = np.round((P - lo) / (hi - lo) * 65535)
b = bytearray(gzip.open(A).read()); n = struct.unpack('<I', b[4:8])[0]; h = json.loads(bytes(b[8:8 + n])); o = 8 + n; w = next(x for x in h['who'] if x['n'] == 'driver'); assert not w.get('sleeves'), 'done already'; w['sleeves'] = 1; a = o + w['v']; d = r.tobytes(); b[a:a + len(d)] = d
t = json.dumps(h, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4); open(B, 'wb').write(gzip.compress(bytes(b[:4]) + struct.pack('<I', len(t)) + t + bytes(b[o:]), 9)); print('sleeves done')
