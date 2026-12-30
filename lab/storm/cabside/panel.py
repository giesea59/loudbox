"""Tools for what lies before the driver (front.py): flat places with their own measure, plates, frames, instruments, letters, things that move.
Truck's measure as in kit.py: x right, y ahead, z up, metres from the eye."""
import bpy, bmesh, numpy as np, math, os
import kit
from kit import *
CT, ST = math.cos(math.radians(10.2)), math.sin(math.radians(10.2))
def tocab(p): p = np.asarray(p, float); return np.stack([p[..., 0], CT * p[..., 1] - ST * p[..., 2], ST * p[..., 1] + CT * p[..., 2]], -1)
def totruck(p): p = np.asarray(p, float); return np.stack([p[..., 0], CT * p[..., 1] + ST * p[..., 2], -ST * p[..., 1] + CT * p[..., 2]], -1)
def part(k): COL[0] = k
class Fr:
    """a flat place: o its middle, x to the right in it, n out of it towards who looks; F(a, b, h) a point: right, up, out"""
    def __init__(s, o, n=(0, -1, 0), x=(1, 0, 0)): s.o = np.array(o, float); s.n = un(n); x = np.array(x, float); s.x = un(x - s.n * np.dot(x, s.n)); s.y = np.cross(s.n, s.x); s.R = np.stack([s.x, s.y, s.n], 1)
    def __call__(s, a, b=0., h=0.): return s.o + s.x * a + s.y * b + s.n * h
    def off(s, a, b=0., h=0., turn=0., tip=0., yaw=0.):
        """another one lying in it: turned in its plane, tipped (its upper edge back), turned aside"""
        R = s.R @ rot('z', turn) @ rot('y', yaw) @ rot('x', -tip); return Fr(s(a, b, h), R[:, 2], R[:, 0])
    def quad(s, a0, b0, a1, b1, h=.0008):
        """for the game: upper left, upper right, lower right, lower left, in the cab's measure"""
        return [[round(float(v), 5) for v in tocab(s(a, b, h))] for a, b in ((a0, b1), (a1, b1), (a1, b0), (a0, b0))]
