"""puppet.py <out> <cast.json> <folder with the sheets> [names] : makes the town's people. Every one of them comes from a sheet with four photographs in flat light (front, right side, back, left side; made by an image tool, nobody real).
   The outlines of the front and the side give a body of tubes (trunk, head, arms, legs, shoes), all with the same points in the same order, so that one way of walking fits everybody; the photographs become its skin.
   cast.json: [{ "n": name, "f": sheet, "h": height in meters, … }]     writes <out>/folk.bin (gzip: points and bones) and <out>/folk.webp (the skins, 512 x 512 for everyone)"""
import sys, os, json, gzip, struct, math, numpy as np
from PIL import Image
S = 512; IN = 3.5   # so far inside its place every part of the skin begins; round it the same goes on, so that small copies of it show no seam
#   # where the parts lie on a skin: x, y, w, h
PART = dict(trunk=(24, 22, (0, 0, 256, 240)), legR=(14, 22, (256, 0, 96, 256)), legL=(14, 22, (352, 0, 96, 256)), footR=(12, 9, (448, 0, 64, 64)), footL=(12, 9, (448, 64, 64, 64)), armR=(12, 20, (0, 256, 64, 256)), armL=(12, 20, (64, 256, 64, 256)), head=(20, 18, (128, 256, 256, 192)))   # segments round, rings, place
BONES = 'pelvis spine chest head uarmR farmR handR uarmL farmL handL thighR shinR footR toeR thighL shinL footL toeL'.split(); B = {b: i for i, b in enumerate(BONES)}
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
def g1(a, s):   # smooth a line
    a = np.asarray(a, float); r = max(1, int(s * 3)); k = np.exp(-np.arange(-r, r + 1) ** 2 / (2 * s * s)); k /= k.sum(); return np.convolve(np.pad(a, r, mode='edge'), k, 'valid')
def blur(a, s):
    r = max(1, int(math.ceil(s * 3))); k = np.exp(-np.arange(-r, r + 1) ** 2 / (2 * s * s)); k /= k.sum(); a = a.astype(np.float32)
    for ax in (0, 1): p = np.pad(a, [(r, r) if i == ax else (0, 0) for i in range(a.ndim)], mode='edge'); o = np.zeros_like(a); n = a.shape[ax]; o = sum(k[i] * np.take(p, range(i, i + n), ax) for i in range(2 * r + 1)); a = o.astype(np.float32)
    return a
