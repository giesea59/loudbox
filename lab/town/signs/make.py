# make.py: writes test/worldmenu/ring/signs.json: every surface of the town that can carry a name (what the fields mean: README.txt)
import json, os, math
OUT = []
MAT = dict(brick=[.20, .125, .10], dark=[.10, .085, .08], concrete=[.36, .35, .33], wood=[.16, .115, .09], gray=[.26, .24, .22], metal=[.30, .33, .37], slate=[.14, .16, .19], stone=[.42, .39, .35], snow=[.86, .87, .90], ice=[.62, .72, .72], sand=[.30, .25, .20], grass=[.075, .105, .045], sail=[.78, .75, .68], white=[.76, .75, .72], red=[.24, .05, .045], asphalt=[.08, .08, .085], plaster=[.48, .46, .42], rock=[.17, .16, .155], redrock=[.33, .19, .12], tin=[.27, .20, .18], water=[.12, .30, .32], paper=[.80, .74, .62], gold=[.30, .22, .12])
WARM, COOL, HALO = [1., .62, .30], [.86, .93, 1.], [1., .84, .62]
def box(q, m=6, mx=None): xs, ys = [p[0] for p in q], [p[1] for p in q]; x0, y0 = int(math.floor(min(xs) - m)), int(math.floor(min(ys) - (mx or m))); return [max(0, x0), max(0, y0), int(math.ceil(max(xs) + m)) - max(0, x0), int(math.ceil(max(ys) + (mx or m))) - max(0, y0)]
def grow(q, a, b): cx, cy = sum(p[0] for p in q) / 4, sum(p[1] for p in q) / 4; e = [(q[1][0] - q[0][0] + q[2][0] - q[3][0]) / 4, (q[1][1] - q[0][1] + q[2][1] - q[3][1]) / 4]; f = [(q[3][0] - q[0][0] + q[2][0] - q[1][0]) / 4, (q[3][1] - q[0][1] + q[2][1] - q[1][1]) / 4]; return [[round(p[0] + s * e[0] * a + t * f[0] * b, 1), round(p[1] + s * e[1] * a + t * f[1] * b, 1)] for p, (s, t) in zip(q, ((-1, -1), (1, -1), (1, 1), (-1, 1)))]
def face(kind, draw, q, mat='brick', ppm=40, look=None, wear=None, x=None, lamps=0, top=False, gain=1., color=WARM, rest=None, ink=None, **o):
    if o.get('built'):   # where its panel really lies (rig.py)
        j = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'built', o['built'] + '.json'); j = json.load(open(j)) if os.path.exists(j) else {}; q = j.get('quad') or q
    W = (math.dist(q[0], q[1]) + math.dist(q[3], q[2])) / 2; H = (math.dist(q[0], q[3]) + math.dist(q[1], q[2])) / 2; k = max(3.2, min(8, 1900 / W, 1900 / H)); f = dict(kind=kind, draw=draw, quad=[[round(a, 1), round(b, 1)] for a, b in q], ink=ink or [round(W * k), round(H * k)], size=[round(W / ppm, 2), round(H / ppm, 2)], albedo=MAT[mat] if isinstance(mat, str) else mat)
    f['wear'] = wear or dict(paint=[.34, .6, 0, .95], burn=[.34, 0, 0, .97], carve=[.18, 1.1, 0, .7]).get(kind, [0, 0, 0, 1]); f['x'] = x or dict(paint=[1, 1, 1, 0], carve=[1.5, .25, .9, 0], neon=[1, 1, 0, 0], light=[.8, .02, .10, 0], lit=[1.15, .8, 0, 0], screen=[1.2, 0, 1., 0], print=[1.5, .2, 0, 0]).get(kind, [1, 1, 1, 1])
    f['rest'] = rest if rest is not None else dict(neon=.72, light=.55, lit=.3, screen=0, box=0).get(kind, .28); m = 6
    if look: f['look'] = look
    if lamps: h, w = H / ppm, W / ppm; f['lamps'] = [dict(at=[round(w * (i + .5) / lamps, 2), round(-.14 * h if top else 1.14 * h, 2), round(.6 * h, 2)], to=[0, .8 if top else -.8, -1], wide=-.1, power=round(.55 * h * h * gain, 3), color=color) for i in range(lamps)]; f.setdefault('ground', [grow(q, .10, .20)]); f['soft'] = round(max(5, H * .34), 1); m = max(10, H * .5 + 14)
    if kind == 'neon': m = max(26, H * .5)
    if kind == 'carve': m = max(m, 26 if f['x'][3] else 9)
    if o.pop('tight', 0): f['ground'] = [grow(q, .05, .10)]; f['soft'] = 1.2; f.pop('tight', 0)
    f.update(o); f.setdefault('box', box(q, m)); return f
SIZES = {v['id']: (v['w'], v['h']) for v in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../test/worldmenu/ring/places.json')))['views']}
def sign(id, view, land, what, size, *faces, place=None):
    s = dict(id=id, view=view, land=land, what=what, size=size); place and s.update(place=place); s['faces'] = list(faces); assert id not in [t['id'] for t in OUT], id; OUT.append(s)
    for f in s['faces']: b, (w, h) = f['box'], SIZES[view]; b[2], b[3] = min(b[2], w - b[0]), min(b[3], h - b[1])   # nothing beyond the picture
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'surfaces.py')).read())
for k in [*CORNER, *FROM, *GUEST]:
    if k not in [s['id'] for s in OUT]: print('no such sign:', k)
for s in OUT:   # which corner of its land, from how many artists on, whether it is the land's place for guests, how many it takes at once
    i = s['id']; i in CORNER and s.update(corner=CORNER[i]); i in FROM and s.update({'from': FROM[i]}); i in GUEST and s.update(guest=1); all(f['kind'] in ('light', 'carve') or f.get('draw') in ('sparks', 'stones') for f in s['faces']) and s.update(bare=1); n = [f['look']['n'] for f in s['faces'] if f.get('draw') == 'rowOf']; n and s.update(takes=n[0]); F = s.pop('faces'); s['faces'] = F
P = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../test/worldmenu/ring/signs.json')
json.dump(dict(note='Surfaces of the town that carry a name or a sleeve, in pixels of the ring pictures. Fields: lab/town/signs/README.txt. Written by lab/town/signs/make.py', signs=OUT), open(P, 'w'), separators=(',', ':'))
n = {}; [n.setdefault(s['land'], []).append(s['size']) for s in OUT]; print(len(OUT), 'signs,', sum(len(s['faces']) for s in OUT), 'faces;', ' '.join(f"{k} {len(v)} ({v.count(1)}/{v.count(2)}/{v.count(3)})" for k, v in n.items()), os.path.getsize(P) // 1024, 'KB')
