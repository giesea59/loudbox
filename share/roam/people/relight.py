"""python people/relight.py: new light for the people of the street, out of bake.py's folk/out/s<k>.npz into street-folk.bin (what crowd.py's lit() does, for whoever has only the shipped file). Everything else in the file stays as it is"""
import gzip, struct, json, math, pickle, numpy as np, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from back import read, pose, H, APP; sys.path.insert(0, H); import pack
f = APP + 'street-folk.bin'; b = bytearray(gzip.open(f).read()); n = struct.unpack('<I', b[4:8])[0]; h = json.loads(bytes(b[8:8 + n])); o = 8 + n; LTOP, LPOW = h['top']; K = h['kinds']; P = read(f); G = json.load(open(H + '/gain-street.json')); S = [np.load(f'{H}/folk/out/s{k}.npz') for k in range(3)]; nm = lambda v: v / (np.linalg.norm(v, axis=1, keepdims=True) + 1e-12)
for q in h['who']:
    N = q['n']
    if q['walk']: continue
    p = P[N]; wv, wn = pose(p); wv, wn = wv.astype(np.float32), wn.astype(np.float32); X = p['r']['e'][:, 3].astype(int); g_ = G.get(pack.zone(wv.mean(0)), 1.); L = [np.maximum(np.asarray(s[N], np.float32), 0) * g_ for s in S]; assert len(L[0]) == len(wv); col = pickle.load(open(f'{H}/folk/out/p-{N}.pkl', 'rb'))['col']
    med = [np.quantile(l @ [.3, .6, .1], .995) for l in L]; L = [l * np.minimum(1, m / np.maximum(l @ np.array([.3, .6, .1], np.float32), 1e-6))[:, None].astype(np.float32) for l, m in zip(L, med)]
    sk = np.nonzero(np.isin(X, (K['head'], K['hand'])))[0]; new = [l.copy() for l in L]   # light goes a few millimetres into skin and comes out beside: more so the red
    for c in range(0, len(sk), 800):
        i = sk[c:c + 800]; D = ((wv[i][:, None] - wv[sk][None]) ** 2).sum(2); al = (wn[i] @ wn[sk].T) > .3
        for ch, r_ in enumerate((.0055, .003, .002)): w = np.exp(-D / r_ ** 2) * al; w /= np.maximum(w.sum(1, keepdims=True), 1e-9); [new[k].__setitem__((i, ch), w @ L[k][sk, ch]) for k in range(3)]
    L = new; hr = np.nonzero(X == K['hair'])[0]
    if len(hr):   # and through hair
        al = col @ [.3, .6, .1]; cap = np.nonzero((X == K['head']) & (al < .40 * q['skin']))[0] if q['skin'] > .09 else np.zeros(0, int); to = np.r_[hr, cap]; L0 = [l.copy() for l in L]
        for c in range(0, len(to), 800): t = to[c:c + 800]; D = ((wv[t][:, None] - wv[hr][None]) ** 2).sum(2); w = np.exp(-D / .055 ** 2) * (.12 + np.clip(wn[t] @ wn[hr].T, 0, 1)); w /= np.maximum(w.sum(1, keepdims=True), 1e-9); mix = np.where(np.isin(t, cap), .6, .92)[:, None]; [L[k].__setitem__(t, (1 - mix) * L0[k][t] + mix * (w @ L0[k][hr])) for k in range(3)]
    Y = np.array([.3, .6, .1]); e = np.where(np.abs(wn[:, 2:]) > .9, [[1., 0, 0]], [[0, 0, 1.]]); t = nm(np.cross(wn, e)); bt = np.cross(wn, t); AX = [(math.sqrt(2 / 3), 0), (-1 / math.sqrt(6), 1 / math.sqrt(2)), (-1 / math.sqrt(6), -1 / math.sqrt(2))]; E = sum(L) / 3; g = sum((t * a[0] + bt * a[1]) * (l @ Y)[:, None] for l, a in zip(L, AX)) / np.maximum(E @ Y, .004)[:, None]; g = g / np.maximum(1, np.linalg.norm(g, axis=1) / .98)[:, None]
    a = o + q['v']; r = np.frombuffer(b, np.uint8, q['vn'] * 32, a).reshape(-1, 32).copy(); r[:, 24:27] = np.round(np.clip(E / LTOP, 0, 1) ** (1 / LPOW) * 255); r[:, 28:31] = np.round(np.clip(g, -1, 1) * 127).astype(np.int8).view(np.uint8); b[a:a + r.size] = r.tobytes(); print(N, 'light', E.mean(0).round(3))
open(f, 'wb').write(gzip.compress(bytes(b), 9)); print(os.path.getsize(f) / 1e6, 'MB')
