"""What each rig has at its side. build(rig, c) puts the parts there and gives what the game has to know:
   panes: the glass, corners as (d, y, z); hole: where light comes in [y0, y1, z0, z1, how far the front edge leans, round corner]"""
from kit import *
import kit, math, numpy as np
GREEN, BROWN = (.045, .115, .100), (.215, .150, .100)
HANDS = ((.82, -.42, .05, .16, .95), (.62, -.90, .40, .07, 1.), (.38, -.295, .42, .030, .85), (.055, -.55, .045, .32, .9), (.0, -.55, .07, .45, .75), (.88, -.75, .06, .2, .8))
def mats(col=GREEN): LAST[0] = dict(paint=paint('paint', col, 1., HANDS), vinyl=vinyl('vinyl', BROWN), dark=plain('dark', (.018, .016, .014), .8), rubber=plain('rubber', (.024, .022, .020), .72, 0, 500, .3), chrome=chrome(), void=plain('void', (.0012, .0011, .0010), 1., 0, 40, 0, 0, 0), felt=plain('felt', (.020, .019, .018), .98, 0, 900, .5, .5, .0012), thread=plain('thread', (.34, .27, .18), .8), cloth=vinyl('cloth', (.15, .122, .092), .8), black=plain('black', (.022, .020, .018), .32), steel=plain('steel', (.32, .30, .27), .42, .85, 120, .5), mirror=plain('mirror', (.30, .32, .34), .06, 1, 3, 0, 0, 0), mat=plain('mat', (.028, .025, .021), .9, 0, 140, .6), skin=paint('skin', GREEN, .6), paper=plain('paper', (.52, .46, .34), .85, 0, 40, .3), paper2=plain('paper2', (.10, .16, .24), .8, 0, 40, .3), paper3=plain('paper3', (.36, .07, .045), .8, 0, 40, .3), web=woven('web', (.062, .057, .049)), thread2=plain('thread2', (.10, .092, .078), .8)); return LAST[0]
HANDS_R = ((.70, -.40, .06, .12, .7), (.50, -.90, .30, .06, 1.), (.30, -.295, .30, .030, .8), (.055, -.72, .05, .22, .9), (.80, -.86, .09, .10, .9), (.22, -.88, .14, .05, .7))
def build(rig, c):
    global HANDS
    if c['S'] > 0: HANDS = HANDS_R   # (the two doors have not lived the same life)
    r = globals()['unit7' if rig == 'unit7' else rig](c); dashend(c, LAST[0]); return r
LAST = [None]

