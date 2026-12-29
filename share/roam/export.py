"""python export.py geo|light|round|tex   the lane -> files for the app, in $LOUDBOX/town/roam/ (STREET=1: the street)"""
import numpy as np, sys, os, json, gzip, math, struct
H_ = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H_); from PIL import Image; from kit import MATS, V
T = os.environ.get('LOUDBOX', '../../') + 'town/roam/'; os.makedirs(T, exist_ok=True); OUT, PRE = ('outs', 'street-') if os.environ.get('STREET') else ('out', ''); LTOP, LPOW = 24., 2.6; RTOP, RPOW = 40., 2.6
def late(F, lm):
    """LATE=1: what came after the light was made. It hangs on a wall and takes the light that lies on the wall behind it (once, for one made before street.py had it)"""
    import street; from kit import Kit; K = Kit(77); u = 0.
    for nm, wd, *_ in street.SHOPS:
        if nm == 'f_oven': break
        u += wd
    K.at((16.6, street.YS, 0), (-1, 0, 0), (0, 1, 0)); K.push(u); street.bakerwall(K, 7.2); G = K.F; a = np.concatenate([f[0] for f in G]); x0 = a[:, 0].min(); W_ = [i for i, f in enumerate(F) if i in lm and np.ptp(f[0][:, 0]) < 1e-3 and abs(f[0][0, 0] - x0) < .02 and f[1][0][0] > .9 and np.ptp(f[0][:, 1]) > .05 and f[0][:, 1].max() > a[:, 1].min() and f[0][:, 1].min() < a[:, 1].max() and f[0][:, 2].max() > .5 and MATS[f[4]] == 'tile']; print('behind it', len(W_), [(F[i][0].min(0).round(2).tolist(), F[i][0].max(0).round(2).tolist()) for i in W_][:4]); assert W_
    M = []
    for i in W_: p = F[i][0]; A = np.c_[p[:, 1:], np.ones(len(p))]; M.append((p[:, 1:].min(0) + .02, p[:, 1:].max(0) - .02, np.linalg.lstsq(A, np.asarray(lm[i]), rcond=None)[0]))
    for f in G:
        c = f[0].mean(0)[1:]; lo, hi, m = min(M, key=lambda q: np.maximum(0, np.maximum(q[0] - c, c - q[1])).sum()); q = np.clip(f[0][:, 1:], lo, hi); lm[len(F)] = np.c_[q, np.ones(len(q))] @ m; F.append(f)
    print('late', len(G))
