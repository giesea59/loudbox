# python table.py <folder with the json files> <repo> <out folder> : sorts what was measured into sizes and writes SIZES.md and sizes.csv
import sys, os, json, glob, math, csv, re, hashlib
from PIL import Image
import numpy as np
Image.MAX_IMAGE_PIXELS = None
src, repo, out = sys.argv[1:4]
FMT4 = 4
PEOPLE = re.compile(r'(arena-people-|town/roam/(people|street-folk)-|games/(people|ski-man|boxing-man|sparring))')
STALE = re.compile(r'rooms/storm')   # the laptop holds a newer tornado and truck than this version
cache_f = os.path.join(src, 'detail.json'); cache = json.load(open(cache_f)) if os.path.exists(cache_f) else {}

def detail(name):
    """how far the picture can be halved before one can tell, going by the picture alone: 0 not at all, 1 once, ... ; and whether it is one flat color"""
    f = os.path.join(repo, name)
    if name in cache: return cache[name]
    if not os.path.isfile(f): return None
    try: im = Image.open(f).convert('RGBA')
    except Exception: return None
    a = np.asarray(im); w, h = im.size
    if a[..., 3].min() == 255: a = a[..., :3]; im = im.convert('RGB')
    flat = float(max(a[..., c].std() for c in range(a.shape[2])))
    n = 0; step = max(1, (w * h) // 1500000); ref = a.reshape(-1, a.shape[2])[::step].astype(np.int16)
    while min(w >> (n + 1), h >> (n + 1)) >= 4 and n < 8:
        s = im.resize((w >> (n + 1), h >> (n + 1)), Image.BOX).resize((w, h), Image.BILINEAR); d = np.abs(np.asarray(s).reshape(-1, a.shape[2])[::step].astype(np.int16) - ref)
        if d.std() > 1.6 or d.mean() > 1.2 or np.percentile(d, 99.5) > 7: break
        n += 1
    cache[name] = [n, round(flat, 2)]; return cache[name]

def label(s): return 'solid color' if s <= 32 else '512' if s <= 768 else '1K' if s <= 1536 else '2K' if s <= 3072 else '4K' if s <= 5120 else '4K+'
rows, scenes = [], []
for f in sorted(glob.glob(os.path.join(src, '*.json'))):
    if os.path.basename(f) == 'detail.json' : continue
    r = json.load(open(f)); key = re.sub(r'^(room|game)-', '', os.path.basename(f)[:-5]); group = 'street' if key.startswith('street-') else r['scene']; scenes.append((group, r))
by = {}
for g, r in scenes: by.setdefault(g, []).append(r)
def merge(l):
    m = {}
    for r in l:
        k_ = {}
        for i, t in enumerate(r['textures']):
            k = (t['name'], t['kind'], t['w'], t['h'], t['layers']); j = k_.get(k, 0); k_[k] = j + 1; k = k + (j,)
            if k not in m: m[k] = dict(t); continue
            o = m[k]
            for q in ('r', 'usual'):
                if t.get(q) is not None and (o.get(q) is None or t[q] < o[q]):
                    o[q] = t[q]
                    if q == 'r': o['where'] = t['where']
            o['px'] = max(o['px'], t['px']); o['seen'] += t['seen']; o['used'] = o['used'] or t['used']; o['dead'] = o['dead'] and t['dead']
            if t.get('lay'):
                L = o.setdefault('lay', {}) or {}
                for z, q in t['lay'].items():
                    p = L.setdefault(z, q)
                    for a in ('r', 'usual'):
                        if q.get(a) is not None and (p.get(a) is None or q[a] < p[a]): p[a] = q[a]
                o['lay'] = L
    return list(m.values())
def drop(r): return 0 if r is None or r <= 0 else max(0, int(math.floor(math.log2(r * 1.08))))
def judge(t, name, r, layers=1):
    """-> (halvings, why)"""
    d = detail(name) if name else None; dd = d[0] if d else 0; flat = d and d[1] < 2.2
    if PEOPLE.search(name or ''): return 0, 'photographed people: stays'
    if t.get('exact'): return 0, 'read number by number: stays'
    if r is None: return (0, 'on, but never seen' if t['used'] else 'loaded, never drawn')
    n = drop(r); L = max(t['w'], t['h'])
    if flat: return int(math.log2(L)), 'one flat color'
    if dd > n: return dd, 'too little detail in the picture'
    if n: return n, 'never seen larger'
    if r < .7: return 0, 'even larger would show'
    return 0, 'just right'
KIND = {'file': '', 'painted': ' (painted by code)', 'made': ' (made on the card)', 'other': '', 'numbers': ''}
res = {}
for g, l in by.items():
    T = [t for t in merge(l) if t['kind'] not in ('live', 'numbers') and not t['float'] and not (t['dead'] and t['r'] is None)]; rs = []
    seen_names = {}
    for t in T:
        base = t['name']; nm = base if t['kind'] == 'file' else (re.sub(r'^made from ', '', base) if base.startswith('made from ') and ' + ' not in base else '')
        parts = []
        if t.get('lay') and t['layers'] > 1 and t.get('names') and len(set(t['names'].values())) > 1:
            for z in sorted(t['lay'].keys() | t['names'].keys(), key=int): q = t['lay'].get(z, {}); parts.append((t['names'].get(z, f'{base} layer {z}'), q.get('r'), q.get('usual'), q.get('where', ''), t['bytes'] / t['layers'], 1, q.get('px', 0)))
        else: parts.append((base, t['r'], t.get('usual'), t['where'], t['bytes'], t['layers'], t['px']))
        for name, r, u, where, b, n_, px in parts:
            fn = name if t['kind'] == 'file' else nm; h, why = judge({**t}, fn, r); L = max(t['w'], t['h']); need = None if r is None else L / r; stay = b / 4 ** h
            if h >= math.log2(L) - 5: stay = min(stay, 1e-4 * b)
            rs.append(dict(scene=g, name=name + KIND.get(t['kind'], ''), size=f"{t['w']}x{t['h']}" + (f' x{n_}' if n_ > 1 else ''), bytes=b, need=need, usual=None if u is None else L / u, sug=(f"{max(1, t['w'] >> h)}x{max(1, t['h'] >> h)}" if h and L >> h > 32 else 'solid color' if h else 'as it is'), label=label(L >> h), save=b - stay, why=why, where=where, measured=r is not None, h=h, px=px))
    m = {}   # the same line many times over (labels, sheets of covers): once, with how often
    for x in rs:
        k = (x['name'], x['size'], x['sug'], x['why']) if '(painted' in x['name'] or '(made' in x['name'] or x['name'].startswith('made in') else (id(x),)
        if k in m: o = m[k]; o['bytes'] += x['bytes']; o['save'] += x['save']; o['times'] += 1; o['need'] = max(o['need'] or 0, x['need'] or 0) or None
        else: m[k] = x; x['times'] = 1
    res[g] = sorted(m.values(), key=lambda x: -x['bytes'])
json.dump(cache, open(cache_f, 'w'))
MB = lambda b: f'{b / 1e6:.1f}' if b < 1e8 else f'{b / 1e6:.0f}'
tot = {g: (sum(x['bytes'] for x in l), sum(x['save'] for x in l)) for g, l in res.items()}; order = sorted(res, key=lambda g: -tot[g][0])
json.dump({'tot': tot, 'order': order}, open(os.path.join(src, 'totals.txt'), 'w'))
os.makedirs(out, exist_ok=True)
with open(os.path.join(out, 'sizes.csv'), 'w', newline='') as f:
    w = csv.writer(f); w.writerow(['scene', 'texture', 'size now', 'times', 'MB now', 'needed, longest side (closest look, window 2560 wide)', 'needed at the usual places', 'suggested', 'class', 'MB saved', 'why', 'closest look at', 'measured'])
    for g in order:
        for x in res[g]: w.writerow([g, x['name'], x['size'], x['times'], round(x['bytes'] / 1e6, 2), '' if x['need'] is None else round(x['need']), '' if x['usual'] is None else round(x['usual']), x['sug'], x['label'], round(x['save'] / 1e6, 2), x['why'], x['where'], 'yes' if x['measured'] else 'no'])
def info(g): l = by[g]; return l[0]
NICE = {'street': 'Lantern Lane and Crown Street'}
L = ['## All scenes', '', '| Scene | Measured | Pictures looked at | Texture memory, MB | Could go, MB | Of that: never drawn, MB |', '|---|---|---|---|---|---|']
for g in order:
    never = sum(x['bytes'] for x in res[g] if x['why'] == 'loaded, never drawn'); v = sum(r.get('views') or 0 for r in by[g]); ok = any(x['measured'] for x in res[g]); L.append(f"| {NICE.get(g, g)} | {'yes' if ok else 'no'} | {v} | {MB(tot[g][0])} | {MB(tot[g][1])} | {MB(never)} |")
L += ['', '"Never drawn" is memory of textures that lay on the card but were in none of the pictures looked at. It is not part of "Could go".', '']
for g in order:
    big = [x for x in res[g] if x['bytes'] > 1.2e6 or x['save'] > .8e6]; small = [x for x in res[g] if x not in big]
    L += [f'## {NICE.get(g, g)}', '', f"{MB(tot[g][0])} MB, {MB(tot[g][1])} MB could go." + (' The laptop has a newer version of this one (tornado, truck): may be out of date.' if STALE.search('rooms/' + g) else ''), '', '| Texture | Now | MB | Needed | Suggested | Class | Saves, MB | Why |', '|---|---|---|---|---|---|---|---|']
    for x in big: L.append(f"| {x['name'].replace('town/roam/', '').replace('rooms/', '').replace('games/', '')}{' ×%d' % x['times'] if x['times'] > 1 else ''} | {x['size']} | {MB(x['bytes'])} | {'not reached' if x['need'] is None else round(x['need'])} | {x['sug']} | {x['label']} | {MB(x['save']) if x['save'] > 5e4 else ''} | {x['why']} |")
    if small: L.append(f"| {len(small)} small ones (see sizes.csv) | | {MB(sum(x['bytes'] for x in small))} | | | | {MB(sum(x['save'] for x in small))} | |")
    L.append('')
open(os.path.join(out, 'SIZES.body.md'), 'w').write('\n'.join(L)); print('\n'.join(L[:60])); print('all', MB(sum(t[0] for t in tot.values())), 'could go', MB(sum(t[1] for t in tot.values())))
