"""python people/hair.py <file> <name …>: lifts the cards of somebody's hair off the head they lie on. The heads were made rounder than the avatars' (crowd.py finer), the cards were not, and the scalp came through them in shreds"""
import gzip, struct, json, numpy as np, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from back import read, APP
f = APP + sys.argv[1]; b = bytearray(gzip.open(f).read()); n = struct.unpack('<I', b[4:8])[0]; h = json.loads(bytes(b[8:8 + n])); o = 8 + n; P = read(f); K = h['kinds']; UP = .0052
for q in h['who']:
    if q['n'] not in sys.argv[2:]: continue
    p = P[q['n']]; X = p['r']['e'][:, 3]; hr, hd = np.nonzero(X == K['hair'])[0], np.nonzero(X == K['head'])[0]; V = p['P'].copy(); D = ((V[hr][:, None] - V[hd][None]) ** 2).sum(2); j = D.argsort(1)[:, :6]; N = p['N'][hd][j].mean(1); N /= np.linalg.norm(N, axis=1, keepdims=True); s = ((V[hr] - V[hd][j[:, 0]]) * p['N'][hd][j[:, 0]]).sum(1); V[hr] += N * np.maximum(0, UP - np.maximum(s, 0))[:, None]
    lo, hi = V.min(0) - 1e-4, V.max(0) + 1e-4; r = np.round((V - lo) / (hi - lo) * 65535).astype('<u2'); a = np.frombuffer(b, np.uint8, q['vn'] * 32, o + q['v']).reshape(-1, 32).copy(); a[:, :6] = r.view(np.uint8).reshape(-1, 6); b[o + q['v']:o + q['v'] + a.size] = a.tobytes(); q['lo'], q['hi'] = lo.tolist(), hi.tolist(); print(q['n'], len(hr), 'points of hair lifted by up to', round(float((UP - np.maximum(s, 0)).max()) * 1000, 1), 'mm')
t = json.dumps(h, separators=(',', ':')).encode(); assert len(t) <= n + 4000; t += b' ' * (-len(t) % 4); open(f, 'wb').write(gzip.compress(bytes(b[:4]) + struct.pack('<I', len(t)) + t + bytes(b[o:]), 9)); print(os.path.getsize(f) / 1e6, 'MB')
