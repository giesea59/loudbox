"""python less.py ../../../town/roam/bar-people.bin   lighter copies of everybody for further off (`less` in roam-folk.js): the same points, fewer triangles. Points close together that belong to one bone, one stuff and one corner of the picture become one of them."""
import sys, gzip, json, struct, numpy as np
f = sys.argv[1]; b = gzip.decompress(open(f, 'rb').read()); n = struct.unpack('<I', b[4:8])[0]; H = json.loads(b[8:8 + n]); B = bytearray(b[8 + n:]); end = min([len(B)] + [l['i'] for q in H['who'] for l in q.get('less', [])]); B = B[:end]
for q in H['who']:
    V = np.frombuffer(bytes(B[q['v']:q['v'] + q['vn'] * 32]), np.uint8).reshape(-1, 32); lo, hi = np.array(q['lo']), np.array(q['hi']); X = V[:, :6].copy().view(np.uint16).reshape(-1, 3) / 65535 * (hi - lo) + lo; N = V[:, 8:11].view(np.int8) / 127.; U = V[:, 12:16].copy().view(np.uint16).reshape(-1, 2) / 65535; bone = V[:, 16]; kind = V[:, 27]
    I = np.frombuffer(bytes(B[q['i']:q['i'] + q['ni'] * 4]), np.uint32).reshape(-1, 3); hair = np.frombuffer(bytes(B[q['i'] + q['ni'] * 4:q['i'] + (q['ni'] + q['nh']) * 4]), np.uint32); q['less'] = []
    for want, c in ((12000, .011), (5200, .028)):
        a, z = .002, .12
        for _ in range(14):
            s = (a * z) ** .5; ax = np.abs(N).argmax(1); key = np.concatenate([np.floor(X / s + .5), np.stack([bone, kind, (N[:, 1] > 0)], 1), np.floor(U * 4)], 1).astype(np.int32); _, k = np.unique(key, axis=0, return_inverse=True); k = k.ravel(); m = k.max() + 1; cnt = np.bincount(k, minlength=m); mid = np.stack([np.bincount(k, X[:, j], m) / cnt for j in range(3)], 1); d = ((X - mid[k]) ** 2).sum(1); o = np.lexsort((d, k)); first = np.r_[True, k[o][1:] != k[o][:-1]]; rep = o[first]; J = rep[k[I]]; J = J[(J[:, 0] != J[:, 1]) & (J[:, 1] != J[:, 2]) & (J[:, 0] != J[:, 2])]; J = np.unique(np.sort(J, 1), axis=0, return_index=True)[1]; t = len(J)
            if t > want: a = s
            else: z = s
        J = rep[k[I]]; ok = (J[:, 0] != J[:, 1]) & (J[:, 1] != J[:, 2]) & (J[:, 0] != J[:, 2]); J = J[ok]; J = J[np.sort(np.unique(np.sort(J, 1), axis=0, return_index=True)[1])]
        L = np.r_[J.ravel(), hair].astype(np.uint32); q['less'].append(dict(i=len(B), n=int(len(L)), c=c)); B += L.tobytes()
    print(q['n'], len(I), [l['n'] // 3 for l in q['less']], 'cells', round(s * 100, 1), 'cm', 'kinds', np.unique(kind)[:8])
h = json.dumps(H, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); open(f, 'wb').write(gzip.compress(b[:4] + struct.pack('<I', len(h)) + h + bytes(B), 9, mtime=0))