def geo():
    import lane, pack; K, L = pack.build(); F = straps(K.F) if pack.ST else K.F; st = [i for i, f in enumerate(F) if not pack.moving(f[6])]; bk, dr, H, *_ = pack.charts([F[i] for i in st]); DOTS = min(16, 65535 // max(4096, H)); lm = {i: d for i, d in zip(st, dr)}; late(F, lm) if os.environ.get('LATE') else None
    SH = pack.SH
    def zone(c):
        for i, (x0, x1, y0, y1) in enumerate(SH):
            if x0 < c[0] < x1 and y0 < c[1] < y1 and c[2] < 3.6: return f'shop{i}'
        if pack.ST: z = pack.zone(c); i = str(int(max(0, min(8, (c[0] + 27) // 9)))) if c[0] > -27.5 else 'F'; return z + i + ('u' if z == 'lane' and c[2] > 4.6 else 'd' if z == 'lane' else 'S' if c[1] < -14 else 'N')
        if c[1] < -9.02: return 'crown'
        if abs(c[0]) > 4.34 or c[1] > 26.35: return 'rooms' + ('W' if c[0] < 0 else 'E') + str(int(max(0, min(2, c[1] // 9))))
        return 'lane' + str(int(max(0, min(2, c[1] // 9)))) + ('u' if c[2] > 4.6 else 'd')
    m_ = [q not in ('pic', 'shade', 'glow', 'glass') for q in MATS]   # a surface comes round again: whole steps can be taken off its places. A picture doesn't
    G = {}
    for i, f in enumerate(F):
        m = MATS[f[4]]; g = f[6]; c = f[0].mean(0); k = ('move:tramglass' if m == 'glass' else 'move:tram') if g in ('tram', 'tramstrap') else 'move:' + g if g[:4] in ('spin', 'pend', 'trai', 'hang', 'drum', 'tram') or g == 'fan' else ('glass:' if m == 'glass' else 'ground:' if m in ('setts', 'slab') and f[6] in ('road', 'pave') else 'still:') + zone(c); G.setdefault(k, []).append(i)
    blob = b''; parts = []; nv = nt = nc = 0; KIND = dict(chase0=5, chase1=6, chase2=7, shade_band=1, shade_cat=2, shade_dance=3, tramstrap=8)
    for k, I in sorted(G.items()):
        P, N, U, UL, C, M, X = [], [], [], [], [], [], []; b = 0
        for i in I:
            w, nn, uv, col, mi, big, grp = F[i][:7]; m = len(w); uv = np.asarray(uv, float); uv = uv - np.floor(uv.min(0)) if m_[mi] else uv; w = w - np.array([pack.AWAY, 0, 0]) if grp.startswith('tram') else w; P.append(w); N.append(nn); U.append(uv); UL.append(lm[i] if i in lm else np.zeros((m, 2)) - 3); c = np.array(col, float); C.append(c if c.ndim == 2 else np.repeat(c[None], m, 0)); M.append(np.repeat([[mi, KIND.get(grp, 4 if grp == 'neon' else 0)]], m, 0)); X.extend((b, b + j - 1, b + j) for j in range(2, m)); b += m
        P, N, U, UL, C, M = map(np.concatenate, (P, N, U, UL, C, M)); l0, h0 = (P.min(0) - 1e-4, P.max(0) + 1e-4)
        n = len(P); ptr = len(blob); rec = np.zeros(n, dtype=[('p', '<u2', 3), ('m', 'u1', 2), ('n', 'i1', 4), ('u', '<f2', 2), ('l', '<u2', 2), ('c', 'u1', 4)])
        rec['p'] = np.round((P - l0) / (h0 - l0) * 65535); rec['m'] = M; rec['n'][:, :3] = np.round(N * 127); rec['u'] = U; rec['l'] = np.clip(np.round(UL * DOTS), 0, 65535); rec['c'] = np.round(np.clip(C, 0, 1) ** np.array([1 / 2.2] * 3 + [1]) * 255)
        # glow may be brighter than one: a goes up to 2
        gl = M[:, 0] == MATS.index('glow'); C[gl & (np.abs(C[:, 3] - .135) < 1e-6) & (C[:, 0] > 8 * C[:, 2]), 3] = .052; rec['c'][gl, 3] = np.round(np.clip(C[gl, 3], 0, 2) * 127.5);   # (a paper lantern isn't as bright as the lamp in it: its ribs have to show)
        ix = np.array(X, np.uint32).ravel()
        # corners that are the same in everything are one; triangles without an area are left away
        _, first, inv = np.unique(rec.view('V24').ravel(), return_index=True, return_inverse=True); o = np.argsort(first); to = np.empty(len(o), np.uint32); to[o] = np.arange(len(o), dtype=np.uint32); ix = to[inv.ravel()][ix].reshape(-1, 3); ix = ix[(ix[:, 0] != ix[:, 1]) & (ix[:, 1] != ix[:, 2]) & (ix[:, 0] != ix[:, 2])].astype(np.uint32).ravel(); rec = rec[first[o]]; nc += n; n = len(rec)
        blob += rec.tobytes(); ip = len(blob); blob += ix.tobytes(); parts.append(dict(k=k, v=ptr, vn=n, i=ip, n=len(ix), lo=l0.tolist(), hi=h0.tolist())); nv += n; nt += len(ix) // 3
    rj = H_ + ('/round-street.json' if pack.ST else '/round.json'); S_ = pack.ST; head = json.dumps(dict(mats=MATS, map=[4096, H], dots=DOTS, parts=parts, lamps=[dict(p=[round(x, 3) for x in l['p']], c=l['c'], w=round(l['w'], 3), r=l['r']) for l in L], hands=[] if S_ else lane.H, swing=[] if S_ else lane.SWING, hang=lane.HANG, fan=lane.FAN, drums=lane.DRUM, shops=SH, track=lane.TRACK, paint=paint_() if S_ else [], vu=[] if S_ else lane.VU, cover=[] if S_ else lane.COVER, top=[LTOP, LPOW, RTOP, RPOW], round=json.loads(open(rj).read()) if os.path.exists(rj) else None), separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4); out = b'ROAM' + struct.pack('<I', len(head)) + head + blob; f = T + ('street.bin' if pack.ST else 'lane.bin'); open(f, 'wb').write(gzip.compress(out, 9)); print('corners', nc, 'welded to', nv, 'triangles', nt, 'raw', round(len(out) / 1e6, 1), 'packed', round(os.path.getsize(f) / 1e6, 2), 'parts', len(parts)); [print(' ', p['k'], p['n'] // 3) for p in sorted(parts, key=lambda p: -p['n'])[:14]]
def straps(F):   # the straps in the tram hang beside the posts, two to a window, so that nobody has to read a card through one. (Built evenly spaced, nineteen of them; moved here, which spares a new light: it is the same all along the car)
    B = 3.62; P = 2 * (B - .05) / 7; at = np.array([-B + .42 + (2 * B - .84) * i / 18 for i in range(19)]) + 200; to = np.array([-B + .05 + P * i + e for i in range(7) for e in (.17, P - .17)]) + 200; own = {}
    for k in np.argsort(np.abs(at[:, None] - to[None]), axis=None): i, j = divmod(int(k), len(to)); own.setdefault(i, j) if i not in own and j not in own.values() else None
    R = []
    for f in F:
        if f[6] != 'tramstrap': R.append(f); continue
        i = int(np.abs(at - f[0][:, 0].mean()).argmin()); d = (to[own[i]] - at[i], 0, 0) if i in own else (0, 0, 0); p = f[0] + np.array(d) if i in own else np.repeat(f[0][:1], len(f[0]), 0); R.append((p, *f[1:]))
    return R
def paint_(): import pics4; C = json.load(open(H_ + '/tex/pics2.json')); return [dict(q, c=C[q['c']]) for q in pics4.PAINT]   # what is painted on the walls: where, which picture, how much of it is left
def light(q=88):
    """the three maps; the smallest pieces, a few dots high, would take on the colour of whatever lies beside them when a picture is packed the usual way: those rows are kept exactly, in a file of their own"""
    import pack; K, L = pack.build(); F = [f for f in K.F if not pack.moving(f[6])]; bk, dr, H, P, fine = pack.charts(F); G = np.ones((H, pack.W, 1), np.float32); Z = json.load(open(H_ + '/gain-street.json')) if pack.ST and os.path.exists(H_ + '/gain-street.json') else {}
    if Z:   # how strong the lamps of each shop are set, afterwards: light only adds up
        for p in P: c_ = F[p[4][0]][0].mean(0); z = 'foyer' if c_[0] < -28.75 and c_[2] < 3.7 else pack.zone(c_); g = Z.get(z, 1.); x, y, w, h = p[:4]; G[y:y + h, x:x + w] = g
    for k in range(3):
        a = np.load(f'{H_}/{OUT}/d{k}.npy').astype(np.float32) * G; c = (np.clip(a / LTOP, 0, 1) ** (1 / LPOW) * 255 + .5).astype(np.uint8); Image.fromarray(c).save(f'{T}{PRE}light{k}.webp', quality=q, method=4, use_sharp_yuv=True); s = os.path.getsize(f'{T}{PRE}light{k}.webp') / 1e6
        if PRE: Image.fromarray(c[fine:]).save(f'{T}{PRE}light{k}-fine.webp', lossless=True, quality=60, method=3); print('light', k, round(s, 2), 'fine rows', H - fine, round(os.path.getsize(f'{T}{PRE}light{k}-fine.webp') / 1e6, 2), flush=True)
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
