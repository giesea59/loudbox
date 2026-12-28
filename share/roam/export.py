"""python export.py geo|light|round|tex   the lane -> files for the app, in ../loudbox/town/"""
import numpy as np, sys, os, json, gzip, math, struct
H_ = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H_); from PIL import Image; from kit import MATS, V
T = os.environ.get('LOUDBOX', '../../') + 'town/roam/'; os.makedirs(T, exist_ok=True); OUT, PRE = ('outs', 'street-') if os.environ.get('STREET') else ('out', ''); LTOP, LPOW = 24., 2.6; RTOP, RPOW = 40., 2.6
def geo():
    import lane, pack; K, L = pack.build(); F = K.F; st = [i for i, f in enumerate(F) if not pack.moving(f[6])]; bk, dr, H, *_ = pack.charts([F[i] for i in st], tidy=True, sheets=pack.sheets_(K)); DOTS = min(16, 65535 // max(4096, H)); lm = {i: d for i, d in zip(st, dr)}
    SH = pack.SH
    def zone(c):
        for i, (x0, x1, y0, y1) in enumerate(SH):
            if x0 < c[0] < x1 and y0 < c[1] < y1 and c[2] < 3.6: return f'shop{i}'
        if pack.ST: z = pack.zone(c); i = str(int(max(0, min(5, (c[0] + 27) // 9)))); return z + i + ('u' if z == 'lane' and c[2] > 4.6 else 'd' if z == 'lane' else 'S' if c[1] < -14 else 'N')
        if c[1] < -9.02: return 'crown'
        if abs(c[0]) > 4.34 or c[1] > 26.35: return 'rooms' + ('W' if c[0] < 0 else 'E') + str(int(max(0, min(2, c[1] // 9))))
        return 'lane' + str(int(max(0, min(2, c[1] // 9)))) + ('u' if c[2] > 4.6 else 'd')
    m_ = [q not in ('pic', 'shade', 'glow', 'glass') for q in MATS]   # a surface comes round again: whole steps can be taken off its places. A picture doesn't
    G = {}
    for i, f in enumerate(F):
        m = MATS[f[4]]; g = f[6]; c = f[0].mean(0); k = ('move:tramglass' if m == 'glass' else 'move:tram') if g == 'tram' else 'move:' + g if g[:4] in ('spin', 'pend', 'trai', 'hang', 'drum', 'tram') or g == 'fan' else ('glass:' if m == 'glass' else 'ground:' if m in ('setts', 'slab') else 'still:') + zone(c); G.setdefault(k, []).append(i)
    blob = b''; parts = []; lo, hi = np.array([-17., -25, -2]), np.array([17., 31, 14]); nv = nt = 0; KIND = dict(chase0=5, chase1=6, chase2=7, shade_band=1, shade_cat=2, shade_dance=3)
    for k, I in sorted(G.items()):
        P, N, U, UL, C, M, X = [], [], [], [], [], [], []; b = 0
        for i in I:
            w, nn, uv, col, mi, big, grp, _ = F[i]; m = len(w); uv = np.asarray(uv, float); uv = uv - np.floor(uv.min(0)) if m_[mi] else uv; w = w - np.array([pack.AWAY, 0, 0]) if grp == 'tram' else w; P.append(w); N.append(nn); U.append(uv); UL.append(lm[i] if i in lm else np.zeros((m, 2)) - 3); c = np.array(col, float); C.append(c if c.ndim == 2 else np.repeat(c[None], m, 0)); M.append(np.repeat([[mi, KIND.get(grp, 4 if grp == 'neon' else 0)]], m, 0)); X.extend((b, b + j - 1, b + j) for j in range(2, m)); b += m
        P, N, U, UL, C, M = map(np.concatenate, (P, N, U, UL, C, M)); own = pack.moving(k[5:]); l0, h0 = (P.min(0) - 1e-4, P.max(0) + 1e-4)
        U0 = np.floor(U.min(0)); n = len(P); ptr = len(blob); rec = np.zeros(n, dtype=[('p', '<u2', 3), ('m', 'u1', 2), ('n', 'i1', 4), ('u', '<f2', 2), ('l', '<u2', 2), ('c', 'u1', 4)])
        rec['p'] = np.round((P - l0) / (h0 - l0) * 65535); rec['m'] = M; rec['n'][:, :3] = np.round(N * 127); rec['u'] = U; rec['l'] = np.clip(np.round(UL * DOTS), 0, 65535); rec['c'] = np.round(np.clip(C, 0, 1) ** np.array([1 / 2.2] * 3 + [1]) * 255)
        # glow may be brighter than one: a goes up to 2
        gl = M[:, 0] == MATS.index('glow'); rec['c'][gl, 3] = np.round(np.clip(C[gl, 3], 0, 2) * 127.5); ix = np.array(X, np.uint32).ravel(); blob += rec.tobytes(); ip = len(blob); blob += ix.tobytes(); parts.append(dict(k=k, v=ptr, vn=n, i=ip, n=len(ix), lo=l0.tolist(), hi=h0.tolist())); nv += n; nt += len(ix) // 3
    head = json.dumps(dict(mats=MATS, map=[4096, H], dots=DOTS, parts=parts, lamps=[dict(p=[round(x, 3) for x in l['p']], c=l['c'], w=round(l['w'], 3), r=l['r']) for l in L], hands=lane.H, swing=lane.SWING, hang=lane.HANG, fan=lane.FAN, drums=lane.DRUM, shops=SH, track=lane.TRACK, vu=lane.VU, cover=lane.COVER, top=[LTOP, LPOW, RTOP, RPOW], round=json.loads(open(H_ + ('/round-street.json' if pack.ST else '/round.json')).read()) if os.path.exists(H_ + ('/round-street.json' if pack.ST else '/round.json')) else None), separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4); out = b'ROAM' + struct.pack('<I', len(head)) + head + blob; open(T + ('street.bin' if pack.ST else 'lane.bin'), 'wb').write(gzip.compress(out, 9)); print('corners', nv, 'triangles', nt, 'raw', len(out) / 1e6, 'packed', os.path.getsize(T + ('street.bin' if pack.ST else 'lane.bin')) / 1e6, 'parts', len(parts))
def fine(k, c, pos, wh):   # pieces a few dots high would take on the colour of whatever lies beside them when a picture is packed the usual way: those rows are kept exactly, in a file of their own (the street only)
    if not PRE: return
    y = min(y for i, (_, y) in pos.items() if not isinstance(i, tuple) and wh[i][1] <= 4); Image.fromarray(c[y:]).save(f'{T}{PRE}light{k}-fine.webp', lossless=True, quality=60, method=3); print('fine', k, len(c) - y, os.path.getsize(f'{T}{PRE}light{k}-fine.webp') / 1e6)
def light(q=88):
    import lane, pack; K, L = pack.build(); F = [f for f in K.F if not pack.moving(f[6])]; bk, dr, H, pos, wh, rect = pack.charts(F); W = pack.W; ID = np.zeros((H, W), np.int32)
    for n, (k, (x, y)) in enumerate(pos.items()): w, h = wh[k] if not isinstance(k, tuple) else rect[k][2:]; ID[y:y + h, x:x + w] = n + 1
    A = [np.maximum(np.load(f'{H_}/{OUT}/d{k}.npy').astype(np.float32), 0) for k in range(3)]; import knit; knit.knit(A, F, pos, wh, MATS)
    SH_ = pack.sheets_(K); q1 = pack.charts(F, tidy=True, sheets=SH_); pos1, H1, rect1 = q1[3], q1[2], q1[5]; B = [np.zeros((H1, W, 3), np.float32) for _ in A]   # the same pieces, laid out so that like lies by like
    for k, (x, y) in pos.items():
        if k in pos1: w, h = wh[k] if not isinstance(k, tuple) else rect[k][2:]; u, v = pos1[k]; [b.__setitem__((slice(v, v + h), slice(u, u + w)), a[y:y + h, x:x + w]) for a, b in zip(A, B)]
    # a curtain's strips are two dots wide in the dark, far too few to be without grain: each side of it gets one soft picture of its light
    own = {}; [own.setdefault(('sheet', *SH_[id(f)]), []).append(i) for i, f in enumerate(F) if id(f) in SH_ and i in pos]
    for k, I in own.items():
        lo, hi, w, h = rect1[k]; c = np.array([F[i][0].mean(0)[[k[3], 2]] for i in I]); M = np.array([[a[pos[i][1]:pos[i][1] + wh[i][1], pos[i][0]:pos[i][0] + wh[i][0]].mean((0, 1)) for a in A] for i in I]).reshape(len(I), 9); gx, gy = np.meshgrid(np.linspace(lo[1], hi[1], w), np.linspace(lo[0], hi[0], h)); G = np.stack([gy.ravel(), gx.ravel()], 1); med = np.median(M, 0); M = np.minimum(M, med * 6 + .01); g = np.exp(-((G[:, None] - c[None]) ** 2).sum(2) / (2 * .11 ** 2)) + 1e-9; S = (g @ M / g.sum(1, keepdims=True)).reshape(h, w, 3, 3); m_ = S.mean((0, 1, 2)); S = S * .6 + S.mean(-1, keepdims=True) * .4 * m_ / m_.mean(); u, v = pos1[k]; [b.__setitem__((slice(v, v + h), slice(u, u + w)), S[:, :, j]) for j, b in enumerate(B)]
    print('curtain sides', len(own)); A = B
    for it, st in enumerate(()):   # every dot looks at its neighbours in the same piece, and takes from those that are like it
        S = sum(A) / 3; lum = np.log(S @ np.array([.3, .59, .11], np.float32) + .004); acc = [a.copy() for a in A]; ws = np.ones((H, W), np.float32); sg = (.55, .40, .30)[it]
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if not dx and not dy: continue
                r = lambda a: np.roll(a, (dy * st, dx * st), (0, 1)); w = np.exp(-((r(lum) - lum) / sg) ** 2) * (r(ID) == ID) * (.6 if dx and dy else .85); ws += w; [acc.__setitem__(j, acc[j] + r(A[j]) * w[..., None]) for j in range(3)]
        A = [a / ws[..., None] for a in acc]
    for k, a in enumerate(A): c = np.clip(a / LTOP, 0, 1) ** (1 / LPOW); Image.fromarray((c * 255 + .5).astype(np.uint8)).save(f'{T}{PRE}light{k}.webp', quality=q, method=4, use_sharp_yuv=True); fine(k, (c * 255 + .5).astype(np.uint8), pos1, wh); print('light', k, os.path.getsize(f'{T}{PRE}light{k}.webp') / 1e6)
def round_():
    n = 0; L = []
    while os.path.exists(f'{H_}/{OUT}/r{n}.npy'): a = np.load(f'{H_}/{OUT}/r{n}.npy')[::-1]; L.append((np.clip(a / RTOP, 0, 1) ** (1 / RPOW) * 255 + .5).astype(np.uint8)); n += 1
    Image.fromarray(np.concatenate(L)).save(T + PRE + 'round.webp', quality=92, method=6); print('round', n, os.path.getsize(T + PRE + 'round.webp') / 1e6)
def tex(q=86):
    N = ['brick', 'setts', 'slab', 'plaster', 'paint', 'wood', 'metal', 'tile', 'cloth']; t = 0
    for n in N:
        c = Image.open(f'{H_}/tex/{n}_c.png'); m = np.asarray(Image.open(f'{H_}/tex/{n}_n.png')); r = np.asarray(Image.open(f'{H_}/tex/{n}_r.png')); s = 1024 if n in ('cloth', 'tile', 'metal') else 2048; f = lambda im: im.resize((s, s), Image.LANCZOS) if im.size[0] != s else im; f(c).save(f'{T}{n}.webp', quality=q, method=5); f(Image.fromarray(np.dstack([m[..., 0], m[..., 1], r]))).save(f'{T}{n}-n.webp', quality=q - 1, method=5, use_sharp_yuv=True); t += os.path.getsize(f'{T}{n}.webp') + os.path.getsize(f'{T}{n}-n.webp')
    for n in ('setts', 'slab'): Image.fromarray(np.asarray(Image.open(f'{H_}/tex/{n}_n.png'))[..., 3]).resize((1024, 1024), Image.LANCZOS).save(f'{T}{n}-h.webp', quality=88, method=5)
    Image.open(H_ + '/tex/pics.png').save(T + 'pics.webp', quality=88, method=5); Image.open(H_ + '/tex/grime.png').resize((1024, 1024), Image.LANCZOS).save(T + 'grime.webp', quality=85, method=5); print('surfaces', t / 1e6, 'pics', os.path.getsize(T + 'pics.webp') / 1e6)
if __name__ == '__main__': [dict(geo=geo, light=light, round=round_, tex=tex)[a]() for a in sys.argv[1:]]
