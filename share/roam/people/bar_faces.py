"""python bar_faces.py   what a face can do: for everybody in The Last Round (bar_people.py) four looks, put together out of the avatars' own face shapes (Rocketbox, MIT licence): pain, anger, joy, fright.
   -> town/roam/bar-faces.bin: for every point of bar-people.bin, in the same order, 24 small numbers: how far each look moves it (x, y, z) and how far it turns its normal. night-folk.js mixes them"""
import sys, os, json, struct, gzip, pickle, glob, numpy as np; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.argv = sys.argv[:1]
import crowd, rig, bar_people as BP; T = HERE + '/../../../town/roam/'
LOOK = [dict(AU_04_BrowLowerer=1., AU_06_CheekRaiser=.9, AU_07_LidTightener=.8, AU_44_Squint=.5, AU_09_NoseWrinkler=.9, AU_10_UpperLipRaiser=.7, AU_20_LipStretcher=.8, AU_25_LipsPart=.8, AU_26_JawDrop=.45),
        dict(AU_04_BrowLowerer=1.15, AU_05_UpperLidRaiser=.35, AU_07_LidTightener=.5, AU_09_NoseWrinkler=.45, AU_10_UpperLipRaiser=.35, AU_23_LipTightener=.6, AU_17_ChinRaiser=.4, AU_15_LipCornerDepressor=.4),
        dict(AU_06_CheekRaiser=.9, AU_12_LipCornerPuller=1., AU_25_LipsPart=.6, AU_26_JawDrop=.15, AU_01_InnerBrowRaiser=.15),
        dict(AU_01_InnerBrowRaiser=1., AU_02_OuterBrowRaiser=.8, AU_05_UpperLidRaiser=1., AU_25_LipsPart=.7, AU_26_JawDrop=.9, AU_20_LipStretcher=.15)]
Zr = np.diag([-1., -1, 1]); blob = b''; head = {}; old = crowd.finer; keep = {}
def finer(P, N, D, U, W, X, F, sel):
    a = keep['a']; key = {tuple(np.round(p, 6)): i for i, p in enumerate(a['v'])}; i = np.array([key[tuple(np.round(p, 6))] for p in P]); E = np.concatenate([sum(a['K'][k][i] * s for k, s in L.items() if k in a['K']) for L in LOOK], 1); nb = W.shape[1]
    R = old(P, N, D, U, np.hstack([W, E.astype(np.float32)]), X, F, sel); keep['E'] = R[4][:, nb:].copy(); keep['P'], keep['F'], keep['D'] = R[0].copy(), R[6].copy(), R[2].copy(); return (*R[:4], R[4][:, :nb], *R[5:])
crowd.finer = finer; load = rig.load
def load_(f): keep['a'] = load(f); return keep['a']
rig.load = crowd.rig.load = load_; dump = pickle.dump; crowd.pickle = type('p', (), dict(dump=staticmethod(lambda *a: None), load=staticmethod(pickle.load)))
for n in BP.WHO:
    crowd.WHO[n] = dict(n=n, who=BP.WHO[n], clip=[('f_idle_breathe_01' if 'Female' in BP.WHO[n] else 'm_idle_breathe_01', 0, 2.4)], at=(0, 0, 0, 0)); r = crowd.make(n); p = pickle.load(open(f'{BP.OUT}bar-{n}.pkl', 'rb')); assert np.abs(r['P'] - p['P']).max() < 1e-6 and (r['F'] == p['F']).all(), n
    E = keep['E'].reshape(-1, 4, 3); m = len(E); k = np.isin(p['X'], [crowd.KIND[q] for q in ('head', 'eye')])[:m]; E[~k] = 0; n0 = crowd.mean_normals(keep['P'], keep['F']); dN = np.zeros_like(E)
    for j in range(4): dN[:, j] = crowd.mean_normals(keep['P'] + E[:, j], keep['F']) - n0
    dN[~k] = 0; dN = np.clip(dN, -1, 1); E = np.concatenate([E @ Zr, np.zeros((len(p['P']) - m, 4, 3))]); dN = np.concatenate([dN @ Zr, np.zeros((len(p['P']) - m, 4, 3))]); sc = np.abs(E).max((0, 2)) + 1e-9
    F = p['F']; kk = p['X'][F[:, 0]]; cl = np.isin(kk, (crowd.KIND['glass'], crowd.KIND['lens'])); hr = kk == crowd.KIND['hair']; so = ~cl & ~hr; F = np.concatenate([F[so], F[hr], F[cl]]); used, ix = np.unique(F.ravel(), return_index=True); o = used[np.argsort(ix)]
    q = np.concatenate([np.round(E[o] / sc[None, :, None] * 127), np.round(dN[o] * 127)], 2).astype(np.int8).reshape(len(o), 24); some = np.flatnonzero(np.abs(q).max(1) > 0); head[n] = dict(at=len(blob), n=len(some), vn=len(o), scale=np.round(sc, 6).tolist()); blob += some.astype('<u4').tobytes() + q[some].tobytes(); print(n, len(o), len(some), sc.round(4), flush=True)
h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); f = T + 'bar-faces.bin'; open(f, 'wb').write(gzip.compress(b'ROAM' + struct.pack('<I', len(h)) + h + blob, 9)); print('faces', len(blob) / 1e6, 'packed', os.path.getsize(f) / 1e6)
