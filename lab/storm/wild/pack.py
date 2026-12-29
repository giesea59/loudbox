"""all of it into one file: python pack.py <games folder> -> storm-wild.bin (deflated: length, a list as json, then numbers)"""
import sys, json, zlib, struct, numpy as np, bird
R = .75; blob = []; at = 0; meta = {'R': R, 'birds': {}}
def put(a):
    global at
    b = a.tobytes(); b += b'\0' * (-len(b) % 4); blob.append(b); o = at; at += len(b); return o
for name in bird.KINDS:
    K = bird.KINDS[name]; L = []
    for lv in range(3):
        M = bird.make(name, lv); n = len(M['P']); i16 = lambda a, r: np.round(np.clip(a / r, -1, 1) * 32767).astype('<i2')
        A = np.zeros(n, np.dtype([('p', '<i2', 4), ('n', 'i1', 4), ('u', 'u1', 4), ('r', '<i2', 2)])); A['p'][:, :3] = i16(M['P'], R); A['p'][:, 3] = i16(M['k'], 1); A['n'][:, :3] = np.round(M['N'] * 127); A['n'][:, 3] = np.round(np.clip(M['f'] / .32, 0, 1) * 127); A['u'][:, :2] = np.round(np.clip(M['U'], 0, 1) * 255); A['u'][:, 2] = M['part']; A['r'] = i16(M['root'], R)
        L.append({'n': n, 'k': int(M['T'].size), 'v': put(A), 'x': put(M['T'].astype('<u2'))})
    meta['birds'][name] = {'lv': L, 'sh': [round(float(v), 4) for v in M['sh']], 'wr': [round(float(v), 4) for v in M['wrist']], 'leg': K['leg'], 'neck': K['neck'][0], 'span': K['span'], 'top': K['body'][4][1]}
j = json.dumps(meta, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); raw = struct.pack('<II', 1, len(j)) + j + b''.join(blob); z = zlib.compress(raw, 9); open(sys.argv[1] + '/storm-wild.bin', 'wb').write(z); print('storm-wild.bin', len(raw), '->', len(z))