def runs(m): e = np.nonzero(np.diff(np.concatenate([[0], m.astype(int), [0]])))[0]; return [(int(a), int(b)) for a, b in zip(e[::2], e[1::2])]
def cut(f, pale=0):
    """the sheet: the gray behind them is taken off; gives back the four pictures with how much of the person is at every point"""
    P = np.asarray(Image.open(f).convert('RGB')).astype(np.float32) / 255; h, w = P.shape[:2]; yy, xx = np.mgrid[0:h, 0:w]; X = np.stack([np.ones(h * w), *(q.ravel() for q in (xx / w - .5, yy / h - .5, (xx / w - .5) ** 2, (yy / h - .5) ** 2, (xx / w - .5) * (yy / h - .5), (yy / h - .5) ** 3, (xx / w - .5) ** 3))], 1).astype(np.float32)
    L = P.mean(2); ok = ((P.max(2) - P.min(2)) < .045) & (L > .62)
    for it in range(5): i = np.nonzero(ok.ravel())[0][::7]; c = np.linalg.lstsq(X[i], P.reshape(-1, 3)[i], rcond=None)[0]; G = (X @ c).reshape(h, w, 3); d = np.abs(P - G).max(2); ok = d < (.05, .035, .025, .02, .02)[it]
    # the gray goes on as far as it is even, also where the floor lies in a soft shade; it ends at the first edge
    q = P[:h // 2 * 2, :w // 2 * 2].reshape(h // 2, 2, w // 2, 2, 3).mean((1, 3)); g2 = blur(q, .8); l2 = g2.mean(2); gr = np.hypot(*np.gradient(l2)); can = ((g2.max(2) - g2.min(2)) < .04) & (l2 > .42) & (gr < .012); at = np.zeros_like(can); at[:2] = at[-2:] = at[:, :2] = at[:, -2:] = True; at |= np.abs(P - G).max(2)[:h // 2 * 2:2, :w // 2 * 2:2] < .015; at &= can; n0 = 0
    for it in range(900):
        p = np.pad(at, 1); at = can & (p[1:-1, 1:-1] | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:])
        if it % 20 == 19:
            if at.sum() == n0: break
            n0 = at.sum()
    k = blur(at.astype(np.float32), 5); kk = blur(at.astype(np.float32), 24); g_ = np.where((k > .04)[..., None], blur(q * at[..., None], 5) / np.maximum(k, 1e-4)[..., None], blur(q * at[..., None], 24) / np.maximum(kk, 1e-4)[..., None]); g_ = np.where((kk > .002)[..., None], g_, G[:h // 2 * 2:2, :w // 2 * 2:2]); G = np.dstack([np.asarray(Image.fromarray(g_[..., i].astype(np.float32)).resize((w, h), Image.BILINEAR)) for i in range(3)])
    at = np.asarray(Image.fromarray(at).resize((w, h), Image.NEAREST)); d = np.abs(P - G).max(2); ch = np.abs((P - G) - (P - G).mean(2, keepdims=True)).max(2); a = np.clip((np.maximum(d, ch * 2.2) - .035) / .06, 0, 1); a[at] = 0; a[blur(a, 1.5) < .3] = 0
    if pale: a = np.maximum(a, np.clip((blur(a, 2.5) - .42) / .16, 0, 1) * (blur((a > .1).astype(np.float32), 1.5) > .8))   # pale clothes differ little from the gray: inside the outline they are solid
    col = (a[int(h * .05):int(h * .86)] > .6).mean(0) > .008; R = [r for r in runs(col) if r[1] - r[0] > w * .05]
    if len(R) != 4: R = sorted(sorted(R, key=lambda r: r[0] - r[1])[:4])
    assert len(R) == 4, (f, R); out = []
    for x0, x1 in R:
        x0, x1 = max(0, x0 - 6), min(w, x1 + 6); q, m = P[:, x0:x1].copy(), a[:, x0:x1].copy(); rows = np.nonzero((m > .5).sum(1) > 14)[0]; top, bot = rows[0], rows[-1]; low = np.arange(h)[:, None] > bot - (bot - top) * .075; m = np.where(low & (np.abs(q - G[:, x0:x1]).max(2) < .11), 0, m)   # beside the shoes the floor lies in their shade: that is no shoe
        for y in range(top, bot + 1):   # small holes (white on gray) are closed
            r = runs(m[y] > .4)
            for (a0, a1), (b0, b1) in zip(r, r[1:]):
                if b0 - a1 <= (3 if y < bot - (bot - top) * .06 else 12): m[y, a1:b0] = 1
        out.append(dict(p=q, a=m, top=top, bot=bot + 1))
    return out
def spread(q):   # the colors go on a little beyond the outline, so that no gray gets into the skin
    p, k = q['p'] * 1., (blur((q['a'] > .9).astype(np.float32), 2.0) > .965).astype(np.float32); C, W = p * k[..., None], k.copy(); out = C.copy(); wsum = W.copy()
    for s in (1.5, 3, 6, 12, 30): c, w = blur(C, s), blur(W, s); t = (wsum < .5) & (w > .02); out[t] = (c / np.maximum(w, 1e-4)[..., None])[t]; wsum[t] = 1
    return out
def samp(p, x, y): h, w = p.shape[:2]; x = np.clip(x, 0, w - 1.001); y = np.clip(y, 0, h - 1.001); i, j = x.astype(int), y.astype(int); u, v = (x - i)[..., None], (y - j)[..., None]; return (p[j, i] * (1 - u) + p[j, i + 1] * u) * (1 - v) + (p[j + 1, i] * (1 - u) + p[j + 1, i + 1] * u) * v

def body(q, look=None):
    F, SR, K, SL = cut(q['f'], (q.get('like') or {}).get('pale', 0)); H = q['h']
    def faces(v):   # which way a side view looks: the shoes reach further before the ankle than behind it
        h = v['bot'] - v['top']; r = lambda z0, z1: [runs(v['a'][y] > .5) for y in range(int(v['bot'] - z1 * h), int(v['bot'] - z0 * h))]; mid = np.median([(a[0][0] + a[-1][1]) / 2 for a in r(.09, .14) if a]); lo, hi = np.median([a[0][0] for a in r(.004, .03) if a]), np.median([a[-1][1] for a in r(.004, .03) if a]); return 1 if hi - mid > mid - lo else -1
    turn = lambda v: dict(v, p=v['p'][:, ::-1], a=v['a'][:, ::-1]); fr_, fl_ = faces(SR), faces(SL); R0, L0 = (SR if fr_ > 0 else SL if fl_ > 0 else turn(SR)), (SL if fl_ < 0 else SR if fr_ < 0 else turn(SL)); SR, SL = dict(R0), dict(L0)   # (sometimes both sides look the same way: then one is turned round)
    H = q['h']; n = 400; Z = (np.arange(n) + .5) / n * H; V = []
    for v in (F, SR, K, SL): sc = H / (v['bot'] - v['top']); v['s'] = sc; v['c'] = spread(v); v['row'] = lambda z, v=v: v['bot'] - np.asarray(z) / v['s'] - .5
    def rowruns(v): return [[(a, b) for a, b in runs(v['a'][int(np.clip(round(float(v['row'](z))), 0, v['a'].shape[0] - 1))] > .5) if b - a > 2] for z in Z]
    RF, RK = rowruns(F), rowruns(K); mid = lambda v, R: np.median([(r[0][0] + r[-1][1]) / 2 for z, r in zip(Z, R) if r and .55 * H < z < .95 * H]); cxF, cxK = mid(F, RF), mid(K, RK)
    toF = lambda x: cxF - np.asarray(x) / F['s']; toK = lambda x: cxK + np.asarray(x) / K['s']   # x: to the person's right
    T = {}
    def shape(R, v, cx, sg):   # from one picture (front or back): the legs, where they part, the arms, the trunk
        s = v['s']; W = [[tuple(sorted((sg * (a - cx) * s, sg * (b - cx) * s))) for a, b in r] for r in R]; W = [sorted(r) for r in W]   # runs in meters, the person's left first
        o = {}; gap = [any(a[1] < .05 * H and b[0] > -.05 * H and b[0] - a[1] > .004 * H and a[1] - a[0] > .02 * H and b[1] - b[0] > .02 * H and abs(a[1] + b[0]) < .09 * H for a, b in zip(r, r[1:])) for r in W]
        i = int(.10 * n);
        while i < .56 * n and (gap[i] or gap[i + 1] or gap[i + 2] or gap[i + 4]): i += 1
        o['crotch'] = Z[i]; legs = []
        for j in range(n):
            if j > i: break
            r = W[j]; c = [(a, b) for a, b in zip(r, r[1:]) if a[1] < .05 * H and b[0] > -.05 * H and abs(a[1] + b[0]) < .10 * H and min(a[1] - a[0], b[1] - b[0]) > .015 * H]
            legs.append((c[0][0], c[0][1]) if c else None)
        o['legs'] = legs; arms = {}
        for sd in (1, -1):   # +1: the right one
            L_ = []
            for j in range(int(.36 * n), int(.86 * n)):
                r = W[j]; e = r[-1] if sd > 0 else r[0] if r else None
                if not r or len(r) < 2: L_.append(None); continue
                e = e if sd > 0 else (-e[1], -e[0]); nb = (r[-2][1] if sd > 0 else -r[1][0]); L_.append((e[0], e[1], nb) if e[0] - nb > .003 * H and e[0] > .06 * H and e[1] - e[0] < .12 * H else None)
            js = [k for k, x in enumerate(L_) if x]; arms[sd] = (int(.36 * n), L_, js)
        o['arms'] = arms; o['W'] = W; return o
    f, k = shape(RF, F, cxF, -1), shape(RK, K, cxK, 1); crotch = min(f['crotch'], k['crotch']) if min(f['crotch'], k['crotch']) > .2 * H else max(f['crotch'], k['crotch'])
    T['crotch'] = crotch; hipz = .515 * H; kneez = .275 * H; anz = .048 * H
    # ---- arms: a middle line from the shoulder to the finger tips, how thick at every place
    def arm(sd):
        res = []
        for o in (f, k):
            j0, L_, js = o['arms'][sd]
            if len(js) < 20: continue
            best = max(np.split(js, np.nonzero(np.diff(js) > 4)[0] + 1), key=len); zz = Z[j0 + np.array(best)]; c = np.array([(L_[b][0] + L_[b][1]) / 2 for b in best]); wd = np.array([L_[b][1] - L_[b][0] for b in best]); res.append((zz, c, wd, max(zz)))
        return max(res, key=lambda r: len(r[0])) if res else None
    A = {sd: arm(sd) for sd in (1, -1)}
    if A[1] is None and A[-1] is None: raise SystemExit(q['n'] + ': no arms found')
    for sd in (1, -1): A[sd] = A[sd] if A[sd] is not None else A[-sd]
    if q.get('arm'): A[-q['arm']] = A[q['arm']]
    arms = {}; pit = max(A[1][3], A[-1][3]); shz = q.get('shz', .786) * H
    for sd in (1, -1):
        zz, c, wd, zp = A[sd]; up = zz > zz.min() + .45 * (zz.max() - zz.min()); a, b = np.polyfit(zz[up], c[up], 1); shx = np.clip(a * shz + b, .085 * H, .125 * H); lo = zz.min(); tip = np.array([np.interp(lo, zz, c), lo]); sh = np.array([shx, shz]); ts = np.linspace(0, 1, 60); z_ = shz + (lo - shz) * ts; x_ = np.where(z_ > zp, 0, np.interp(z_, zz, g1(c, 3))); top = np.interp(zp, zz, g1(c, 3)); u = np.clip((shz - z_) / max(1e-3, shz - zp), 0, 1); x_ = np.where(z_ > zp, shx + (top - shx) * u, x_)
        line = np.column_stack([x_, z_]); d = np.gradient(line, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); hw = np.interp(z_, zz, g1(wd, 2)) / 2 * np.abs(d[:, 1]); wp = np.interp(zp - .01 * H, zz, g1(wd, 2)) / 2 * abs(d[20, 1]); hw = np.where(z_ > zp - .01 * H, np.maximum(wp, .030 * H), hw); hw = np.minimum(hw, .062 * H); arms[sd] = dict(line=line, hw=g1(hw, 1.2), pit=zp)
    # ---- trunk
    zt0 = min(crotch - .004 * H, hipz - .02 * H); neck = q.get('neck', .858) * H; ZT = np.linspace(zt0, neck + .012 * H, 60); xl, xr = [], []
    for z in ZT:
        j = min(n - 1, int(z / H * n)); lo, hi = [], []
        for o in (f, k):
            r = [e for e in o['W'][j] if e[0] < .05 * H and e[1] > -.05 * H] or [(-.1 * H, .1 * H)]; e = (min(x[0] for x in r), max(x[1] for x in r)); lo.append(e[0]); hi.append(e[1])
        xl.append(max(lo)); xr.append(min(hi))
    xl, xr = np.array(xl), np.array(xr); pw = [np.interp(pit - .02 * H, ZT, -xl), np.interp(pit - .02 * H, ZT, xr)]
    for i, z in enumerate(ZT):   # over the armpits the sleeves are not the trunk
        if z > pit - .012 * H: t = ss(pit, shz + .02 * H, z); xl[i] = max(xl[i], -(pw[0] + (arms[-1]['line'][0, 0] * .97 - pw[0]) * t)); xr[i] = min(xr[i], pw[1] + (arms[1]['line'][0, 0] * .97 - pw[1]) * t)
    xl, xr = g1(xl, 1.2), g1(xr, 1.2)
    # ---- how deep: from the two sides, as far as they are true sides
    def side(v, sg):
        R = rowruns(v); cx = np.median([(r[0][0] + r[-1][1]) / 2 for z, r in zip(Z, R) if r and .56 * H < z < .78 * H]); return [(min(sg * (r[0][0] - cx), sg * (r[-1][1] - cx)) * v['s'], max(sg * (r[0][0] - cx), sg * (r[-1][1] - cx)) * v['s']) if r else None for r in R], cx
    RS, cxR = side(SR, 1); LS, cxL = side(SL, -1); D0 = np.array([np.mean([a[0] for a in (r, l) if a]) if (r or l) else np.nan for r, l in zip(RS, LS)]); D1 = np.array([np.mean([a[1] for a in (r, l) if a]) if (r or l) else np.nan for r, l in zip(RS, LS)]); D0, D1 = [np.interp(Z, Z[~np.isnan(d)], d[~np.isnan(d)]) for d in (D0, D1)]
    dep = lambda z: (np.interp(z, Z, D0), np.interp(z, Z, D1)); wid = xr - xl; y0, y1 = dep(ZT); hand = arms[1]['line'][-1, 1] + .02 * H; lowz = ZT < .60 * H
    hd = (y1 - y0) / 2; cy = (y0 + y1) / 2; ref = np.interp(.62 * H, ZT, hd); refc = np.interp(.62 * H, ZT, cy); hd = np.where(lowz, np.minimum(hd, ref * 1.10), hd); cy = np.where(lowz, refc + (cy - refc) * .4, cy); hd = np.clip(hd, wid * .26, wid * .44); kn = ss(.80 * H, neck, ZT); hd = g1(hd, 2); cy = g1(cy, 2.5)
    out = {}; tex = np.zeros((S, S, 3), np.float32); J = {}
    def tube(name, ring, blend, cap=0, warp=1.):   # ring(j 0..1, th): a point; th 0 is in front, a quarter turn is the person's right
        seg, rin, (ux, uy, uw, uh) = PART[name]; js, th = np.linspace(0, 1, rin) ** warp, np.linspace(-np.pi, np.pi, seg + 1); P = np.array([ring(j, th) for j in js]); jj, tt = np.clip((np.arange(uh) + .5 - IN) / (uh - 2 * IN), 0, 1), ((np.arange(uw) + .5 - IN) / (uw - 2 * IN) * 2 - 1) * np.pi; Q = np.array([ring(j, tt) for j in jj])
        def nor(P):
            a = np.gradient(P, axis=0); b = np.empty_like(P); b[:, 1:-1] = P[:, 2:] - P[:, :-2]; b[:, 0] = b[:, -1] = P[:, 1] - P[:, -2]; m = np.cross(a, b); l = np.linalg.norm(m, axis=2, keepdims=True); m = m / np.maximum(l, 1e-9); return m
        N, NQ = nor(P), nor(Q); c = P.mean(1, keepdims=True); flip = np.sign(((P - c) * N).sum()); N *= flip; NQ *= flip
        if cap: N[-1] = N[-1].mean(0) / np.linalg.norm(N[-1].mean(0))
        tex[uy:uy + uh, ux:ux + uw] = blend(Q, NQ, jj[:, None] * np.ones(uw), tt[None] * np.ones((uh, 1)));  uvx = ux + IN + (th + np.pi) / (2 * np.pi) * (uw - 2 * IN); uvy = uy + IN + js * (uh - 2 * IN); out[name] = dict(P=P, N=N, uv=np.stack(np.broadcast_arrays(uvx[None], uvy[:, None]), 2), js=js, th=th)
    def sup(c, s, e): return np.sign(c) * np.abs(c) ** e, np.sign(s) * np.abs(s) ** e
    # ---- what the four pictures say about a point
    def shot(v, x, z): return samp(v['c'], x, v['row'](z))
    def fb(Q, N, x, sharp=3, xl_=None, xr_=None):   # front and back only; toward the sides the color goes on round
        fw = ss(-.30, .30, N[..., 1])[..., None]; X = x if xl_ is None else np.clip(x, xl_ + .012 * H, xr_ - .012 * H); return shot(F, toF(X), Q[..., 2]) * fw + shot(K, toK(X), Q[..., 2]) * (1 - fw)
    # trunk
    def ring(j, th): z = ZT[0] + (ZT[-1] - ZT[0]) * j; w, m, d, c = (np.interp(z, ZT, a) for a in ((xr - xl) / 2, (xr + xl) / 2, hd, cy)); e = .84 + .16 * float(ss(.8 * H, neck, z)); co, si = sup(np.cos(th), np.sin(th), e); return np.stack([m + w * si, c + d * co, np.full_like(th, z)], -1)
    def bl(Q, N, j, t): z = Q[..., 2]; return fb(Q, N, Q[..., 0], 3, np.interp(z, ZT, xl), np.interp(z, ZT, xr))
    tube('trunk', ring, bl)
    # head: from under the chin to the crown
    ZH = np.linspace(neck - .012 * H, H, 60); a_, b_ = [], []
    for z in ZH:
        j = min(n - 1, int(z / H * n)); e = [(o['W'][j][0][0], o['W'][j][-1][1]) if o['W'][j] else (0, 0) for o in (f, k)]; a_.append(np.mean([x[0] for x in e])); b_.append(np.mean([x[1] for x in e]))
    a_, b_ = np.array(a_), np.array(b_); hwid = np.interp(.93 * H, ZH, b_ - a_); wide_ = np.interp(.868 * H, ZH, b_ - a_); long_ = q.get('long', wide_ > .84 * hwid); cap_ = np.where(ZH < .90 * H, np.minimum(.5 * (b_ - a_), hwid * .64) if long_ else np.maximum(.036 * H, np.minimum(.5 * (b_ - a_), hwid * (.46 + .04 * ss(.86 * H, .90 * H, ZH)) * q.get('jaw', 1.))), .5 * (b_ - a_)); hm = np.where(ZH < .885 * H, np.interp(.93 * H, ZH, (a_ + b_) / 2), (a_ + b_) / 2); cap_ = g1(cap_, 1); cap_[-1] = .001; e0, e1 = dep(ZH); yc = (np.interp(.93 * H, Z, D0) + np.interp(.93 * H, Z, D1)) / 2; full = np.interp(.93 * H, Z, D1 - D0) / 2
    full = min(full, hwid * .74); nk = ss(.875 * H, .845 * H, ZH) * (.35 if long_ else 1); hh = np.minimum((e1 - e0) / 2, full * 1.02); hc = np.clip((e0 + e1) / 2, yc - (.055 if long_ else .012) * H, yc + .012 * H);   # (long hair hangs behind the neck)
    hh = hh * (1 - nk) + np.minimum(hh, .040 * H) * nk if not long_ else hh; hc = g1(hc * (1 - nk) + (yc - .012 * H) * nk, 1.5) if not long_ else g1(hc, 1.5); hh = g1(hh, 1); hh[-1] = .001
    def ring(j, th): z = ZH[0] + (ZH[-1] - ZH[0]) * (1 - (1 - j) ** 1.35); w, m, d, c = (np.interp(z, ZH, a) for a in (cap_, hm, hh, hc)); co, si = sup(np.cos(th), np.sin(th), .92); return np.stack([m + w * si, c + d * co, np.full_like(th, z)], -1)
    def bl(Q, N, j, t):
        z = Q[..., 2]; w, m, d, c = (np.interp(z, ZH, a) for a in (cap_, hm, hh, hc)); co, si = np.cos(t), np.sin(t); u = np.clip(si * 1.0, -.93, .93); y = np.clip(co, -.93, .93)
        wF, wK, wR, wL = [np.maximum(0, a) ** 3 for a in (co, -co, si * q.get('sides', .9), -si * q.get('sides', .9))]; yR, yL = (c + y * d), (c + y * d); C = shot(F, toF(m + u * w), z) * wF[..., None] + shot(K, toK(m + u * w), z) * wK[..., None] + samp(SR['c'], cxR + yR / SR['s'], SR['row'](z)) * wR[..., None] + samp(SL['c'], cxL - yL / SL['s'], SL['row'](z)) * wL[..., None]; return C / (wF + wK + wR + wL)[..., None]
    tube('head', ring, bl, 1)
    # legs
    LG = {}
    for sd, nm in ((1, 'R'), (-1, 'L')):
        top = hipz + .012 * H; zs = np.linspace(.030 * H, top, 80); c, w = np.full(80, np.nan), np.full(80, np.nan)
        for i, z in enumerate(zs):
            j = int(z / H * n); e = []
            for o in (f, k):
                l = o['legs'][j] if j < len(o['legs']) else None
                if l: a, b = (l[1] if sd > 0 else (-l[0][1], -l[0][0])); e.append((a, b))
            if e: a, b = np.mean(e, 0); c[i], w[i] = (a + b) / 2, (b - a) / 2
        g = ~np.isnan(c); zc = zs[g].max() - .012 * H; g &= zs < zc; c = np.interp(zs, zs[g], c[g]); w = np.interp(zs, zs[g], w[g]); hx = np.clip(np.interp(.40 * H if zc > .42 * H else zc, zs, c), .045 * H, .062 * H); t = ss(min(zc, .47 * H) - .01 * H, top, zs); c = c + (hx * .93 - c) * t * (zs > zc - .02 * H); wt = np.interp(zc - .005 * H, zs, w); w = np.where(zs > zc, wt * (1 - .10 * t), w); w = np.minimum(g1(w, 1.5), .058 * H * q.get('leg', 1.)); c = g1(c, 1.5); y0, y1 = dep(zs); d = np.clip((y1 - y0) / 2, w * .92, w * 1.22); d = g1(d, 3); yc_ = np.where(zs > .40 * H, np.nan, (y0 + y1) / 2); ok = ~np.isnan(yc_) & (zs > .09 * H); yy = np.interp(zs, zs[ok], yc_[ok]); base = np.interp(.42 * H, ZT if ZT[0] < .42 * H else zs, cy if ZT[0] < .42 * H else yy); yy = g1(yy, 4); LG[nm] = dict(zs=zs, c=c, w=w, d=d, y=yy, x=(hx * .93, c[int(80 * .5)], c[4]))
        def ring(j, th, zs=zs, c=c, w=w, d=d, yy=yy, sd=sd): z = zs[-1] + (zs[0] - zs[-1]) * j; return np.stack([sd * np.interp(z, zs, c) + np.interp(z, zs, w) * np.sin(th), np.interp(z, zs, yy) + np.interp(z, zs, d) * np.cos(th), np.full_like(th, z)], -1)
        def bl(Q, N, j, t, zs=zs, c=c, w=w, d=d, yy=yy, sd=sd):
            z = Q[..., 2]; m, ww = sd * np.interp(z, zs, c), np.interp(z, zs, w); u = np.clip(np.sin(t), -.90, .90) * ww + m; o = np.sin(t) * sd; wF, wK = np.maximum(0, np.cos(t)) ** 2 + .02, np.maximum(0, -np.cos(t)) ** 2 + .02; v, cx, sg = (SR, cxR, 1) if sd > 0 else (SL, cxL, -1); wS = np.maximum(0, o) ** 3 * ss(.40 * H, .34 * H, z) * q.get('sides', .9); y = np.interp(z, zs, yy) + np.clip(np.cos(t), -.85, .85) * np.interp(z, zs, d)
            C = (shot(F, toF(u), z) * wF[..., None] + shot(K, toK(u), z) * wK[..., None] + samp(v['c'], cx + sg * y / v['s'], v['row'](z)) * wS[..., None]) / (wF + wK + wS)[..., None]
            l = C.mean(-1); md = np.median(l[z > .10 * H]); lowz_ = ss(.085 * H, .065 * H, z); return C * (1 - lowz_ * (1 - np.minimum(1, (md * 1.25 + .02) / np.maximum(l, 1e-3))))[..., None]   # down at the shoe no floor gets in
        tube('leg' + nm, ring, bl)
    # shoes: along the foot from the heel to the toes
    fl = q.get('foot', .150) * H
    for sd, nm in ((1, 'R'), (-1, 'L')):
        l = LG[nm]; fx = sd * np.interp(.05 * H, l['zs'], l['c']); wmax = []
        for o in (f, k):
            for j in range(2, int(.035 * n)):
                e = o['legs'][j] if j < len(o['legs']) else None
                if e: a, b = (e[1] if sd > 0 else (-e[0][1], -e[0][0])); wmax.append(((b - a) / 2, sd * (a + b) / 2))
        fw = np.clip(np.percentile([a for a, b in wmax], 75) if wmax else .028 * H, .024 * H, .033 * H); fx = np.median([b for a, b in wmax]) if wmax else fx; heel = np.interp(.06 * H, l['zs'], l['y']) - .042 * H; prof = lambda u: np.interp(u, [0, .06, .30, .48, .75, .93, 1], [.030, .056, .058, .046, .031, .024, .012]) * H; wpr = lambda u: np.interp(u, [0, .08, .3, .55, .74, .92, 1], [.45, .74, .78, .90, 1., .78, .40]) * fw
        def ring(j, th, fx=fx, heel=heel, sd=sd): h_, w_ = prof(j), wpr(j); co, si = sup(np.cos(th), np.sin(th), .8); return np.stack([fx + sd * .10 * (j - .4) * fl * .5 + w_ * si, np.full_like(th, heel + j * fl), h_ / 2 * (1 + co)], -1)   # th 0: on top
        def bl(Q, N, j, t, sd=sd, fx=fx, fw=fw, heel=heel):
            v, cx, sg = (SR, cxR, 1) if sd > 0 else (SL, cxL, -1); z = np.clip(Q[..., 2], .011 * H, None); d = v; xs = cx + sg * np.clip(Q[..., 1], heel + .016 * H, heel + fl - .016 * H) / v['s']; side_ = samp(v['c'], xs, v['row'](np.minimum(z, prof(j) * .80))); fr = shot(F, toF(np.clip(Q[..., 0], fx - fw * .75, fx + fw * .75)), np.clip(.010 * H + (1 - j) * .055 * H, 0, 1)); tp = np.maximum(0, np.cos(t)) ** 1.5 * .75; tp = np.maximum(tp, ss(.85, 1, j)); C = side_ * (1 - tp[..., None]) + fr * tp[..., None]; l = C.mean(-1); md = np.median(l); return C * np.minimum(1, (md * 1.35 + .03) / np.maximum(l, 1e-3))[..., None] * (.55 + .45 * ss(-1.0, -.5, np.cos(t)))[..., None]
        tube('foot' + nm, ring, bl)
        J['ankle' + nm] = (fx, np.interp(.06 * H, l['zs'], l['y']), anz); J['toe' + nm] = (fx + sd * .10 * .3 * fl * .5, heel + .70 * fl, .012 * H); J['heel' + nm] = (fx, heel + .06 * fl, 0.)
        J['hip' + nm] = (sd * l['x'][0], np.interp(.47 * H, ZT, cy) if ZT[0] < .47 * H else l['y'][-1], hipz); J['knee' + nm] = (sd * np.interp(kneez, l['zs'], l['c']), np.interp(kneez, l['zs'], l['y']) + .008 * H, kneez)
    # arms: across their own line
    ay = np.interp(.70 * H, ZT, cy) - .006 * H
    for sd, nm in ((1, 'R'), (-1, 'L')):
        a = arms[sd]; line, hw = a['line'], a['hw']; L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]); tot = L[-1]; dirn = np.gradient(line, axis=0); dirn /= np.linalg.norm(dirn, axis=1, keepdims=True); up0 = -float(hw[0]) * .95   # begins with a round shoulder
        def at(j): t = up0 + (tot - up0) * np.asarray(j); return [np.interp(np.maximum(t, 0), L, line[:, i]) + np.minimum(t, 0) * dirn[2, i] for i in (0, 1)], [np.interp(np.maximum(t, 0), L, dirn[:, i]) for i in (0, 1)], np.interp(np.maximum(t, 0), L, hw), t
        wrist = tot * .800
        def ring(j, th, sd=sd, at=at, tot=tot, wrist=wrist):
            (x, z), (dx, dz), w, t = at(j); fl_ = float(ss(wrist - .02 * H, wrist + .03 * H, t)); w = max(w, .0215 * H * fl_); dp = w * (1 - .50 * fl_); r = 1. if t > 0 else math.sqrt(max(0., 1 - (t / up0) ** 2)) * .96 + .012; r *= (1 - .55 * float(ss(tot * .965, tot, t))) * (.80 + .20 * float(ss(0, .12 * H, t))); nx, nz = -dz, dx; s_ = np.sin(th); return np.stack([sd * (x + nx * w * r * s_ * sd * 1.), ay + dp * r * np.cos(th), z + nz * w * r * s_ * sd], -1)
        def bl(Q, N, j, t, sd=sd, at=at):
            (x, z), (dx, dz), w, tt = at(j); u = np.clip(np.sin(t), -.86, .86) * w * sd; X, Z_ = sd * (x - dz * u), z + dx * u; fw_ = ss(-.35, .35, np.cos(t))[..., None]; inner = tt < (pitt[sd])   # over the armpit the inner side looks like the outer one
            u2 = np.where(inner & (u < 0), np.abs(u) * .8, u); X, Z_ = sd * (x - dz * u2), z + dx * u2; return shot(F, toF(X), Z_) * fw_ + shot(K, toK(X), Z_) * (1 - fw_)
        pitt = {s_: float(np.interp(-arms[s_]['pit'], -arms[s_]['line'][:, 1], np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(arms[s_]['line'], axis=0), axis=1))]))) + .015 * H for s_ in (1, -1)}
        tube('arm' + nm, ring, bl, 0, 1.45); pt = lambda d_: (sd * float(np.interp(d_, L, line[:, 0])), float(ay), float(np.interp(d_, L, line[:, 1]))); J['sh' + nm] = pt(0); J['el' + nm] = pt(tot * .43); J['wr' + nm] = pt(wrist); J['tip' + nm] = pt(tot)
    J['pelvis'] = (0, float(np.interp(.52 * H, ZT, cy)), .53 * H); J['spine'] = (0, float(np.interp(.60 * H, ZT, cy)), .60 * H); J['chest'] = (0, float(np.interp(.70 * H, ZT, cy)), .70 * H); J['neck'] = (0, float(yc - .012 * H), .845 * H); J['top'] = (0, float(yc), H)
    # ---- which bone moves which point
    vs, ns, uv, w8, ao, F_, base = [], [], [], [], [], [], 0; skirt = crotch < .42 * H
    for nm, (seg, rin, _) in PART.items():
        o = out[nm]; P, N = o['P'].reshape(-1, 3), o['N'].reshape(-1, 3); m = len(P); w = np.zeros((m, 18)); z = P[:, 2] / H; js = np.repeat(o['js'], seg + 1); th = np.tile(o['th'], rin); dark = np.ones(m)
        if nm == 'trunk':
            a, b, c = ss(.555, .625, z), ss(.64, .73, z), ss(.835, .868, z); w[:, 0] = 1 - a; w[:, 1] = a * (1 - b); w[:, 2] = b * (1 - c); w[:, 3] = c; s = ss(.515, .44, z) * (.80 if skirt else .45); r = ss(-.030, .030, P[:, 0] / H); w[:, 0] *= 1 - s; w[:, 10] += (1 - a) * s * r; w[:, 14] += (1 - a) * s * (1 - r); dark = 1 - .30 * ss(.47, .44, z) * (not skirt) - .18 * np.clip(np.abs(np.sin(th)) - .75, 0, 1) * 4 * ss(.50, .56, z) * ss(.80, .74, z)
        elif nm == 'head': a = ss(.852, .872, z); w[:, 2] = 1 - a; w[:, 3] = a; dark = 1 - .38 * ss(.885, .862, z) * (1 - .3 * np.maximum(0, -np.cos(th)))
        else:
            R_ = nm[-1] == 'R'; o3 = 0 if R_ else 3; o4 = 0 if R_ else 4; ins = -np.sin(th) * (1 if R_ else -1)
            if nm[:3] == 'leg': k_, a_n = kneez / H, .055; a, b = ss(k_ + .042, k_ - .042, z), ss(.062, .040, z); c = ss(.505, .53, z) * .5; w[:, 0] = c; w[:, 10 + o4] = (1 - c) * (1 - a); w[:, 11 + o4] = a * (1 - b); w[:, 12 + o4] = b; dark = 1 - .34 * np.maximum(0, ins) * ss(.12, .40, z) - .22 * ss(crotch / H - .07, crotch / H, z)
            elif nm[:3] == 'arm': tot = 1; t = js; a, b = ss(.40, .52, t), ss(.775, .835, t); c = ss(.13, .0, t) * .75; w[:, 2] = c; w[:, 4 + o3] = (1 - c) * (1 - a); w[:, 5 + o3] = a * (1 - b); w[:, 6 + o3] = b; dark = 1 - .30 * np.maximum(0, ins) * ss(1.0, .3, t)
            else: a = ss(.60, .76, js); w[:, 12 + o4] = 1 - a; w[:, 13 + o4] = a; dark = 1 - .45 * ss(.012, .0, z)
        ix = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, ix, 1); ww /= ww.sum(1, keepdims=True); vs.append(P); ns.append(N); uv.append(o['uv'].reshape(-1, 2)); w8.append((ix, ww)); ao.append(dark)
        for r in range(rin - 1):
            for s in range(seg): a = base + r * (seg + 1) + s; F_ += [(a, a + 1, a + seg + 2), (a, a + seg + 2, a + seg + 1)]
        base += m
    v, nn, uv, ao = map(np.concatenate, (vs, ns, uv, ao)); bi, bw = np.concatenate([a for a, b in w8]), np.concatenate([b for a, b in w8]); F_ = np.array(F_)
    e = np.cross(v[F_[:, 1]] - v[F_[:, 0]], v[F_[:, 2]] - v[F_[:, 0]]); out_ = (e * nn[F_[:, 0]]).sum(1) < 0; F_[out_] = F_[out_][:, ::-1]
    t2 = tex ** 2.2; reg = lambda x, y, w, h: np.median(t2[y:y + h, x:x + w].reshape(-1, 3), 0); gt = q.get('top') or reg(24, 110, 208, 60).tolist(); gl_ = q.get('leg_') or reg(262, 60, 180, 120).tolist()   # the color of what they wear above and below: so that it can be changed without the hair and the hands
    print(q['n'], 'sides', fr_, fl_, 'crotch', round(crotch / H, 3), 'armpit', round(pit / H, 3), 'shoulders', round(arms[1]['line'][0, 0] / H, 3), round(arms[-1]['line'][0, 0] / H, 3), 'waist', round(float(np.interp(.6 * H, ZT, xr - xl)) / H, 3), 'long hair' if long_ else 'short hair', 'deep', round(float(np.interp(.6 * H, ZT, hd * 2)) / H, 3), flush=True)
    return dict(n=q['n'], h=H, J={a: [round(float(x), 4) for x in b] for a, b in J.items()}, v=v, nn=nn, uv=uv, ao=ao, bi=bi, bw=bw, F=F_, tex=np.clip(tex, 0, 1), skirt=bool(skirt), q=q, wear=[[round(float(x), 4) for x in gt], [round(float(x), 4) for x in gl_]])
