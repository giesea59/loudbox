"""python people/hands.py <from> <to>: puts the tram driver's hands down on what he drives with: the right one round the knob of his handle, the left one on the rim of the brake wheel"""
import gzip, struct, json, numpy as np, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from back import read
A, B = sys.argv[1:3]; p = read(A)['driver']; q = p['q']; S = p['S'].copy(); xs = q['xs']; X = S[..., 4:] * xs
for up, rest, d in ((12, range(13, 30), (.004, .002, -.016)), (35, range(36, 53), (.0, -.002, -.022))): X[:, up] += np.array(d) * .5; X[:, list(rest)] += np.array(d)
nx = max(xs, float(np.abs(X).max()) * 1.001); S[..., 4:] = X / nx; b = bytearray(gzip.open(A).read()); n = struct.unpack('<I', b[4:8])[0]; h = json.loads(bytes(b[8:8 + n])); o = 8 + n; w = next(x for x in h['who'] if x['n'] == 'driver'); assert not w.get('down'); w['xs'] = nx; w['down'] = 1; a = o + w['c']; d = np.round(S * 32767).astype('<i2').tobytes(); b[a:a + len(d)] = d
t = json.dumps(h, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4); open(B, 'wb').write(gzip.compress(bytes(b[:4]) + struct.pack('<I', len(t)) + t + bytes(b[o:]), 9)); print('hands down')
