"""python people/back.py: folk/out/p-<name>.pkl for the light of the street, out of the shipped street-folk.bin (for whoever doesn't have the avatars they were made of): everybody as they stand at the beginning of their clip"""
import gzip, struct, json, numpy as np, pickle, os, sys, math
H = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); APP = os.environ.get('LOUDBOX', '../../') + 'town/roam/'; from PIL import Image
def read(f):
    b = gzip.open(f).read(); n = struct.unpack('<I', b[4:8])[0]; h = json.loads(b[8:8 + n]); o = 8 + n; R = {}
    for q in h['who']:
        r = np.frombuffer(b, np.dtype([('p', '<u2', 3), ('_', '<u2'), ('n', 'i1', 4), ('u', '<u2', 2), ('b', 'u1', 4), ('w', 'u1', 4), ('e', 'u1', 4), ('g', 'i1', 4)]), q['vn'], o + q['v']); F = np.frombuffer(b, '<u4', q['ni'] + q['nh'] + q['ng'], o + q['i']).reshape(-1, 3); S = np.frombuffer(b, '<i2', q['N'] * h['bones'] * 7, o + q['c']).reshape(q['N'], h['bones'], 7) / 32767.; lo, hi = np.array(q['lo']), np.array(q['hi']); R[q['n']] = dict(q=q, r=r, F=F, S=S, P=lo + r['p'] / 65535. * (hi - lo), N=r['n'][:, :3] / 127., h=h)
    return R
def mats(Q): x, y, z, w = (Q / np.linalg.norm(Q, axis=1, keepdims=True)).T; return np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)], 1).reshape(-1, 3, 3)
def pose(p, k=0, at=None):
    M = mats(p['S'][k, :, :4]); X = p['S'][k, :, 4:] * p['q']['xs']; w = p['r']['w'] / 255.; b = p['r']['b']; v = sum(w[:, j:j + 1] * (np.einsum('nij,nj->ni', M[b[:, j]], p['P']) + X[b[:, j]]) for j in range(4)); n = sum(w[:, j:j + 1] * np.einsum('nij,nj->ni', M[b[:, j]], p['N']) for j in range(4)); at = p['q']['at'] if at is None else at; c, s = math.cos(at[3]), math.sin(at[3]); R = np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]]); return v @ R + at[:3], (n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9)) @ R
if __name__ == '__main__':
    os.makedirs(H + '/folk/out', exist_ok=True)
    for n, p in read(APP + 'street-folk.bin').items():
        v, nn = pose(p); K = p['h']['kinds']; X = p['r']['e'][:, 3].astype(int); U = p['r']['u'] / 65535.; col = np.full((len(v), 3), .3)
        for k, ks in (('head', ('head', 'eye')), ('body', ('cloth', 'hand')), ('hair', ('hair',))):
            f = f'{APP}people-{n}-{k}.webp'
            if os.path.exists(f): c = (np.asarray(Image.open(f).convert('RGB').resize((512, 512))) / 255.) ** 2.2; s = np.isin(X, [K[j] for j in ks]); col[s] = c[((1 - U[s, 1]) * 511).astype(int), (U[s, 0] * 511).astype(int)]
        pl = (X >= 4) & (X != K['hair']); a = np.round(U[pl, 0] * 65535).astype(int); col[pl] = (np.stack([a // 256, a % 256, np.round(U[pl, 1] * 255)], 1) / 255.) ** 2.2
        pickle.dump(dict(n=n, wv=v, wn=nn, F=p['F'].astype(int), col=col, kind=np.array([1, 0, 0, 7, 13, 9, 8, 3, 13, 12, 11, 1, 1, 8])[X], at=p['q']['at'], lamp=None, walk=bool(p['q']['walk'])), open(f'{H}/folk/out/p-{n}.pkl', 'wb')); print(n, v.min(0).round(2), v.max(0).round(2), 'at', np.round(p['q']['at'], 2))
