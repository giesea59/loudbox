"""python bar_export.py geo|light|round|tex|probes|pics …   the bar -> town/roam/bar*. Then node lines.js bar.bin, node less.js bar.bin, node squeeze.js bar.bin"""
import numpy as np, sys, os, json, gzip, math, struct, pickle; H_ = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H_); from PIL import Image
sys.argv, args = [sys.argv[0], 'none'], sys.argv[1:]; import bar_bake as B; from bar_bake import ROOM; from kit import MATS
T = H_ + '/../../town/roam/'; OUT = B.OUT; LTOP, LPOW = 24., 2.6; RTOP, RPOW = 40., 2.6; ORIG = 14   # the city's pictures of what is all round count on as many places as the lane has
def zone(c):
    x, y, z = c
    if y < .32: return 'laneF' + ('u' if z > 3.05 else 'd')
    if y > 16.45: return 'laneH'
    if z > 3.3: return 'laneU' + str(int(y // 6))
    if x < -3.35 and 3 < y < 11.3: return 'laneB' + str(int((y - 3) // 2.8))
    return 'laneR' + str(int(max(0, y) // 4.2)) + ('a' if x < .8 else 'b')
zone = getattr(B.bar, 'zone', zone); KIND = dict(njuke=40, nred=41, nblue=42)
def chairs(F, N):   # they can be knocked over: each its own piece, with the way it faces
    C = [np.array(f[0]).mean(0) for f in F]; w = MATS.index('walnut'); out = {}; N['chairAt'] = []
    for k, (x, y) in enumerate(N['chairs']):
        L = [i for i, f in enumerate(F) if f[4] == w and f[6] == 'still' and math.hypot(C[i][0] - x, C[i][1] - y) < .30 and np.array(f[0])[:, 2].max() < .94]; b = np.mean([C[i] for i in L if C[i][2] > .86], 0); N['chairAt'].append([x, y, math.atan2(y - b[1], x - b[0])]); out.update({i: f'chair{k}' for i in L}); print(' chair', k, len(L), N['chairAt'][-1])
    return out
def beers(F, I, lm):   # one sees a glass's outside only, so what is in it is painted on it: beer up to its level, foam, clear glass above
    fl, pl = MATS.index('flask'), MATS.index('plain'); block = []; n0 = len(F); same = lambda c, d: all(abs(a - b) < .004 for a, b in zip(c[:3], d)); add = []
    def clip(P, z0, z1):   # P: points with everything they carry; what lies between two heights
        for lim, s in ((z0, 1), (z1, -1)):
            Q = []
            for a, b in zip(P, np.roll(P, -1, 0)):
                da, db = (a[2] - lim) * s, (b[2] - lim) * s
                if da >= 0: Q.append(a)
                if (da > 0) != (db > 0) and da != db: Q.append(a + (b - a) * da / (da - db))
            P = np.array(Q)
            if len(P) < 3: return None
        return P
    i = 0
    while i < n0:
        if F[i][4] == fl and same(F[i][3], (.93, .95, .95)):
            j = i
            while j < n0 and F[j][4] == fl and same(F[j][3], (.93, .95, .95)): j += 1
            if j < n0 and F[j][4] == fl and F[j][3][0] > F[j][3][2] * 6:
                k = j
                while k < n0 and F[k][4] == fl and F[k][3] == F[j][3]: k += 1
                am = np.concatenate([np.asarray(F[q][0]) for q in range(j, k)]); h = am[:, 2].max(); ax = (am[:, :2].min(0) + am[:, :2].max(0)) / 2; cl = [q for q in range(i, j) if np.hypot(*(np.asarray(F[q][0])[:, :2] - ax).T).max() < .06]; foam = .013 if F[k][4] == pl else 0
                for q in cl:
                    w, nn, uv, col, mi, big, grp, *r = F[q]; w = np.asarray(w); c = w.mean(0)
                    if (np.asarray(nn).mean(0)[:2] @ (c[:2] - ax)) <= 0 and np.asarray(nn).mean(0)[2] > -.5: continue
                    P = np.hstack([w, nn, uv]); parts = [(clip(P, -9, h), (.62, .27, .045, .30), fl), (clip(P, h, h + foam), (.82, .74, .58, .8), pl) if foam else (None, 0, 0), (clip(P, h + foam, 99), col, mi)]; parts = [p for p in parts if p[0] is not None]
                    for t, (p, c_, m_) in enumerate(parts):
                        e = (p[:, :3], p[:, 3:6], p[:, 6:], c_, m_, big, grp, *r); l_ = np.repeat(np.asarray(lm[q])[:1], len(p), 0)
                        if t == 0: F[q] = e; lm[q] = l_
                        else: F.append(e); lm[len(F) - 1] = l_; add.append(len(F) - 1)
            i = j
        else: i += 1
    print(' glasses filled', len(add)); return list(I) + add
def geo():
    F, I, L, N, bk, dr, H, P, fine = B.lay(); gl_ = MATS.index('glow')
    if ROOM == 'station': F = [(*f[:6], 'nred' if tuple(np.round(f[3][:3], 2)) == (1., .05, .02) else 'nblue', *f[7:]) if f[4] == gl_ and f[6] == 'still' and tuple(np.round(f[3][:3], 2)) in ((1., .05, .02), (.95, .62, .25)) else f for f in F]   # the lamps for a power cut, and the radio's dials, are switched by themselves
    DOTS = min(16, 65535 // max(4096, H)); lm = dict(zip(I, dr)); I = beers(F, I, lm); G = {}; m_ = [q not in ('pic', 'shade', 'glow', 'glass', 'screen') for q in MATS]; CH = chairs(F, N)
    for i in I: f = F[i]; m = MATS[f[4]]; g = CH.get(i, f[6]); c = f[0].mean(0); mv = g != 'still' and g not in KIND; k = ('glass:' + (g if mv else zone(c))) if m == 'glass' else 'move:' + g if mv else 'still:' + zone(c) + ('~' if m == 'flask' else ''); G.setdefault(k, []).append(i)
    blob = b''; parts = []; nt = nv = 0
    for k, I_ in sorted(G.items()):
        P, N_, U, UL, C, M, X = [], [], [], [], [], [], []; b = 0
        for i in I_:
            w, nn, uv, col, mi, big, grp = F[i][:7]; m = len(w); uv = np.asarray(uv, float); uv = uv - np.floor(uv.min(0)) if m_[mi] else uv; P.append(w); N_.append(nn); U.append(uv); UL.append(lm[i]); c = np.array(col, float); C.append(c if c.ndim == 2 else np.repeat(c[None], m, 0)); M.append(np.repeat([[mi, KIND.get(grp, 0)]], m, 0)); X.extend((b, b + j - 1, b + j) for j in range(2, m)); b += m
        P, N_, U, UL, C, M = map(np.concatenate, (P, N_, U, UL, C, M)); l0, h0 = P.min(0) - 1e-4, P.max(0) + 1e-4; n = len(P); ptr = len(blob); rec = np.zeros(n, dtype=[('p', '<u2', 3), ('m', 'u1', 2), ('n', 'i1', 4), ('u', '<f2', 2), ('l', '<u2', 2), ('c', 'u1', 4)]); rec['p'] = np.round((P - l0) / (h0 - l0) * 65535); rec['m'] = M; rec['n'][:, :3] = np.round(N_ * 127); rec['u'] = U; rec['l'] = np.clip(np.round(UL * DOTS), 0, 65535); rec['c'] = np.round(np.clip(C, 0, 1) ** np.array([1 / 2.2] * 3 + [1]) * 255); gl = M[:, 0] == MATS.index('glow'); rec['c'][gl, 3] = np.round(np.clip(C[gl, 3], 0, 2) * 127.5); ix = np.array(X, np.uint32).ravel()
        _, first, inv = np.unique(rec.view('V24').ravel(), return_index=True, return_inverse=True); o = np.argsort(first); to = np.empty(len(o), np.uint32); to[o] = np.arange(len(o), dtype=np.uint32); ix = to[inv.ravel()][ix].reshape(-1, 3); ix = ix[(ix[:, 0] != ix[:, 1]) & (ix[:, 1] != ix[:, 2]) & (ix[:, 0] != ix[:, 2])].astype(np.uint32).ravel(); rec = rec[first[o]]; n = len(rec); blob += rec.tobytes(); ip = len(blob); blob += ix.tobytes(); parts.append(dict(k=k, v=ptr, vn=n, i=ip, n=len(ix), lo=l0.tolist(), hi=h0.tolist())); nv += n; nt += len(ix) // 3
    R = [list(p) for p in B.ROUND]; R += [R[0]] * (ORIG - len(R)); la = [dict(p=[round(x, 3) for x in l['p']], c=l['c'], w=round(l['w'], 3), r=l['r']) for l in L['']]
    head = json.dumps(dict(mats=MATS, map=[4096, H], dots=DOTS, parts=parts, lamps=la, glows={k: [dict(p=[round(x, 3) for x in l['p']], w=round(l['w'], 3)) for l in v] for k, v in L.items() if k and k != 'sky'}, note=N, hands=[], swing=[], hang={}, fan=[], drums=[], shops=[], track=[], paint=[], vu=[], cover=[], top=[LTOP, LPOW, RTOP, RPOW], round=R), separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4); out = b'ROAM' + struct.pack('<I', len(head)) + head + blob; f = T + ROOM + '.bin'; open(f, 'wb').write(gzip.compress(out, 6)); print('corners', nv, 'triangles', nt, 'raw', round(len(out) / 1e6, 1), 'packed', round(os.path.getsize(f) / 1e6, 2), 'parts', len(parts)); [print(' ', p['k'], p['n'] // 3) for p in sorted(parts, key=lambda p: -p['n'])[:12]]
def light(q=88):
    H, P, fine = B.lay()[6:]
    for k in range(5):
        f = f'{OUT}/d{k}.npy'
        if not os.path.exists(f): f = f'{OUT}/l{k}.npy'
        if not os.path.exists(f): print('no', k); continue
        a = np.load(f).astype(np.float32); c = (np.clip(a / LTOP, 0, 1) ** (1 / LPOW) * 255 + .5).astype(np.uint8); Image.fromarray(c).save(f'{T}{ROOM}-light{k}.webp', quality=q, method=4, use_sharp_yuv=True); Image.fromarray(c[fine:]).save(f'{T}{ROOM}-light{k}-fine.webp', lossless=True, quality=60, method=3); print(f[-7:], [round(os.path.getsize(f'{T}{ROOM}-light{k}{x}.webp') / 1e6, 2) for x in ('', '-fine')], flush=True)
def round_():
    L = [(np.clip(np.load(f'{OUT}/r{n}.npy')[::-1] / RTOP, 0, 1) ** (1 / RPOW) * 255 + .5).astype(np.uint8) for n in range(len(B.ROUND))]; Image.fromarray(np.concatenate(L)).save(T + ROOM + '-round.webp', quality=90, method=6); print('round', len(L), os.path.getsize(T + ROOM + '-round.webp') / 1e6)
def tex(q=86):
    for n in ('bartop', 'walnut', 'boards', 'leather', 'felt', 'tin', 'hexa', 'stucco'): c = Image.open(f'{H_}/tex/{n}_c.png').convert('RGB'); m = np.asarray(Image.open(f'{H_}/tex/{n}_n.png')); r = np.asarray(Image.open(f'{H_}/tex/{n}_r.png').convert('L')); c.save(f'{T}{n}.webp', quality=q, method=5); Image.fromarray(np.dstack([m[..., 0], m[..., 1], r])).save(f'{T}{n}-n.webp', quality=q - 1, method=5, use_sharp_yuv=True); print(n, os.path.getsize(f'{T}{n}.webp') / 1e6, os.path.getsize(f'{T}{n}-n.webp') / 1e6, flush=True)
def pics(): Image.open(H_ + f'/tex/{ROOM}-pics.png').convert('RGB').save(T + ROOM + '-pics.webp', quality=88, method=5); print('pics', os.path.getsize(T + ROOM + '-pics.webp') / 1e6)
def probes():   # light in the air: base in colour, then the six that come and go; six sides each
    p = np.load(OUT + '/probes.npz'); a = np.concatenate([p['b'], p['s'], p['t']], -1); c = (np.clip(a / LTOP, 0, 1) ** (1 / LPOW) * 255 + .5).astype(np.uint8); h = json.dumps(dict(x=p['X'].tolist(), y=p['Y'].tolist(), z=p['Z'].tolist(), top=LTOP, pow=LPOW)).encode(); h += b' ' * (-len(h) % 4); f = T + ROOM + '-air.bin'; open(f, 'wb').write(gzip.compress(b'ROAM' + struct.pack('<I', len(h)) + h + c.tobytes(), 9)); print('air', c.shape, os.path.getsize(f) / 1e6)
if __name__ == '__main__': [dict(geo=geo, light=light, round=round_, tex=tex, pics=pics, probes=probes)[a]() for a in args]