def write(P, where, cols=8, q_=84):
    rows = (len(P) + cols - 1) // cols; A = np.zeros((rows * S, cols * S, 3), np.float32); blob = b''; who = []; uv, F = P[0]['uv'], P[0]['F']
    for i, p in enumerate(P): assert (p['F'].shape == F.shape); A[i // cols * S:(i // cols + 1) * S, i % cols * S:(i % cols + 1) * S] = p['tex']
    m = len(uv); blob += (np.round(uv / S * 65535).astype('<u2')).tobytes(); fp = len(blob); blob += P[0]['F'].astype('<u2').tobytes(); blob += b'\0' * (-len(blob) % 4)
    for i, p in enumerate(P):
        rec = np.zeros(m, dtype=[('p', '<i2', 3), ('_', '<i2'), ('n', 'i1', 4), ('b', 'u1', 4), ('w', 'u1', 4)]); rec['p'] = np.round(p['v'] * 12000); rec['n'][:, :3] = np.round(p['nn'] * 127); rec['n'][:, 3] = np.round(np.clip(p['ao'], 0, 1) * 127); rec['b'] = p['bi']; w = np.round(p['bw'] * 255).astype(int); w[:, 0] += 255 - w.sum(1); rec['w'] = w; at = len(blob); blob += rec.tobytes(); extra = {k: v for k, v in p['q'].items() if k not in ('f', 'n', 'h')}; who.append(dict(n=p['n'], h=p['h'], J=p['J'], at=at, skirt=p['skirt'], wear=p['wear'], like=extra.get('like', {})))
    head = json.dumps(dict(points=m, faces=len(F) * 3, uv=0, f=fp, cols=cols, rows=rows, parts=[[a, b] for a, b, _ in PART.values()], bones=BONES, who=who), separators=(',', ':')).encode(); head += b' ' * (-(len(head) + 4) % 4); open(where + '/folk.bin', 'wb').write(gzip.compress(struct.pack('<I', len(head)) + head + blob, 9)); Image.fromarray((A * 255 + .5).astype(np.uint8)).save(where + '/folk.webp', 'WEBP', quality=q_, method=6); print(len(P), 'people', m, 'points', len(F), 'faces', os.path.getsize(where + '/folk.bin') // 1024, 'KB and', os.path.getsize(where + '/folk.webp') // 1024, 'KB')
if __name__ == '__main__':
    out, cast = sys.argv[1], json.load(open(sys.argv[2], encoding='utf-8')); only = sys.argv[4:]; src = sys.argv[3]; [q.update(f=os.path.join(src, q['f'])) for q in cast]; P = [body(q) for q in cast if not only or q['n'] in only]; write(P, out)