def dashend(c, M):
    """the end of the dash: a pressed cheek of its own, screwed on, that closes the shelf and turns round towards the windshield just before the door; over it the pad, with a sewn piping where the long piece ends.
    Its places are those of the painted dash (v), so that pad, strip and rolls run on over the joint"""
    c['PART']('end'); S = c['S']; lo = LOW[0]; C_, S_ = math.cos(math.radians(10.2)), math.sin(math.radians(10.2)); UI = 1.131; GAP = c.get('gap', .030)
    def T(x, v, r=0., back=0.): y = .955 - r; z = (.5 - v) / 1.1 * .955; return np.array([S * x, y * C_ + z * S_ + back, -y * S_ + z * C_])
    xi = UI / 1.1 * .955; xo = lambda z: float(wall(z)) - GAP
    def skinned(name, prof, mat, r0, r1, deep=.16):
        """prof: (v, r) from above down; r0: how round the inner edge, r1: how round the outer one, that then runs back"""
        n0, n1 = (3, 4) if lo else (9, 16); pr = np.array(prof, float); pr = pr if lo else np.stack([np.interp(np.linspace(0, 1, 150), np.linspace(0, 1, len(pr)), pr[:, i]) for i in (0, 1)], 1)
        if not lo: k = np.exp(-.5 * (np.arange(-6, 7) / 2.4) ** 2); k /= k.sum(); pr = np.stack([np.convolve(np.r_[[2 * pr[0, i] - q for q in pr[6:0:-1, i]], pr[:, i], [2 * pr[-1, i] - q for q in pr[-2:-8:-1, i]]], k, 'valid') for i in (0, 1)], 1)
        rows = []
        for v, r in pr:
            q = []; zz = T(0, v, r)[2]; X = xo(zz); xi = UI / 1.1 * (.955 - max(r, -.012))
            q.append(T(xi, v, r - r0 - .012)); q += [T(xi + r0 * (1 - math.cos(a)), v, r - r0 * (1 - math.sin(a))) for a in np.linspace(0, math.pi / 2, n0)]
            q += [T(xi + r0 + (X - r1 - xi - r0) * t, v, r) for t in ((.5,) if lo else np.linspace(0, 1, 10)[1:-1])]; q += [T(X - r1 * (1 - math.sin(a)), v, r, r1 * (1 - math.cos(a))) for a in np.linspace(0, math.pi / 2, n1)] + [T(X, v, r, deep)]; rows.append(q)
        return grid(name, rows, mat, flip=S > 0)
    # the cheek: under the strip, flat with a soft belly, a step where the long dash has its rolled edge, a round lip below
    skinned('cheek', [(.708, -.030), (.716, -.004), (.7225, .0075), (.735, .0095), (.80, .0115), (.90, .0125), (.985, .0115), (1.010, .012), (1.020, .0095), (1.030, .0135), (1.040, .0120), (1.052, .0050), (1.062, .0015), (1.095, .0010), (1.126, .0015), (1.136, .0060), (1.146, .0130), (1.160, .0135), (1.174, .0090), (1.185, -.0010), (1.192, -.014), (1.196, -.040), (1.197, -.10)], M['paint'], .0055, .020)
    st = lambda x, b=0.: T(x, .7185, .0085, b); X = xo(st(0)[2]); path = [st(xi - .001), st(xi + .01), st(X - .021)] + [st(X - .020 + .021 * math.sin(a), .021 * (1 - math.cos(a))) for a in np.linspace(.1, math.pi / 2, 4 if lo else 14)] + [st(X + .001, .12)]; tube('capstrip', path, .0042, M['chrome'], 14, up=(0, 0, 1))
    # the pad over it: bulges out, turns round the corner, runs back to the windshield
    inner = lambda p: UI / 1.1 * min(.955, p[1] * C_ - p[2] * S_)   # (the joint runs straight up for the eye, whatever bulges)
    def pad(name, mat):
        n0, n1 = (3, 5) if lo else (12, 20); pr = [(.712, -.020), (.711, .002), (.706, .014), (.694, .0245), (.676, .031), (.655, .0325), (.636, .029), (.619, .0205), (.607, .009), (.600, -.006)]; rows = []
        if not lo: t = np.linspace(0, len(pr) - 1, 90); pr = [(float(np.interp(a, range(len(pr)), [p[0] for p in pr])), float(np.interp(a, range(len(pr)), [p[1] for p in pr]))) for a in t]; k = np.exp(-.5 * (np.arange(-7, 8) / 3.) ** 2); k /= k.sum(); q = np.array(pr); e = np.r_[2 * q[0] - q[7:0:-1], q, 2 * q[-1] - q[-2:-9:-1]]; pr = [tuple(p) for p in np.stack([np.convolve(e[:, i], k, 'valid') for i in (0, 1)], 1)]
        P_ = [T(0, v, r) for v, r in pr]; top = P_[-1]; P_ += [top + [0, b, -.0008 - .060 * (b / .13) ** 2.2] for b in (np.array([.03, .06, .10, .13]) if lo else np.linspace(.004, .13, 30))]
        L_ = max(.0001, len(P_) - 1); e_ = np.gradient(np.array(P_)[:, 1:], axis=0); e_ = e_ / np.linalg.norm(e_, axis=1)[:, None]; no = np.stack([-e_[:, 1], e_[:, 0]], 1)   # out of the pad
        if no[len(pr) // 2, 0] > 0: no = -no
        for p, m in zip(P_, no):
            X = xo(p[2]) + .006; xi = inner(p); r1 = .030; q = []
            for x, h in [(xi, -.0045), (xi + .003, -.001), (xi + .008, .0006)] + [(X - r1 - .006, .0010)] + [(X - r1 * (1 - math.sin(a)), -r1 * (1 - math.cos(a))) for a in np.linspace(0, math.pi / 2, n1)]: w = .0006 * math.sin(p[1] * 60 + x * 45) if not lo else 0; q.append([S * x, p[1] + m[0] * (h + w), p[2] + m[1] * (h + w)])
            rows.append(q)
        grid(name, rows, mat, flip=S > 0); return np.array(P_), no
    P_, no = pad('cappad', M['vinyl']); k = 1 if lo else 3; way = [[S * (inner(p) - .0012), p[1] + m[0] * .0012, p[2] + m[1] * .0012] for p, m in zip(P_, no)][::k]; tube('piping', way, .0024, M['cloth'], 12)
    if not lo: stitches('capst', [[S * (inner(p) + .0105), p[1] + m[0] * .0012, p[2] + m[1] * .0012] for p, m in zip(P_, no)], M['thread'], .008)
    for v in (.775, .965): p = T(xi + .020, v, .0150); screw(p, un(T(0, v, 1.) - T(0, v, 0.)), M['steel'], M['dark'], .0062)


def body(c, M, y0=.055, seal=True):
    """what is there whatever door hangs in it: the post beside the dash, the rail over the door with the cloth of the roof, the rear post, the sill plate, the seat's edge"""
    S, TOP, SILL, PIL = c['S'], c['TOP'], c['SILL'], c['PILLAR']; n = 6 if LOW[0] else 14
    # the post the door hangs on, beside the dash: a pressed channel
    sec = [(-.030, .862), (-.004, .866), (.004, .874), (.006, .885), (.006, .905), (.012, .914), (.014, .93), (.014, 1.45)]; grid('post', [[P(d, y, z)[()] for d, y in sec] for z in np.linspace(-1.08, SILL + .004, 3 if LOW[0] else 24)], M['paint'], flip=S < 0)
    [screw(P(.0065, .895, z), (-S, 0, 0), M['steel'], M['dark'], .0075) for z in (-.44, -.50, -.78, -.84)]
    # the door's rubber, all round the hole
    ring_ = [(.868, -1.02), (.868, -.70), (.868, -.40), (.874, SILL - .01)]; tube('seal1', curve([P(.011, y, z) for y, z in ring_], 14), .0088, M['rubber'], 14)
    # over the door: rail, bead, cloth
    front = PIL[2]; Y = np.r_[np.linspace(1.12, -.42, 7 if LOW[0] else 30)]; up = lambda y: TOP + .030 + .010 * (1 - ((y - .35) / .8) ** 2)
    prof = lambda y: [(-.012, up(y) - .016), (.006, up(y) - .018), (.013, up(y) - .010), (.014, up(y) + .006), (.020, up(y) + .012)]
    grid('rail', [[P(d, y, z)[()] for d, z in prof(y)] for y in Y], M['paint'], flip=S > 0); tube('bead', [P(.021, y, up(y) + .016) for y in Y], .0075, M['cloth'], 12); stitches('beads', [P(.030, y, up(y) + .021) for y in Y if y < 1.1], M['thread'], .009)
    cl = lambda y: [(d, up(y) + .018 + .125 * (1 - (1 - min(d / .62, 1)) ** 2.1) + (.0035 * math.sin(y * 21 + d * 9) * min(1, d * 12))) for d in np.r_[np.linspace(.022, .20, 5 if LOW[0] else 16), np.linspace(.26, 1.05, 4 if LOW[0] else 12)]]
    grid('cloth', [[(S * (1.0 - d), y, z) for d, z in cl(y)] for y in Y], M['cloth'], flip=S > 0)
    for y in (.62, .06): tube('rib', [np.array([S * (1.0 - d), y, z - .002]) for d, z in cl(y)][1:], .0032, M['cloth'], 8)
    # the body's own edge behind all of it: nothing shines through a gap
    fl_ = soft(outline(c, y0 - .02, -.060), 30 if LOW[0] else 110); tube('flange', [P(-.045, y, z) for y, z in fl_], lambda t: [(-.066, -.012), (-.066, .012), (.066, .012), (.066, -.012)], M['void'], up=(1, 0, 0) if S > 0 else (-1, 0, 0), caps=False); box('sillbox', (S * 1.10, .4, -.98), (.05, 1.4, .05), M['void'], 0); box('back1', (S * 1.105, y0 - .30, -.3), (.02, .315, .9), M['void'], 0); box('over', (S * 1.075, .5, TOP + .085), (.02, 1.3, .075), M['void'], 0)
    # behind the door: its rubber, the post, the strap of a belt on it
    tube('seal2', curve([P(.004, y0 - .040, z) for z in np.linspace(-1.0, TOP + .02, 6)], 12), .0095, M['rubber'], 14); Z = np.linspace(-1.05, TOP + .05, 4 if LOW[0] else 30); lean = lambda z: 0
    po = [(-.030, y0 - .046), (.004, y0 - .052), (.016, y0 - .058), (.024, y0 - .070), (.027, y0 - .090), (.028, y0 - .20), (.024, y0 - .24), (.004, y0 - .262), (.0, y0 - .60)]; grid('rear', [[P(d + .012 * ss(-.24, -.30, z), y, z)[()] for d, y in po] for z in Z], M['paint'], flip=S > 0)
    pc, ph_, pr = (y0 - .143, .5 * (TOP + .02 - .245)), (.066, .5 * (TOP + .02 + .245)), .030; pu, pv = (np.linspace(-1, 1, 7), np.linspace(-1, 1, 11)) if LOW[0] else (np.linspace(-1, 1, 46), np.linspace(-1, 1, 110)); ps = lambda t: np.sign(t) * (1 - (1 - abs(t)) ** 1.5)
    def cush(u, w):
        y, z = pc[0] + ps(u) * ph_[0], pc[1] + ps(w) * ph_[1]; e = float(rr(y, z, pc, ph_, pr))
        if e > 0: k = np.array([y - pc[0], z - pc[1]]); m = np.sign(k) * (np.array(ph_) - pr); f = k - m; f = f / np.hypot(*f) * pr; y, z = pc + m + f; e = 0
        r = max(0., -e); return P(.024 + .020 * (1 - (1 - min(1, r / .026)) ** 2.2) - .0030 * math.exp(-((r - .013) / .0026) ** 2) + .0012 * math.sin(z * 44 + 3 * math.sin(y * 30)) * ss(.01, .04, r), y, z)
    grid('pad', [[cush(u, w) for w in pv] for u in pu], M['cloth'], flip=S > 0); wl = [P(.0285, y, z) for y, z in ring(pc, (ph_[0] + .001, ph_[1] + .001), pr, 30 if LOW[0] else 160)]; tube('padwelt', wl, .0042, M['cloth'], 10, closed=True); wl = [P(.0385, y, z) for y, z in ring(pc, (ph_[0] - .013, ph_[1] - .013), pr - .013, 200)]; stitches('padst', wl + wl[:1], M['thread'], .009)
    b0 = [P(.052, y0 - .142, .27), P(.056, y0 - .135, .0), P(.066, y0 - .125, -.25), P(.10, y0 - .10, -.62), P(.12, y0 - .07, -.95)]; q = curve(b0, 8 if LOW[0] else 40); grid('belt', [[p + np.array([0, h, 0]) for h in np.linspace(-.023, .023, 3 if LOW[0] else 9)] for p in q], M['web'], flip=S > 0); [stitches('beltst', [p + np.array([-S * .0012, h, 0]) for p in q], M['thread2'], .0062, .0008) for h in (-.0185, .0185)]; turned('ring', [(0, .007), (.009, .007), (.013, .004), (.014, 0)], P(.034, y0 - .142, .290), (-S, 0, 0), M['steel'], 24); box('loop', P(.050, y0 - .142, .262), (.006, .033, .010), M['chrome'], .005)
    # below the door: a trodden plate, a mat, the seat's edge
    box('plate', (S * 1.0, .45, -.968), (.075, .62, .012), M['steel'], .005); [box('rib2', (S * (1.0 + k * .016), .45, -.955), (.0035, .60, .0022), M['steel'], .001) for k in (-3, -1, 1, 3) if not LOW[0]]; grid('mat', [[(S * (.93 - d), y, -.985 + .004 * math.sin(y * 13) * math.sin(d * 17)) for d in np.linspace(0, .93, 3 if LOW[0] else 24)] for y in np.linspace(1.3, -.5, 3 if LOW[0] else 40)], M['mat'], flip=S > 0)
    U = np.linspace(-.42, .50, 6 if LOW[0] else 230); T_ = np.linspace(0, 1, 7 if LOW[0] else 40)
    def seat(y, t): a = t * 1.9; x = .915 - .055 * (1 - math.cos(min(a, 1.571))) - max(0, a - 1.571) * 1.4; z = -.86 + .070 * math.sin(min(a, 1.571)) - .035 * ss(.38, .50, y) - .013 * math.exp(-((((y + 1.02) % .105) - .052) / .010) ** 2) * min(1, max(0, a - .9) * 3) + .006 * math.sin(y * 9 + a * 3); return (S * x, y, z - (0 if t > .02 else .12))
    grid('seat', [[seat(y, t) for t in T_] for y in U], M['vinyl'], flip=S > 0); tube('welt', [(S * .885, y, -.797 - .035 * ss(.38, .50, y)) for y in U], .0045, M['vinyl'], 8)

def outline(c, y0, inset):
    """the way of the window's frame: up along the front post, back under the roof, down behind"""
    P0, P1, P2 = c['PILLAR']; T = c['TOP'] - inset; q = [P0 + (P0 - P1) * .15, P0, P1, P2 * np.array([1, 0]) + np.array([0, 0])]; q[-1] = P1 + (P2 - P1) * ((T - .055 - P1[1]) / (P2[1] - P1[1])); e = P1 + (P2 - P1) * ((T - P1[1]) / (P2[1] - P1[1]))
    L = [np.array(p) - np.array([inset, 0]) for p in q] + [e - np.array([inset + .010, .020]), e - np.array([inset + .040, .004]), e - np.array([inset + .10, 0]), np.array([.62, T + .002]), np.array([.35, T + .002]), np.array([y0 + .13 + inset, T]), np.array([y0 + .062 + inset, T - .003]), np.array([y0 + inset + .022, T - .020]), np.array([y0 + inset + .004, T - .060]), np.array([y0 + inset, T - .13]), np.array([y0 + inset, .1]), np.array([y0 + inset - .004, c['SILL'] - .06])]; return np.array(L)

def unit7(c):
    """a truck's door of pressed steel, green as the dash, with a lining of brown vinyl"""
    S, DR, SILL, TOP = c['S'], c['DRIVER'], c['SILL'], c['TOP']; M = mats(); c['PART']('base'); body(c, M); lo = LOW[0]; Y0, Y1, Z0 = .030, .848, -.945; fl = S > 0
    # ---- the pressed panel: over the edge where the glass goes down, a round shoulder, a step, then flat, all four edges turned over
    def dep(z): return .018 + .022 * np.sin(np.pi * np.clip((SILL - z) / .088, 0, 1)) ** .8 + .0 * z + .010 * ss(-.40, -.90, z)
    zs = np.r_[SILL - .010 * (1 - np.cos(np.linspace(0, np.pi / 2, 3 if lo else 9)))[::1], np.linspace(SILL - .014, SILL - .110, 6 if lo else 40), np.linspace(SILL - .13, Z0 + .03, 6 if lo else 120), Z0 + .02, Z0 + .008, Z0]
    ed = lambda t: np.where(t < .016, .030 * (1 - np.sqrt(np.clip(1 - (1 - np.clip(t, 0, .016) / .016) ** 2, 0, 1))), 0); ys = np.r_[Y0 + np.array([0, .001, .003, .007, .012, .017]), np.linspace(Y0 + .03, Y1 - .03, 8 if lo else 150), Y1 - np.array([.017, .012, .007, .003, .001, 0])]
    CC, CH, CR = (.436, -.636), (.350, .236), .045; card = lambda y, z: rr(y, z, CC, CH, CR)
    def panel(y, z): e = card(y, z); return dep(z) - ed(y - Y0) - ed(Y1 - y) - ed(z - Z0) * .8 + .0045 * np.exp(-((e - .022) / .008) ** 2) - .006 * ss(.010, .0, e)
    g = []
    for y in ys: g.append([P(.0, y, SILL - .03), P(.0015, y, SILL - .004)] + [P(float(panel(y, z)) * (1 if i > 7 or lo else ss(-1, 7, i)) + (0 if not lo else 0), y, z) for i, z in enumerate(zs)])
    # (the shoulder: from the slot of the glass over a round edge)
    top = [(-.002, -.03), (-.001, -.004), (.002, -.0008), (.007, .0), (.013, -.0015), (.0195, -.006), (.0245, -.014), (.028, -.024)]
    g = [[P(d - float(ed(y - Y0) + ed(Y1 - y)), y, SILL + z) for d, z in top] + [P(float(panel(y, z)), y, z) for z in zs if z < SILL - .032] for y in ys]; grid('panel', g, M['paint'], flip=fl)
    # the two edges of the door, that one sees in the gap
    for y, k in ((Y1 + .0004, 1), (Y0 - .0004, 0)): grid('edge', [[P(d, y, z) for d in (-.05, -.008)] for z in np.linspace(Z0, SILL, 3)], M['dark'], flip=(S > 0) == bool(k))
    # ---- the slot of the glass: felt on both sides, chrome strip outside
    Y = np.linspace(Y0 + .02, 1.30, 3 if lo else 60); fz = lambda y: .0003 * math.sin(y * 90) + .0003 * math.sin(y * 37)
    grid('felt', [[P(d, y, SILL + z + fz(y) * (z > 0)) for d, z in ((-.004, -.05), (-.005, .001), (-.010, .0075), (-.0165, .0085), (-.018, .003), (-.019, -.05))] for y in Y], M['felt'], flip=fl)
    grid('felt2', [[P(d, y, SILL + z + fz(y + 4)) for d, z in ((-.030, -.05), (-.031, .002), (-.035, .0085), (-.042, .007), (-.044, -.03))] for y in Y], M['felt'], flip=fl); tube('strip', [P(-.048, y, SILL + .004) for y in Y], .0052, M['chrome'], 10)
    grid('skin', [[P(d, y, SILL + z) for d, z in ((-.050, .0), (-.070, -.001), (-.086, -.006), (-.097, -.018), (-.104, -.045), (-.110, -.12))] for y in np.linspace(-.35, 1.55, 3 if lo else 20)], M['skin'], flip=fl)
    grid('dashside', [[P(d, y, SILL + z) for d, z in ((-.002, -.05), (-.001, -.004), (.004, .0), (.012, -.002), (.018, -.012), (.02, -.05))] for y in np.linspace(.878, 1.60, 3 if lo else 20)], M['vinyl'], flip=fl); box('fill', P(-.030, .86, SILL - .022), (.020, .09, .020), M['dark'], 0); box('fill2', P(-.021, .90, SILL + .006), (.011, .125, .018), M['rubber'], .004); tube('seal0', [P(.012, .932, z) for z in np.linspace(-1.05, SILL + .004, 2 if lo else 12)], .013, M['rubber'], 14)
    # ---- the frame round the glass: a steel channel with felt in it, rubber behind
    L = soft(outline(c, .035, .014), 44 if lo else 190); q = [P(-.012, y, z) for y, z in L]; W = lambda t: [(a, b) for a, b in ((-.0135, -.018), (-.0135, .011), (-.0115, .0145), (-.007, .0165), (.007, .0165), (.0115, .0145), (.0135, .011), (.0135, -.018))]; W2 = lambda t: [(a * 1.0, b) for a, b in ((-.0195, -.022), (-.0195, .004), (-.0165, .008), (.0165, .008), (.0195, .004), (.0195, -.022))]
    tube('frame', q, W, M['paint'], up=(1, 0, 0) if S > 0 else (-1, 0, 0), caps=False); tube('channel', q, W2, M['felt'], up=(1, 0, 0) if S > 0 else (-1, 0, 0), caps=False)
    tube('seal3', [P(-.006, y, z) for y, z in soft(outline(c, .035, -.0045), 44 if lo else 160)], .0105, M['rubber'], 12)
    # ---- the little front pane: post, its own thin frame of chrome with a rubber lip, two pivots
    D0, D1 = np.array([.800, SILL - .02]), np.array([.742, TOP - .012]); div = lambda t: D0 + (D1 - D0) * t; tube('divide', [P(-.010, *div(t)) for t in np.linspace(0, 1, 2 if lo else 12)], lambda t: [(a, b) for a, b in ((-.0095, -.016), (-.0095, .010), (-.006, .0135), (.006, .0135), (.0095, .010), (.0095, -.016))], M['paint'], up=(1, 0, 0) if S > 0 else (-1, 0, 0)); tube('divfelt', [P(-.014, *div(t)) for t in np.linspace(0, 1, 2 if lo else 12)], lambda t: [(a, b) for a, b in ((-.0155, -.016), (-.0155, .006), (.0155, .006), (.0155, -.016))], M['felt'], up=(1, 0, 0) if S > 0 else (-1, 0, 0))
    o = outline(c, .035, .034); fr = lambda z: float(np.interp(z, [o[0][1], o[2][1], o[3][1], o[4][1]], [o[0][0], o[2][0], o[3][0], o[4][0]])); dv = lambda z: float(np.interp(z, [D0[1], D1[1]], [D0[0], D1[0]])) + .021
    v = [(fr(-.25), -.25), (fr(-.05), -.05), (fr(.13), .13), (fr(.27), .27), (fr(.335) - .004, .335), (fr(.35) - .030, .358), (dv(.35) + .025, .360), (dv(.33) + .004, .335), (dv(.15), .15), (dv(-.10), -.10), (dv(-.23) + .004, -.225), (dv(-.25) + .03, -.248), (.98, -.250), (fr(-.25) - .06, -.251)]; vl = soft([P(-.006, y, z) for y, z in v], 56 if lo else 220, .011, True); tube('vent', vl, .0052, M['chrome'], 12, closed=True); tube('ventlip', vl + np.array([S * .009, 0, 0]), .0125, M['rubber'], 10, closed=True)
    for y, z in ((dv(.36) - .003, .362), (dv(-.25) - .003, -.252)): box('corner', P(-.020, y, z), (.004, .016, .014), M['felt'], .002)
    for z in (-.244, .352): y = .5 * (fr(z) + dv(z)); turned('pivot', [(0, .010), (.006, .010), (.008, .007), (.0085, -.004)], P(-.004, y, z), (0, 0, 1 if z < 0 else -1), M['chrome'], 18)
    # ---- the lining: a card under brown vinyl, padded, sewn round its edge and once across
    ny, nz = (12, 9) if lo else (170, 120); a, b = np.linspace(-1, 1, ny), np.linspace(-1, 1, nz); sm = lambda t: np.sign(t) * (1 - (1 - np.abs(t)) ** 1.35)
    def cardp(u, w):
        y, z = CC[0] + sm(u) * CH[0], CC[1] + sm(w) * CH[1]; e = float(card(y, z))
        if e > 0:   # drawn in to the round corner
            k = np.array([y - CC[0], z - CC[1]]); m = np.sign(k) * (np.array(CH) - CR); f = k - m; f = f / np.hypot(*f) * CR; y, z = CC + m + f; e = 0
        r = max(0., -e); s1 = .55 * math.exp(-((r - .017) / .0032) ** 2); sp = abs(z + .520 + .012 * math.sin((y - .1) * 4)); hem = .0045 * (1 - (1 - min(1, r / .006)) ** 2) + .0105 * ss(.018, .075, r) * (1 - .55 * math.exp(-(sp / .012) ** 2)) - .0035 * s1 - .004 * math.exp(-(sp / .003) ** 2); wr = .0012 * math.sin(y * 31 + 5 * math.sin(z * 9)) * ss(.02, .06, r); return P(float(dep(z)) - .004 + hem + wr, y, z)
    grid('card', [[cardp(u, w) for w in b] for u in a], M['vinyl'], flip=fl); st = [(y, z) for y, z in ring(CC, (CH[0] - .017, CH[1] - .017), CR - .017, 200)]; st = st + st[:1]
    stitches('st1', [P(float(dep(z)) + .0035, y, z) for y, z in st], M['thread']); yy = np.linspace(CC[0] - CH[0] + .022, CC[0] + CH[0] - .022, 60)
    for h in (-.006, .006): stitches('st2', [P(float(dep(-.52)) + .0065, y, -.520 - .012 * math.sin((y - .1) * 4) + h) for y in yy], M['thread'])
    for y, z in ((.10, -.415), (.77, -.415), (.10, -.855), (.77, -.855)): screw(P(float(dep(z)) + .0035, y, z), (-S, 0, 0), M['chrome'], M['dark'], .0070)
    # a loudspeaker behind pressed holes, low in front
    sy, sz = .700, -.785; sd = float(dep(sz)) + .008; turned('speak', [(.0, .0045), (.030, .0045), (.0615, .003)], P(sd, sy, sz), (-S, 0, 0), plain('grille', (.075, .066, .052), .55), 60); turned('speakr', [(.061, .002), (.0635, .0062), (.068, .0066), (.072, .0045), (.074, -.004)], P(sd, sy, sz), (-S, 0, 0), M['chrome'], 60)
    if not lo:
        for i in range(-12, 13):
            for j in range(-12, 13):
                y, z = (i + .5 * (j % 2)) * .0088, j * .0076
                if math.hypot(y, z) < .058: r = math.hypot(y, z); turned('h', [(.0, .0), (.0029, .0)], P(sd + .0047 - .0014 * ss(.03, .062, r), sy + y, sz + z), (-S, 0, 0), M['dark'], 8)
    # a pocket for maps, with what lies in it
    pz, ph = -.700, .125; py = np.linspace(.115, .555, 6 if lo else 60); pk = lambda y, t: .010 + (.034 * math.sin(math.pi * min(1, max(0, (y - .115) / .44))) ** .35) * (1 - t ** 3)
    for y, w, h, m, a, d in (((.40, .10, .045, 'paper', .04, .014), (.28, .085, .062, 'paper2', -.05, .019), (.46, .050, .030, 'paper3', .02, .024), (.215, .045, .040, 'paper', .10, .025)) if DR else ((.245, .080, .052, 'paper', -.07, .015), (.455, .042, .070, 'paper', .03, .021))): box('map', P(float(dep(pz)) + d, y, pz + h - .06), (.0035, w, .06), M[m], .001, rot('x', a * S)); None if lo else box('fold', P(float(dep(pz)) + d + .0036, y, pz + h - .06), (.0012, w * .98, .0585), M[m], .0005, rot('x', a * S + .012))
    grid('pocket', [[P(float(dep(pz - t * ph)) + pk(y, t) + .0025 * math.sin(y * 40) * (1 - t), y, pz - t * ph - .006 * math.sin(math.pi * (y - .115) / .44) * (1 - t)) for t in np.linspace(0, 1, 4 if lo else 30)] for y in py], M['vinyl'], flip=fl); hem = [P(float(dep(pz)) + pk(y, 0) + .0025 * math.sin(y * 40), y, pz - .006 * math.sin(math.pi * (y - .115) / .44)) for y in py]; tube('hem', hem, .0048, M['vinyl'], 10); stitches('st3', [p + np.array([-S * .003, 0, -.013]) for p in hem], M['thread'])
    # ---- what stands out from the door: seen through in the first picture (only its shade is there), drawn in the second
    c['PART']('parts'); dz = lambda z: float(dep(z)) + .010
    # the arm rest: a soft block on a steel foot, dented where the elbow lies
    ry0, ry1, rz = .235, .600, -.545
    def rest(t, a): e = math.sin(math.pi * t) ** .16 if 0 < t < 1 else 0; y = ry0 + (ry1 - ry0) * t; w = .038 * (1 + .12 * math.sin(t * 3)) * e; h = .0265 * e; q, r = math.cos(a), math.sin(a); f = lambda v, p: math.copysign(abs(v) ** p, v); dn = .007 * math.exp(-((t - .42) / .22) ** 2) * max(0, r); return P(dz(rz) + .034 + w * f(q, .62), y, rz + h * f(r, .62) - dn + .010 * t)
    tt = np.linspace(0, 1, 9 if lo else 70); tt = .5 - .5 * np.cos(np.pi * tt) if lo else tt ** 1; aa = np.linspace(0, 2 * np.pi, 10 if lo else 48, endpoint=False); grid('rest', [[rest(t, a) for a in aa] for t in tt], M['vinyl'], closed=(False, True), flip=fl); box('foot', P(dz(rz) + .004, .5 * (ry0 + ry1), rz - .012), (.012, .150, .020), M['black'], .008)
    sm_ = [rest(t, -.30) for t in np.linspace(.05, .95, 50)]; tube('welt2', sm_, .0028, M['vinyl'], 8); stitches('st4', [p + np.array([0, 0, .0075]) for p in sm_], M['thread'], .008)
    # the handle that opens the door: a plate, a shaft, a lever bent like a finger
    hy, hz = .715, -.465; hd = dz(hz) - .002; turned('hplate', [(0, .006), (.017, .006), (.024, .0045), (.027, .0015), (.028, -.004)], P(hd, hy, hz), (-S, 0, 0), M['chrome'], 48); turned('hshaft', [(0, .042), (.009, .042), (.012, .038), (.012, .010), (.016, .006)], P(hd, hy, hz), (-S, 0, 0), M['chrome'], 30)
    lv_ = curve([P(hd + .035, hy + .012, hz + .001), P(hd + .037, hy - .02, hz), P(hd + .040, hy - .06, hz - .003), P(hd + .046, hy - .10, hz - .006), P(hd + .056, hy - .128, hz - .007)], 8 if lo else 40); tube('lever', lv_, lambda t: [(math.cos(a) * (.0062 + .0035 * math.sin(t * 3)), math.sin(a) * (.0105 + .004 * math.sin(math.pi * t) - .004 * t)) for a in np.linspace(0, 2 * np.pi, 8 if lo else 24, endpoint=False)], M['chrome'], up=(0, 0, 1))
    # the crank of the window: round plate, shaft, arm, knob that turns
    ky, kz, an = .655, -.640, -2.86 if DR else -2.25; kd = dz(kz); e = np.array([0, math.cos(an), math.sin(an)]); turned('kplate', [(0, .004), (.022, .004), (.030, .0025), (.033, -.001), (.034, -.005)], P(kd, ky, kz), (-S, 0, 0), M['black'], 50); turned('khub', [(0, .040), (.010, .040), (.015, .036), (.0165, .028), (.0165, .018), (.012, .012), (.012, .0)], P(kd, ky, kz), (-S, 0, 0), M['chrome'], 40)
    a0 = P(kd + .031, ky, kz); arm = curve([a0, a0 + e * .035 + [-S * .003, 0, 0], a0 + e * .080 + [-S * .012, 0, 0], a0 + e * .118 + [-S * .014, 0, 0]], 7 if lo else 30); tube('karm', arm, lambda t: [(math.cos(a) * (.0125 - .004 * t), math.sin(a) * .0048) for a in np.linspace(0, 2 * np.pi, 8 if lo else 20, endpoint=False)], M['chrome'], up=(-1, 0, 0) if False else (1, 0, 0))
    turned('knob', [(0, .040), (.008, .0395), (.0135, .036), (.0150, .030), (.0135, .020), (.0095, .010), (.0085, .004), (.0085, .0)], arm[-1] - e * .003, (-S, 0, 0), M['black'], 36)
    # the pin that locks it, in its little ring
    turned('pin', [(0, .046), (.0038, .0455), (.0056, .042), (.0058, .036), (.0042, .026), (.0046, .016), (.0052, .006), (.0052, -.01)], P(.012, .105, SILL), (0, 0, 1), M['black'], 24); turned('pinring', [(.0052, .0025), (.0085, .0025), (.0105, .0005), (.011, -.004)], P(.012, .105, SILL), (0, 0, 1), M['chrome'], 24)
    # the latch of the little pane
    lp = div(.33); ld = P(.006, lp[0] + .010, lp[1]); turned('lbase', [(0, .009), (.008, .009), (.0105, .006), (.011, -.006)], ld, (-S, 0, 0), M['chrome'], 24); la = curve([ld + [-S * .008, .0, .004], ld + [-S * .012, -.002, -.018], ld + [-S * .017, -.004, -.036], ld + [-S * .022, -.004, -.046]], 6 if lo else 20); tube('llever', la, lambda t: [(math.cos(a) * (.0066 - .002 * t), math.sin(a) * .0034) for a in np.linspace(0, 2 * np.pi, 8 if lo else 16, endpoint=False)], M['chrome'], up=(1, 0, 0))
    outside_mirror(c, M); return hole(c, .800, .742, y0=.075)

MIR = {}
def outside_mirror(c, M, at=(1.275, 1.185, .030), h=(.012, .078, .112)):
    """on its bracket out there, turned to whoever sits inside"""
    S = c['S']; C = np.array([S * at[0], at[1], at[2]]); R = rot('z', S * -.98) @ np.eye(3); nn = un(un(-C) + un([S * .16, -1, -.02])); hh = un(np.cross([0, 0, 1], nn)); R = np.stack([nn, hh, np.cross(nn, hh)], 1); MIR.update(c=[float(v) for v in C + nn * .0175], u=[float(v) for v in hh], h=[h[1] - .009, h[2] - .009]); box('mhead', C, (.016, h[1], h[2]), M['skin'], .014, R, 5); box('mglass', C + R[:, 0] * .0155, (.002, h[1] - .009, h[2] - .009), M['mirror'], .001, R); turned('mfoot', [(0, .012), (.012, .010), (.020, .003), (.021, -.01)], (S * 1.125, 1.205, -.272), (0, 0, 1), M['chrome'], 24); a = curve([(S * 1.125, 1.20, -.275), (S * 1.135, 1.20, -.235), (S * 1.20, 1.21, -.205), C + [S * .035, .035, -.16], C + [S * .034, .034, -.05], C + R[:, 0] * -.012], 8 if LOW[0] else 40); tube('marm', a, .0072, M['chrome'], 14); a = curve([(S * 1.13, 1.21, -.275), (S * 1.145, 1.21, -.22), (S * 1.21, 1.23, -.10), C + [S * .045, .05, .08], C + [S * .03, .03, .085]], 8 if LOW[0] else 40); tube('marm2', a, .0055, M['chrome'], 12)

def hole(c, d0, d1, y0):
    P0, P1, P2 = c['PILLAR']; S, T, B = c['S'], c['TOP'], c['SILL']; L = [[float(v) for v in p] for p in outline(c, .035, .02)]
    pane = lambda d, q: [[float(x) for x in P(d, y, z)] for y, z in q]
    return {'mirror': dict(MIR) if MIR else None, 'panes': [pane(-.007, [(d0 + .021, B + .021), (P0[0] - .095, B + .0195), (P0[0] - .045, B + .045), (P1[0] - .020, P1[1]), (P2[0] - .030, T), (d1 + .015, T)]), pane(-.025, [(.03, B - .01), (d0, B - .01), (d1, T), (.03, T)])], 'hole': [y0, B + .008, T - .02, float(P0[0]), float(P0[1]), float(P2[0]), float(P2[1]), .05]}

# ---------- the others ----------
WHEAT, SLATE, HULL = (.40, .27, .085), (.095, .110, .125), (.145, .200, .170)
def flatw(c, d0, col, z0, z1, y0, y1): return None
def holed(name, c, d, h, r, out, mat, n=160, depth=None):
    """a plate with a hole that has round corners; depth: the way in through its thickness [(d, how much narrower)]"""
    S = c['S']; n = 48 if LOW[0] else n; q = np.array(ring(c['wc'], h, r, n)); a = np.arctan2((q[:, 1] - c['wc'][1]) / h[1], (q[:, 0] - c['wc'][0]) / h[0]); y0, y1, z0, z1 = out; o = []
    for k in range(n):
        v = q[k] - np.array(c['wc']); t = min(*( ((y1 if v[0] > 0 else y0) - c['wc'][0]) / v[0] if abs(v[0]) > 1e-6 else 1e9, ((z1 if v[1] > 0 else z0) - c['wc'][1]) / v[1] if abs(v[1]) > 1e-6 else 1e9)); o.append(np.array(c['wc']) + v * t)
    # (the corners of the outer edge belong to the nearest rays)
    for cy in (y0, y1):
        for cz in (z0, z1): k = int(np.argmin([np.hypot(p[0] - cy, p[1] - cz) for p in o])); o[k] = np.array([cy, cz])
    nr = 3 if LOW[0] else 40; rows = []
    for dd, i in (depth or []): rows.append([P(dd, *p) for p in ring(c['wc'], (h[0] - i, h[1] - i), max(r - i, .012), n)])
    for t in np.linspace(0, 1, nr): rows.append([P(d(*(p + (e - p) * t)) if callable(d) else d, *(p + (e - p) * t)) for p, e in zip(q, o)])
    return grid(name, rows, mat, closed=(False, True), flip=S < 0)
def bolt(at, S, m, r=.0095):
    ax = np.array([-S, 0, 0.]); turned('washer', [(0, .002), (r * 1.25, .002), (r * 1.3, .0)], at, ax, m, 24); k = 6; u = np.array([0, 1, 0.]); v = np.array([0, 0, 1.]); a0 = hash((round(float(at[1]), 3), round(float(at[2]), 3))) % 10 * .1; pr = [(0, .0095), (r * .72, .0092), (r * .94, .0075), (r * .94, .0)]; grid('hex', [[at + ax * h + (u * math.cos(a0 + i * 1.0472) + v * math.sin(a0 + i * 1.0472)) * q for i in range(k)] for q, h in pr], m, closed=(False, True), smooth=False, flip=False)
def weld(name, pts, m, r=.0055):
    if LOW[0]: return tube(name, even(np.array(pts), 10), r, m, 6)
    e = even(np.array(pts), max(8, int(np.linalg.norm(np.diff(np.array(pts), axis=0), axis=1).sum() / .0035))); return tube(name, e, lambda t: r * (1 + .22 * abs(math.sin(t * len(e) * 1.1))), m, 10)

def anvil(c):
    """seven tons of plate: a slab of a door, a small thick window deep in it, a long bolt lever"""
    S, DR, SILL, TOP = c['S'], c['DRIVER'], c['SILL'], c['TOP']; M = mats(SLATE); M['paint'] = paint('slate', SLATE, 1.25, HANDS); quilt = vinyl('canvas', (.105, .098, .072), .75); c['PART']('base'); body(c, M); lo = LOW[0]; fl = S > 0; c['wc'] = (.47, .02)
    # the wall, and the slab of the door on it with round weld seams
    holed('hull', c, .002, (.36, .245), .05, (-.02, 1.60, -1.04, TOP + .03), M['paint']); holed('slab', c, .034, (.262, .152), .040, (.045, .845, -.950, .345), M['paint'], depth=[(-.125, .046), (-.118, .040), (-.060, .020), (.006, .004), (.024, -.001), (.032, -.004)])
    E = [(.045, -.95), (.845, -.95), (.845, .345), (.045, .345)]; grid('slabedge', [[P(d, *p) for d in (.0, .028, .034)] for p in even(np.array(E + E[:1]), 40)], M['paint'], smooth=False, flip=S < 0)
    q = [P(.004, y, z) for y, z in ring((.445, -.302), (.413, .661), .02, 160)]; tube('gasket', q, .0095, M['rubber'], 10, closed=True)
    # a ring of bolts holds the glass
    f = holed; c2 = dict(c); f('ringp', c2, .044, (.290, .180), .055, (c['wc'][0] - .0, 0, 0, 0) if False else (.47 - .335, .47 + .335, .02 - .222, .02 + .222), M['paint'], depth=[(.034, .0), (.043, .0)]); [bolt(P(.044, y, z), S, M['steel'], .0105) for y, z in ring(c['wc'], (.313, .202), .05, 18)]; tube('lip', [P(.030, y, z) for y, z in ring(c['wc'], (.258, .148), .038, 120)], .0075, M['rubber'], 10, closed=True)
    for e in ([(.045, .345), (.845, .345)], [(.845, .345), (.845, -.95)]): weld('weld', [P(.003, *p) for p in e], M['steel'])
    # quilted cloth against the cold plate
    CC, CH = (.46, -.585), (.34, .245); a, b = np.linspace(-1, 1, 10 if lo else 170), np.linspace(-1, 1, 8 if lo else 130)
    def qu(u, w): y, z = CC[0] + u * CH[0], CC[1] + w * CH[1]; e = max(0., -float(rr(y, z, CC, CH, .02))); p, r = (y + z) / .115, (y - z) / .115; g = abs(math.sin(math.pi * p)) ** .5 * abs(math.sin(math.pi * r)) ** .5; return P(.035 + .016 * ss(.0, .02, e) * (.35 + .65 * g), y, z)
    grid('quilt', [[qu(u, w) for w in b] for u in a], quilt, flip=fl); tube('qhem', [P(.040, y, z) for y, z in ring(CC, CH, .02, 100)], .0058, M['web'], 8, closed=True); [turned('stud', [(0, .010), (.006, .008), (.009, .003), (.0095, 0)], P(.036, y, z), (-S, 0, 0), M['steel'], 18) for y, z in ring(CC, (CH[0] - .004, CH[1] - .004), .02, 14)]
    [box('hinge', P(.030, .862, z), (.030, .026, .062), M['steel'], .008) for z in (-.78, .12)]; [turned('hpin', [(0, .008), (.015, .008), (.018, 0), (.018, -.14), (.015, -.148), (0, -.148)], P(.064, .866, z + .070), (0, 0, 1), M['steel'], 26) for z in (-.78, .12)]
    c['PART']('parts')
    # the lever that drives the bolts, its foot, the rods
    b_ = P(.036, .125, -.205); turned('foot', [(0, .030), (.018, .030), (.026, .022), (.028, .006), (.040, .004), (.042, 0)], b_, (-S, 0, 0), M['steel'], 40); l = curve([b_ + [-S * .030, 0, 0], b_ + [-S * .040, .05, -.004], b_ + [-S * .052, .16, -.010], b_ + [-S * .066, .29, -.012]], 7 if lo else 30); tube('lever', l, lambda t: [(math.cos(a) * (.0125 - .003 * t), math.sin(a) * (.0125 - .003 * t)) for a in np.linspace(0, 6.2832, 8 if lo else 20, endpoint=False)], M['steel'], up=(0, 0, 1)); tube('grip', l[-(3 if lo else 11):], .0165, M['rubber'], 16)
    for z0, z1 in ((-.225, -.90), (-.185, .30)): tube('rod', [b_ + [-S * .010, 0, z0 + .205], P(.046, .125, z1)], .0085, M['steel'], 12)
    [box('guide', P(.048, .125, z), (.016, .026, .013), M['paint'], .004) for z in (-.44, -.80, .24)]
    # a bar to hold on to, a pouch with flares
    g = curve([P(.036, .800, -.30), P(.082, .796, -.32), P(.092, .790, -.40), P(.092, .790, -.55), P(.082, .796, -.63), P(.036, .800, -.65)], 10 if lo else 40); tube('bar', g, .0125, M['rubber'], 14); [bolt(P(.036, .800, z), S, M['steel'], .008) for z in (-.275, -.675)]
    for i, y in enumerate((.60, .555, .51, .465)): z = -.60 + .008 * (i % 2); turned('flare', [(0, .012), (.014, .010), (.0155, 0), (.0155, -.13)], P(.074, y, z), (0, 0, 1), M['paper3'], 22); turned('cap', [(.0162, .001), (.0162, -.028)], P(.074, y, z), (0, 0, 1), M['black'], 22)
    grid('pouch', [[P(.050 + .050 * math.sin(math.pi * t) ** .3, .43 + .20 * t, -.625 - .19 * w) for w in np.linspace(0, 1, 3 if lo else 16)] for t in np.linspace(0, 1, 7 if lo else 44)], M['vinyl'], flip=fl); tube('phem', [P(.050 + .050 * math.sin(math.pi * t) ** .3, .43 + .20 * t, -.626) for t in np.linspace(0, 1, 7 if lo else 44)], .005, M['web'], 8); turned('snap', [(0, .004), (.007, .003), (.0085, 0)], P(.101, .53, -.72), (-S, 0, 0), M['chrome'], 18)
    MIR.clear(); T = [[float(x) for x in P(-.10, y, z)] for y, z in ((.24, -.10), (.70, -.10), (.70, .14), (.24, .14))]; H = hole(c, .8, .74, .24); H['panes'] = [T]; H['hole'][:3] = [.245, -.095, .135]; H['thick'] = 1; return H

def otter(c):
    """a boat's side: high, ribbed, riveted; a hatch that shuts on rubber with levers, a window in a rubber frame"""
    S, DR, SILL, TOP = c['S'], c['DRIVER'], c['SILL'], c['TOP']; M = mats(HULL); M['paint'] = paint('hull', HULL, 1.1, HANDS); org = plain('orange', (.55, .14, .025), .8, 0, 260, .4); c['PART']('base'); body(c, M); lo = LOW[0]; fl = S > 0; c['wc'] = (.47, .055)
    holed('skin1', c, lambda y, z: .004, (.345, .205), .085, (-.02, 1.60, -1.04, TOP + .03), M['paint'], depth=[(-.030, .012), (-.012, .008), (.0, .002)])
    tube('gum', [P(.004, y, z) for y, z in ring(c['wc'], (.340, .200), .080, 170)], lambda t: [(math.cos(a) * .017, math.sin(a) * .013) for a in np.linspace(0, 6.2832, 14, endpoint=False)], M['rubber'], closed=True, up=(1, 0, 0)); tube('gumkey', [P(.0165, y, z) for y, z in ring(c['wc'], (.341, .201), .080, 170)], .0032, M['black'], 8, closed=True)
    tube('split', [P(-.016, .505, z) for z in (-.15, .26)], lambda t: [(-.012, -.010), (-.012, .010), (.012, .010), (.012, -.010)], M['chrome'], up=(1, 0, 0) if S > 0 else (-1, 0, 0))
    # ribs of the hull, and rows of rivets
    for y in (.945, -.005): box('rib', P(.012, y, -.33), (.020, .017, .72), M['paint'], .006); [turned('rivet', [(0, .0036), (.004, .003), (.0062, 0)], P(.0325, y, z), (-S, 0, 0), M['paint'], 14) for z in np.arange(-.95, .36, .062) if not lo]
    box('string', P(.012, .47, .315), (.018, .50, .014), M['paint'], .005); [turned('rivet', [(0, .0036), (.004, .003), (.0062, 0)], P(.0305, y, .315), (-S, 0, 0), M['paint'], 14) for y in np.arange(.02, .92, .062) if not lo]
    # the hatch: a pan pressed round its edge, on a fat rubber
    HC, HH, HR = (.47, -.575), (.385, .345), .09; tube('hgum', [P(.010, y, z) for y, z in ring(HC, HH, HR, 170)], .015, M['rubber'], 14, closed=True); a, b = np.linspace(-1, 1, 12 if lo else 150), np.linspace(-1, 1, 11 if lo else 140); hh = (HH[0] - .012, HH[1] - .012)
    def pan(u, w):
        y, z = HC[0] + u * hh[0], HC[1] + w * hh[1]; e = float(rr(y, z, HC, hh, HR - .01))
        if e > 0: k = np.array([y - HC[0], z - HC[1]]); m = np.sign(k) * (np.array(hh) - HR + .01); f = k - m; f = f / max(1e-6, np.hypot(*f)) * (HR - .01); y, z = HC + m + f; e = 0
        r = max(0., -e); x = min(abs(y - HC[0]), 1) ; return P(.022 + .020 * (1 - (1 - min(1, r / .018)) ** 2) - .014 * ss(.045, .062, r) + .010 * math.exp(-((abs(z - HC[1]) - .0) / .020) ** 2) * ss(.07, .10, r) + .010 * math.exp(-((x - .16) / .016) ** 2) * ss(.07, .10, r), y, z)
    grid('pan', [[pan(u, w) for w in b] for u in a], M['paint'], flip=fl); [bolt(P(.046, y, z), S, M['steel'], .007) for y, z in ring(HC, (hh[0] - .030, hh[1] - .030), .06, 16)]
    [box('hhinge', P(.034, .872, z), (.026, .040, .032), M['steel'], .008) for z in (-.75, -.40)]; [turned('hpin', [(0, .006), (.011, .006), (.013, 0), (.013, -.075), (0, -.080)], P(.062, .862, z + .037), (0, 0, 1), M['steel'], 24) for z in (-.75, -.40)]
    c['PART']('parts')
    for y, z, an in ((.135, -.40, .3), (.135, -.76, -.25), (.36, -.268, 1.75), (.66, -.268, 1.45), (.36, -.885, -1.7), (.66, -.885, -1.5)):
        q = P(.020, y - (.04 if y < .2 else 0), z + (.022 if z > -.3 else -.022 if z < -.8 else 0)); e = np.array([0, math.cos(an), math.sin(an)]) if y < .2 else np.array([0, math.cos(an), -math.sin(an)]); turned('dog', [(0, .040), (.010, .040), (.014, .034), (.015, .012), (.021, .008), (.022, 0)], q, (-S, 0, 0), M['steel'], 26); tube('doga', curve([q + [-S * .032, 0, 0], q + e * .04 + [-S * .036, 0, 0], q + e * .10 + [-S * .046, 0, 0]], 5 if lo else 18), lambda t: [(math.cos(a) * (.0095 - .002 * t), math.sin(a) * .0055) for a in np.linspace(0, 6.2832, 8 if lo else 16, endpoint=False)], M['steel'], up=(1, 0, 0)); turned('dogk', [(0, .010), (.008, .008), (.0105, 0), (.008, -.008), (0, -.010)], q + e * .104 + [-S * .046, 0, 0], (-S, 0, 0), M['paper3'], 20)
    # a rope to hold on to, in its eyes
    ey = [(.83, -.205), (.63, -.215), (.42, -.215), (.21, -.205)]; r_ = []
    for (a0, b0), (a1, b1) in zip(ey, ey[1:]): r_ += [P(.034 + .022 * math.sin(math.pi * t), a0 + (a1 - a0) * t, b0 + (b1 - b0) * t - .052 * math.sin(math.pi * t) ** .8) for t in np.linspace(0, 1, 5 if lo else 26)[:-1]]
    r_ += [P(.034, *ey[-1])]; tube('rope', r_, .0078, org, 12); [turned('eye', [(.0075, .006), (.0105, .010), (.0140, .006), (.0135, 0)], P(.022, *p), (-S, 0, 0), M['chrome'], 24) for p in ey]
    if not lo:
        for k in (0, 2.09, 4.19): e_ = even(np.array(r_), 420); tube('lay', [p + np.array([-S * math.cos(k + i * .55), 0, math.sin(k + i * .55)]) * .0066 for i, p in enumerate(e_)], .0030, org, 6)
    MIR.clear(); T = [[float(x) for x in P(-.018, y, z)] for y, z in ring(c['wc'], (.345, .205), .085, 24)]; H = hole(c, .8, .74, .13); H['panes'] = [T]; H['hole'][:3] = [.14, -.14, .25]; return H

def cricket(c):
    """no door at all: pipes, a net of straps, the land goes by beside one's knee"""
    S, DR, SILL, TOP = c['S'], c['DRIVER'], c['SILL'], c['TOP']; M = mats(WHEAT); M['paint'] = paint('wheat', WHEAT, 1.3, HANDS); c['PART']('base'); lo = LOW[0]; fl = S > 0; R_ = .0215; al = plain('alu', (.42, .41, .38), .38, .85, 90, .35, .7); foam = plain('foam', (.026, .025, .024), .95, 0, 520, .5, .6, .0012); canvas = vinyl('canvas', (.155, .135, .085), .8)
    P0, P1, P2 = c['PILLAR']; o = -.012; pipe = lambda n, q, r=R_, m=None, k=30: tube(n, curve([P(o, *p) for p in q], 8 if lo else k) if len(q) > 2 else [P(o, *q[0]), P(o, *q[1])], r, m or M['paint'], 20)
    T = TOP + .035; pipe('front', [P0 + (P0 - P1) * .9, P0, P1, P1 + (P2 - P1) * .85, (1.00, T - .008), (.90, T), (.5, T + .004), (.02, T), (-.30, T)], k=90); pipe('hoop', [(-.03, -1.05), (-.03, TOP + .03)]); pipe('waist', [(1.45, -.330), (-.03, -.330)]); pipe('low', [(1.45, -.86), (-.40, -.86)]); pipe('brace', [(.80, -.86), (.80, -.330)], .0175); pipe('slant', [(-.03, .02), (-.42, .40)], .0175); pipe('slant2', [(-.03, -.35), (-.42, -.84)], .0175)
    for q, e1, e2 in (((-.03, -.330), (1, 0), (0, 1)), ((-.03, -.330), (1, 0), (0, -1)), ((.80, -.330), (-1, 0), (0, -1)), ((.80, -.86), (-1, 0), (0, 1)), ((-.03, TOP + .034), (1, 0), (0, -1))):   # corner plates with a hole, welded in
        a, b = np.array(e1), np.array(e2); w = .085; c['wc'] = tuple(np.array(q) + (a + b) * .040); box('gusset', P(o, *(np.array(q) + (a + b) * .038)), (.003, .034, .034), M['paint'], .002); None if lo else turned('ghole', [(0, .0036), (.013, .0036), (.0145, .0042), (.0155, .003)], P(o, *(np.array(q) + (a + b) * .040)), (-S, 0, 0), M['dark'], 24)
    for p in ((-.03, -.330), (.80, -.330), (.80, -.86), (-.03, -.86), (-.03, .02)): turned('wring', [(R_ * 1.22, .006), (R_ * 1.34, 0), (R_ * 1.22, -.006)], P(o, p[0] + (.026 if p[0] < 0 else -.024), p[1]), (0, 1, 0), M['steel'], 26)
    # soft foam round the waist pipe, tied on
    tube('foam', [P(o, y, -.330 + .0012 * math.sin(y * 60)) for y in np.linspace(.09, .70, 3 if lo else 60)], lambda t: [(math.cos(a) * (.034 if abs(a - 4.7) > .12 else .027), math.sin(a) * (.034 if abs(a - 4.7) > .12 else .027)) for a in np.linspace(0, 6.2832, 12 if lo else 50, endpoint=False)], foam, up=(1, 0, 0))
    for y in (.13, .30, .48, .66): turned('tie', [(.0345, .0028), (.0362, .0022), (.0362, -.0022), (.0345, -.0028)], P(o, y, -.330), (0, 1, 0), M['black'], 40); box('tieh', P(o + .037, y, -.322), (.003, .004, .005), M['black'], .001)
    # the roof: canvas laced to the pipe
    Y = np.linspace(1.10, -.42, 6 if lo else 60); cl = lambda y: [(d, T + .020 + .110 * (1 - (1 - min(d / .62, 1)) ** 2.0) - .010 * (1 - math.cos((y - .02) * 6.2832 / .48)) * min(1, d * 6)) for d in np.r_[np.linspace(-.02, .2, 4 if lo else 14), np.linspace(.26, 1.05, 4 if lo else 12)]]; grid('canvas', [[(S * (1.0 - d), y, z) for d, z in cl(y)] for y in Y], canvas, flip=fl); tube('chem', [(S * 1.0, y, T + .034 + .002 * math.sin(y * 40)) for y in Y], .0055, canvas, 10)
    if not lo: [turned('lace', [(R_ + .001, .0030), (R_ + .0045, .0), (R_ + .001, -.0030)], P(o, y, T + .002 if y < .95 else T), (0, 1, .22), M['thread'], 30) for y in np.arange(-.02, .94, .085)]
    # outside: the wing's tin low down, the floor's plate with its pattern, a seat's shell
    grid('tin', [[P(-.030 + .004 * math.sin(y * 11) * math.sin(z * 17), y, z) for z in np.linspace(-1.08, -.845, 3 if lo else 24)] for y in np.linspace(1.5, -.5, 4 if lo else 60)], al, flip=fl); [turned('rivet', [(0, .003), (.0035, .0026), (.0055, 0)], P(-.028, y, -.885), (-S, 0, 0), M['steel'], 12) for y in np.arange(-.1, 1.0, .07) if not lo]
    box('floor', (S * .52, .45, -1.045), (.52, .95, .008), al, .002); [box('dia', (S * (.99 - i * .036), .98 - j * .036 - (i % 2) * .018, -1.0360), (.0105, .0028, .0016), al, .001, rot('z', .785 * (1 if (i + j) % 2 else -1))) for i in range(24) for j in range(34) if not lo]
    X = lambda a: .72 - .20 * math.cos(a); tt = np.linspace(-.40, .42, 5 if lo else 40); aa = np.linspace(0, 1, 6 if lo else 40); se = lambda y, t: (S * (.93 - .075 * math.sin(min(1, t * 2.4) * 1.571) - max(0, t - .4) * .75), y, -.98 + .23 * math.sin(min(1, t * 3) * 1.571) * (1 - .25 * ss(.30, .42, y)) - .10 * ss(.33, .60, t)); grid('shell', [[se(y, t) for t in aa] for y in tt], M['vinyl'], flip=fl); tube('piping', [np.array(se(y, .30)) + [0, 0, .004] for y in tt], .0055, M['black'], 8)
    # a fire extinguisher at the rear pipe
    e = P(.055, .045, 0); C = np.array([e[0], .035, -.60]); turned('bottle', [(0, .150), (.018, .148), (.036, .130), (.042, .108), (.042, -.115), (.038, -.128), (0, -.130)], C, (0, 0, 1), M['paper3'], 44); turned('neck', [(0, .19), (.010, .19), (.012, .150), (.016, .146)], C, (0, 0, 1), M['steel'], 24); box('valve', C + [0, .012, .195], (.008, .040, .007), M['black'], .003, rot('x', .22)); [turned('strap', [(.0425, .008), (.0445, .008), (.0445, -.008), (.0425, -.008)], C + [0, 0, z], (0, 0, 1), M['steel'], 40) for z in (.06, -.07)]; box('label', C + [-S * .034, .012, .0], (.010, .020, .034), M['paper'], .004)
    c['PART']('parts')
    # the net: straps from the waist to the low pipe, sewn where they cross, a buckle to open it
    ys, zs = np.linspace(.035, .755, 8), (-.45, -.555, -.66, -.765); sag = lambda y, z: .012 * math.sin(math.pi * np.clip((y + .03) / .83, 0, 1)) * math.sin(math.pi * np.clip((-.33 - z) / .53, 0, 1)) + .004
    for i, y in enumerate(ys): p = [(P(sag(y, z) + .0022 * (-1) ** i * math.cos((z + .45) / .105 * math.pi), y, z)) for z in np.linspace(-.352, -.845, 5 if lo else 60)]; grid('v', [[q + [0, h, 0] for h in (-.0115, -.010, .010, .0115)] for q in p], M['web'], flip=fl); tube('loop', [P(o + .026 * math.cos(a), y, -.330 + .026 * math.sin(a)) for a in np.linspace(-.9, 2.2, 5 if lo else 16)], lambda t: [(-.0012, -.0115), (.0012, -.0115), (.0012, .0115), (-.0012, .0115)], M['web'], up=(1, 0, 0)) if False else None
    for j, z in enumerate(zs):
        p = [(P(sag(y, z) - .0022 * math.cos((y - .035) / .1029 * math.pi) + .001, y, z)) for y in np.linspace(-.012, .782, 6 if lo else 90)]; grid('h', [[q + [0, 0, h] for h in (-.0115, -.010, .010, .0115)] for q in p], M['web'], flip=S < 0)
        if not lo:
            for y in ys: k = .0075; s_ = float(sag(y, z)) + .0045; stitches('x1', [P(s_, y - k, z - k), P(s_, y + k, z + k)], M['thread'], .0036, .0006); stitches('x2', [P(s_, y - k, z + k), P(s_, y + k, z - k)], M['thread'], .0036, .0006)
    q = P(.022, .755, -.385); box('buckle', q, (.007, .024, .032), M['black'], .005); box('press', q + [-S * .006, 0, .008], (.004, .012, .012), M['paper3'], .003); box('tongue', q + [0, 0, -.040], (.002, .013, .016), M['steel'], .001)
    M['skin'] = M['black']; outside_mirror(c, M, (1.235, 1.140, .055), (.012, .060, .075)); H = hole(c, .8, .74, .0); H['panes'] = []; H['hole'][:3] = [.0, -.845, TOP]; return H