def rrect(w, h, r, n=64):
    """the edge of a rectangle with round corners round 0: the corners get their own points, n in all"""
    r = min(r, w / 2, h / 2); k = max(2, n // 4 - 1); q = []
    for i, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        for a in np.linspace(0, math.pi / 2, k + 1): t = a + i * math.pi / 2; q.append((sx * (w / 2 - r) + r * math.cos(t), sy * (h / 2 - r) + r * math.sin(t)))
    return np.array(q)
def N_(n): return max(16, n // 4) if LOW[0] else n
def slab(name, F, w, h, r, d, mat, bev=.0015, back=0., n=72, dish=0.):
    """a plate with round corners, d thick, its front edge broken; dish: how far its middle lies back"""
    n = N_(n); rows = [[F(x, y, back) for x, y in rrect(w, h, r, n)], [F(x, y, d - bev - .0004) for x, y in rrect(w, h, r, n)]]
    for t in ((1.,) if LOW[0] else np.linspace(0, 1, 5)): a = t * math.pi / 2; e = bev * (1 - math.cos(a)); rows.append([F(x, y, d - bev + bev * math.sin(a)) for x, y in rrect(w - 2 * e, h - 2 * e, max(r - e, 1e-4), n)])
    for e in ((bev + .0006, bev + .004) if not LOW[0] else ()): rows.append([F(x, y, d) for x, y in rrect(w - 2 * e, h - 2 * e, max(r - e, 1e-4), n)])
    if dish: rows += [[F(x, y, d - dish) for x, y in rrect(w - 2 * e, h - 2 * e, max(r - e, 1e-4), n)] for e in (bev + .006, bev + .010)]; d -= dish
    rows.append([F(0, 0, d)] * len(rows[0])); return grid(name, rows, mat, closed=(False, True))
def frame(name, F, w, h, r, iw, ih, ir, d, mat, bev=.0015, deep=None, n=96, at=(0, 0)):
    """a plate with a window in it (iw x ih, round ir, its middle at `at`). deep: how far the inner edge goes back"""
    n = N_(n); O = lambda e, z: [F(x, y, z) for x, y in rrect(w - 2 * e, h - 2 * e, max(r - e, 1e-4), n)]; I = lambda e, z: [F(x + at[0], y + at[1], z) for x, y in rrect(iw - 2 * e, ih - 2 * e, max(ir - e, 1e-4), n)]; rows = [O(0, 0), O(0, d - bev)]; T = (1.,) if LOW[0] else np.linspace(0, 1, 5)
    rows += [O(bev * (1 - math.cos(t * 1.5708)), d - bev + bev * math.sin(t * 1.5708)) for t in T]
    if not LOW[0]: rows += [O(bev + .0006, d), I(-bev - .0006, d)]
    rows += [I(-bev * (1 - math.sin(t * 1.5708)), d - bev + bev * math.cos(t * 1.5708)) for t in ((0., 1.) if LOW[0] else np.linspace(0, 1, 5))]; rows.append(I(0, d - (deep if deep is not None else d))); return grid(name, rows, mat, closed=(False, True))
def disc(name, F, r, mat, h=0., n=48): return turned(name, [(0, h), (r, h)], F(0, 0, 0), F.n, mat, n)
def gauge(F, r, M, rim, face=None, depth=.012, lip=.10, glass=True):
    """a round dial: rim, a dark throat, the face deep in it. Gives its quad"""
    turned('rim', [(r * .985, -.012), (r * (1 + lip), -.010), (r * (1 + lip), depth - .003), (r * (1 + lip * .85), depth), (r * (1 + lip * .35), depth + .0012), (r * 1.01, depth - .0004), (r * .985, depth - .003)], F(0, 0, 0), F.n, rim, 72); turned('throat', [(r * .985, depth - .003), (r * .95, .001)], F(0, 0, 0), F.n, M['void'], 60); disc('face', F, r * .96, face or M['dial'], .0006, 60); return F.quad(-r, -r, r, r, .0016)
_F = {}
def text(s, F, size, mat, a=0., b=0., h=.0004, font='road', al='CENTER', thick=.0002, wide=1.):
    """printed letters lying on a place; b: the middle of their height"""
    if LOW[0]: return
    p = os.path.join(os.environ.get('FONTS', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fonts')), font + '.ttf'); f = _F.get(font) or _F.setdefault(font, bpy.data.fonts.load(p)); c = bpy.data.curves.new('t', 'FONT'); c.body = s; c.font = f; c.size = size; c.align_x = al; c.align_y = 'CENTER'; c.extrude = thick; c.resolution_u = 4; o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); V = np.array([v.co[:] for v in me.vertices]); Fc = [tuple(q.vertices) for q in me.polygons]; bpy.data.objects.remove(o)
    if not len(V): return
    return add('text', [F(a + v[0] * wide, b + v[1], h + v[2]) for v in V], Fc, mat, smooth=False, flip=False)
def bolt6(at, ax, m, r=.0065, wash=True):
    """a bolt with six sides"""
    ax = un(ax); u = un(np.cross(ax, [0, 0, 1] if abs(ax[2]) < .9 else [0, 1, 0])); v = np.cross(ax, u); at = np.asarray(at, float)
    if wash: turned('washer', [(0, .0014), (r * 1.45, .0014), (r * 1.55, 0)], at, ax, m, 26)
    if LOW[0]: return
    a0 = (abs(float(at[0]) * 977 + float(at[2]) * 613) % 1); q = [(0, .0072), (r * .74, .0070), (r * .96, .0056), (r * .96, .0010)]; grid('hex', [[at + ax * h * (r / .0065) + (u * math.cos(a0 + i * 1.0472) + v * math.sin(a0 + i * 1.0472)) * k for i in range(6)] for k, h in q], m, closed=(False, True), smooth=False)
def cable(name, pts, r, mat, n=40, k=10): return tube(name, curve(pts, 8 if LOW[0] else n), r, mat, k)
def coil(name, a, b, turns, R, r, mat, sag=.0):
    """a coiled cord from a to b"""
    a, b = np.array(a, float), np.array(b, float); d = b - a; t = un(d); u = un(np.cross(t, [0, 0, 1])); v = np.cross(t, u); m = 24 if LOW[0] else int(turns * 16); return tube(name, [a + d * s + np.array([0, 0, -sag * 4 * s * (1 - s)]) + (u * math.cos(s * turns * 6.2832) + v * math.sin(s * turns * 6.2832)) * R * min(1, 12 * s, 12 * (1 - s)) for s in np.linspace(0, 1, m)], r, mat, 8)
def strap(name, pts, w, side, mat, thick=.0012, n=40):
    """a flat band along a way; side: which way it is broad"""
    q = curve(pts, 8 if LOW[0] else n); s = un(side); return tube(name, q, lambda t: [(-w / 2, -thick), (w / 2, -thick), (w / 2, thick), (-w / 2, thick)], mat, up=np.cross(un(q[1] - q[0]), s) if False else None) if False else grid(name, [[p - s * w / 2, p + s * w / 2] for p in q], mat)
# ---------- more of what things are made of ----------
def crackle(name, col, rough=.55, size=900., k=.0006, worn=.8):
    """paint that shrank into a skin of small wrinkles; bare where it is touched"""
    def f(n):
        a = n.ns(size, 2, .5, 3); w = n.m('ABSOLUTE', n.m('SUBTRACT', a, .5)); w = n.ss(.0, .11, w); e = n.edge(.004); ch = n.ss(.52, .66, n.m('MULTIPLY', e, n.m('ADD', .45, n.m('MULTIPLY', n.ns(55, 4, .6, 9), 1.)))); ch = n.m('MULTIPLY', ch, worn); c = n.mix(w, tuple(q * .55 for q in col), col); c = n.mix(n.m('MULTIPLY', n.ss(.45, .75, n.ns(14, 4, .6, 5)), .22), c, (.10, .085, .06)); c = n.mix(n.m('MULTIPLY', n.ss(.92, .4, n.hole(.03)), .7), c, tuple(q * .18 for q in col)); c = n.mix(ch, c, (.34, .32, .29)); n.out(c, n.mix(ch, (rough,) * 3, (.36,) * 3), n.m('MULTIPLY', ch, .9), n.bump(n.m('SUBTRACT', w, ch), k, .9))
    return material(name, f)
def hammer(name, col, rough=.34, size=170.):
    """hammered enamel, as on old boats and test sets"""
    def f(n):
        v = n.new('ShaderNodeTexVoronoi', feature='SMOOTH_F1'); n.lk(n.g.outputs['Position'], v.inputs['Vector']); v.inputs['Scale'].default_value = size; d = v.outputs[0]; e = n.edge(.004); ch = n.ss(.50, .62, n.m('MULTIPLY', e, n.m('ADD', .42, n.ns(48, 4, .6, 9)))); c = n.mix(n.ss(.1, .6, d), tuple(min(1, q * 1.28) for q in col), tuple(q * .72 for q in col)); c = n.mix(n.m('MULTIPLY', n.ss(.92, .4, n.hole(.04)), .75), c, tuple(q * .16 for q in col)); c = n.mix(n.m('MULTIPLY', n.ss(.48, .7, n.ns(11, 5, .6, 5)), .20), c, (.12, .10, .07)); c = n.mix(ch, c, (.20, .17, .13)); n.out(c, n.mix(ch, (rough,) * 3, (.45,) * 3), n.m('MULTIPLY', ch, .8), n.bump(n.m('SUBTRACT', 0., d), .0009, .8), Coat_Weight=.35, Coat_Roughness=.16)
    return material(name, f)
def brushed(name, col=(.46, .45, .42), rough=.36, way=(1, 30, 30)):
    """bare tin, brushed one way, scratched the other"""
    def f(n):
        a = n.ns(60, 3, .6, 3, way); s = n.ss(.64, .69, n.ns(42, 3, .6, 21, (1.4, .5, .06))); c = n.mix(a, tuple(q * .78 for q in col), tuple(min(1, q * 1.12) for q in col)); c = n.mix(n.m('MULTIPLY', s, .5), c, tuple(min(1, q * 1.5) for q in col)); c = n.mix(n.m('MULTIPLY', n.ss(.92, .4, n.hole(.03)), .8), c, (.05, .045, .038)); c = n.mix(n.m('MULTIPLY', n.ss(.5, .72, n.ns(9, 5, .62, 5)), .35), c, (.13, .11, .085)); n.out(c, n.m('ADD', rough, n.m('MULTIPLY', a, .14)), .92, n.bump(a, .0002, .5))
    return material(name, f)
def teak(name, col=(.27, .095, .034), way=(1, 16, 16), rough=.15):
    """varnished wood; way: along which axis its fibres run (the small number)"""
    def f(n):
        a, b, k = n.ns(20, 5, .62, 4, way), n.ns(150, 3, .6, 9, tuple(max(1, w * 2.6) if w > 1 else 1 for w in way)), n.ns(5, 3, .5, 2, tuple(max(1, w * .4) if w > 1 else 1 for w in way)); c = n.mix(n.ss(.34, .66, a), tuple(q * .42 for q in col), tuple(min(1, q * 1.45) for q in col)); c = n.mix(n.m('MULTIPLY', n.ss(.50, .70, b), .55), c, tuple(q * .28 for q in col)); c = n.mix(n.m('MULTIPLY', n.ss(.35, .7, k), .35), c, tuple(q * q ** .25 * .9 for q in col)); c = n.mix(n.m('MULTIPLY', n.ss(.9, .4, n.hole(.02)), .7), c, tuple(q * .15 for q in col)); n.out(c, n.m('ADD', rough, n.m('MULTIPLY', b, .10)), 0, n.bump(b, .00012))
    return material(name, f)
def glow(name, col, k=1.):
    def f(n): n.out((0, 0, 0), .4, 0.); n.b.inputs['Emission Color'].default_value = (*col, 1); n.b.inputs['Emission Strength'].default_value = k
    return material(name, f)
def flatc(name, col, rough=.7, metal=0.):
    def f(n): n.out(col, rough, metal)
    return material(name, f)
