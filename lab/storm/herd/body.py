"""The cattle of the open land as a sculpture: a field of distances made of cut sections (torso, neck, head, legs) and of the bones and muscles that show under the skin.
Metres: x to the side (only the half x >= 0 is modelled, the other one is its mirror), y ahead, z up, the ground at 0.
build(kind) -> Body with .f(x, y, z) -> distance, for kind 'cow', 'bull', 'calf'."""
import numpy as np

def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def spline(T, V, t):
    """a smooth curve through the table (monotone cubic, so nothing bulges between two rows)"""
    T, V = np.asarray(T, float), np.asarray(V, float); h = np.diff(T); d = np.diff(V) / h; m = np.zeros_like(V); m[0], m[-1] = d[0], d[-1]
    for i in range(1, len(T) - 1): m[i] = 0 if d[i - 1] * d[i] <= 0 else 3 * (h[i - 1] + h[i]) / ((2 * h[i] + h[i - 1]) / d[i - 1] + (h[i] + 2 * h[i - 1]) / d[i])
    t = np.clip(t, T[0], T[-1]); i = np.clip(np.searchsorted(T, t, 'right') - 1, 0, len(T) - 2); H = h[i]; s = (t - T[i]) / H
    return (2 * s**3 - 3 * s**2 + 1) * V[i] + (s**3 - 2 * s**2 + s) * H * m[i] + (-2 * s**3 + 3 * s**2) * V[i + 1] + (s**3 - s**2) * H * m[i + 1]

def loft(T, cu, wu, cv, vp, vm, ep, em):
    """a body of sections: at height t an oval round (cu, cv), wu wide to both sides, vp far to v+, vm to v-; ep, em: how square each half is (2 = round)"""
    def f(t, u, v):
        c, w, k, a, b, p, m = (spline(T, q, t) for q in (cu, wu, cv, vp, vm, ep, em)); du = np.abs(u - c); dv = v - k; up = dv > 0; h = np.where(up, a, b); e = np.where(up, p, m)
        F = np.maximum((du / w)**e + (np.abs(dv) / h)**e, 1e-9)**(1 / e); r = np.hypot(du, dv); d = np.where(r > 1e-6, r - r / F, -np.minimum(w, h)); out = np.maximum(np.maximum(T[0] - t, t - T[-1]), 0)
        return np.where(out > 0, np.where(d > 0, np.hypot(d, out), np.maximum(d, out)), d)
    return f

class Body:
    def __init__(s): s.parts = []; s.skins = []
    def add(s, name, f, k, bone=None): s.parts.append((name, f, k, bone))
    def dig(s, f, k, deep=None): s.parts.append((None, f, k, deep))   # only out of what is there already
    def f(s, x, y, z, fine=False):
        x = np.abs(x); d = np.full(x.shape, 9.0)
        for n, g, k, b in s.parts:
            e = g(x, y, z) * (1 if n else -1)
            if n is None and b: e = np.minimum(e, d + b)   # a cut that is only skin deep
            h = np.maximum(k - np.abs(d - e), 0) / k; q = h * h * h * k / 6; d = np.minimum(d, e) - q if n else np.maximum(d, e) + q
        for g in s.skins: d = d + g(x, y, z, fine)
        return d

def ell(c, r, tilt=0, yaw=0, roll=0):
    """an egg; tilt: its y end goes up, yaw: its y end goes out, roll: its x end goes up"""
    ct, st, cy, sy, cr, sr = np.cos(tilt), np.sin(tilt), np.cos(yaw), np.sin(yaw), np.cos(roll), np.sin(roll)
    def f(x, y, z):
        X, Y, Z = x - c[0], y - c[1], z - c[2]; X, Y = X * cy - Y * sy, X * sy + Y * cy; Y, Z = Y * ct + Z * st, -Y * st + Z * ct; X, Z = X * cr + Z * sr, -X * sr + Z * cr
        k0 = np.sqrt((X / r[0])**2 + (Y / r[1])**2 + (Z / r[2])**2); k1 = np.sqrt((X / r[0]**2)**2 + (Y / r[1]**2)**2 + (Z / r[2]**2)**2); return np.where(k1 > 1e-9, k0 * (k0 - 1) / np.maximum(k1, 1e-9), -min(r))
    return f

def rod(a, b, ra, rb, flat=1):
    a, b = np.array(a, float), np.array(b, float); d = b - a; l = d @ d
    def f(x, y, z):
        X, Y, Z = x - a[0], y - a[1], z - a[2]; h = np.clip((X * d[0] + Y * d[1] + Z * d[2]) / l, 0, 1); return (np.sqrt(((X - d[0] * h) / flat)**2 + (Y - d[1] * h)**2 + (Z - d[2] * h)**2) - (ra + (rb - ra) * h)) * min(1, flat)
    return f

def sheet(P, th):
    """a fold of skin in the middle: P its outline seen from the side (y, z), th its half thickness"""
    P = np.array(P, float)
    def f(x, y, z):
        d = np.full(y.shape, 9.0); ins = np.zeros(y.shape, bool)
        for i in range(len(P)):
            a, b = P[i], P[(i + 1) % len(P)]; e = b - a; wy, wz = y - a[0], z - a[1]; h = np.clip((wy * e[0] + wz * e[1]) / (e @ e), 0, 1); d = np.minimum(d, np.hypot(wy - e[0] * h, wz - e[1] * h)); c = ((a[1] > z) != (b[1] > z)) & (y < (b[0] - a[0]) * (z - a[1]) / np.where(b[1] == a[1], 1e-9, b[1] - a[1]) + a[0]); ins ^= c
        d = np.where(ins, -d, d) + th; w = np.abs(x) - 0; return np.where(d > 0, np.hypot(d, w), np.maximum(w, d)) - th
    return f

def frame(o, a):
    """turns the world into (along, side, up) of a part that points from o the way a (in the y-z plane)"""
    c, s = np.cos(a), np.sin(a); return lambda x, y, z: ((y - o[1]) * c + (z - o[2]) * s, x, -(y - o[1]) * s + (z - o[2]) * c)

# ---- the tables ------------------------------------------------------------------------------------------------------------------------------------------------
# torso: y, top, floor, half width, height of the widest place, squareness above, below
COW = dict(
 torso=[(-.865, 1.215, 1.04, .050, 1.12, 2.0, 2.0), (-.82, 1.275, .95, .135, 1.10, 2.1, 2.0), (-.74, 1.322, .87, .200, 1.08, 2.2, 2.0), (-.60, 1.343, .79, .236, 1.05, 2.3, 2.0), (-.44, 1.348, .705, .248, 1.03, 2.5, 2.2), (-.28, 1.340, .630, .262, .97, 2.7, 2.3),
        (-.10, 1.326, .578, .300, .90, 2.6, 2.3), (.08, 1.318, .562, .322, .875, 2.3, 2.3), (.24, 1.318, .580, .306, .88, 2.05, 2.2), (.38, 1.328, .605, .262, .90, 1.75, 2.1), (.50, 1.338, .622, .222, .92, 1.5, 2.0), (.62, 1.318, .632, .200, .93, 1.55, 2.0), (.74, 1.262, .655, .172, .93, 1.8, 2.0), (.835, 1.17, .71, .115, .93, 2.0, 2.0), (.875, 1.08, .79, .050, .93, 2.0, 2.0)],
 # front leg by height: z, x of its middle, half width, y of its middle, ahead, behind
 fore=[(.0, .165, .040, .520, .05, .05), (.078, .163, .046, .522, .050, .050), (.100, .162, .040, .516, .042, .045), (.135, .161, .0455, .508, .043, .050), (.165, .160, .037, .505, .034, .044), (.22, .160, .0310, .504, .0285, .038), (.30, .160, .0315, .504, .0290, .037), (.345, .160, .038, .507, .036, .043), (.385, .160, .0480, .510, .047, .052), (.435, .161, .0495, .510, .049, .052), (.480, .162, .0445, .505, .047, .050), (.56, .166, .050, .498, .056, .064), (.66, .172, .065, .490, .076, .092), (.76, .176, .076, .490, .100, .118), (.88, .176, .070, .510, .120, .120), (1.0, .160, .040, .52, .09, .09)],
 # hind leg
 hind=[(.0, .158, .040, -.725, .05, .05), (.078, .156, .046, -.722, .050, .050), (.100, .155, .040, -.730, .040, .045), (.135, .154, .0460, -.742, .043, .050), (.165, .153, .038, -.748, .036, .045), (.22, .152, .0315, -.756, .032, .038), (.31, .152, .0320, -.766, .034, .037), (.38, .152, .0395, -.774, .045, .044), (.44, .153, .0435, -.776, .054, .056), (.50, .154, .0420, -.766, .056, .072), (.555, .156, .0430, -.742, .062, .074), (.62, .161, .052, -.702, .084, .082), (.70, .169, .070, -.655, .128, .110), (.79, .176, .089, -.618, .172, .150), (.90, .176, .100, -.596, .200, .180), (1.02, .160, .098, -.585, .20, .20), (1.14, .12, .06, -.58, .15, .15)],
 # neck along its own line: how far, half width, middle above the line, up, down, squareness
 neck_o=(0, .56, 1.115), neck_a=.435, neck=[(-.10, .150, .00, .20, .29, 1.7, 1.8), (.06, .134, .00, .196, .285, 1.7, 1.8), (.20, .110, .000, .146, .262, 1.8, 1.7), (.34, .090, -.010, .098, .222, 1.9, 1.7), (.46, .084, -.026, .076, .186, 2.0, 1.9), (.56, .076, -.036, .056, .135, 2.0, 2.0)],
 # the loose skin under it, seen from the side
 lap=[(.55, .75), (.60, .610), (.72, .600), (.83, .645), (.905, .735), (.948, .835), (.982, .935), (1.010, 1.022), (1.045, 1.092), (1.00, 1.20), (.80, 1.00)],
 # head from the poll to the nose: how far, half width, middle, up (the face), down (the jaw), squareness. Twice and a bit as long as it is wide at the eyes, more than half as deep at the jaw as it is long, the muzzle nearly as wide as the brow
 head_o=(0, 1.115, 1.385), head_a=-.80, head=[(-.024, .074, -.092, .048, .056, 2.8, 2.0), (.006, .094, -.078, .068, .088, 3.2, 2.0), (.045, .101, -.068, .070, .128, 3.4, 1.9), (.105, .107, -.066, .072, .172, 3.5, 1.8), (.165, .109, -.066, .073, .188, 3.4, 1.8), (.225, .103, -.064, .071, .180, 3.1, 1.9), (.285, .094, -.062, .068, .158, 2.8, 2.1), (.340, .0885, -.062, .065, .136, 2.7, 2.3), (.395, .0880, -.064, .063, .117, 2.7, 2.5), (.440, .0890, -.068, .061, .100, 2.8, 2.7), (.474, .0860, -.072, .057, .090, 2.9, 2.8), (.491, .074, -.076, .046, .072, 2.7, 2.6), (.499, .050, -.080, .030, .048, 2.4, 2.4)])

def MOUTH(x, t):
    """where the lips meet (up in the head's own measure)"""
    return -.1150 - (.47 - t) * .12 - .016 * (x / .08)**2

def leg_table(rows): T = [r[0] for r in rows]; return loft(T, [r[1] for r in rows], [r[2] for r in rows], [r[3] for r in rows], [r[4] for r in rows], [r[5] for r in rows], [2.0] * len(T), [2.0] * len(T))

def build(kind='cow', S=None):
    """bull and calf are worked out in the cow's own measure (no udder; the bull with its crest and heavy neck, the calf without loose skin); shape.py then gives them their size"""
    S = S or COW; B = Body(); B.kind = kind; t = S['torso']; bull, calf = kind == 'bull', kind == 'calf'
    if bull: S = dict(S, neck=[(a, w * m, c, u * (1 + .11 * q), d * (1 + .10 * q), e, g) for (a, w, c, u, d, e, g), m, q in zip(S['neck'], (1.42, 1.50, 1.55, 1.50, 1.35, 1.2), (.5, 1, 1.25, 1.2, .9, .4))])
    if calf: S = dict(S, neck=[(a, w * .86, c, u * .92, d * .82, e, g) for (a, w, c, u, d, e, g) in S['neck']], lap=[(.55, .80), (.60, .735), (.68, .710), (.735, .74), (.775, .81), (.820, .90), (.878, .99), (.945, 1.07), (1.02, 1.13), (.98, 1.20), (.80, 1.00)])
    if calf: t = [(a, b, c + .085 * float(ss(-.75, -.45, a) * ss(.62, .40, a)), w * (1 - .10 * float(ss(-.5, -.1, a) * ss(.5, .2, a))), max(m, min(c + .20, b - .06)), e, g) for (a, b, c, w, m, e, g) in t]; t = t[:-3] + [(.70, 1.262, .690, .160, .95, 1.8, 2.0), (.765, 1.18, .755, .105, .96, 2.0, 2.0), (.805, 1.09, .82, .062, .96, 2.0, 2.0), (.820, 1.02, .88, .030, .96, 2.0, 2.0)]
    L = loft([r[0] for r in t], [0] * len(t), [r[3] for r in t], [r[4] for r in t], [r[1] - r[4] for r in t], [r[4] - r[2] for r in t], [r[5] for r in t], [r[6] for r in t])
    B.add('torso', lambda x, y, z: L(y, x, z), .03)
    # the bones under the skin: hips, pins, the chine, the ends of the short ribs, the shoulder blade and its point
    B.add('hook', ell((.176, -.345, 1.262), (.066, .095, .058), .15, -.35), .16); B.add('hook2', rod((.09, -.50, 1.312), (.185, -.36, 1.272), .035, .034), .10); B.add('loin', ell((.075, -.40, 1.290), (.115, .20, .056)), .10); B.add('rump', ell((.140, -.545, 1.222), (.080, .185, .075), .12, -.12), .13); B.add('pin', ell((.108, -.795, 1.185), (.046, .062, .052)), .10); B.add('thurl', ell((.195, -.575, 1.105), (.070, .13, .10)), .11)
    B.add('chine', rod((0, .44, 1.318), (0, -.66, 1.322), .030, .034), .06); B.add('wither', ell((0, .50, 1.285), (.050, .17, .070)), .09)
    B.add('blade', ell((.172, .475, 1.045), (.070, .130, .235), -.20, 0, .20), .13); B.add('point', ell((.150, .715 - .035 * calf, .905), (.066 - .010 * calf, .090 - .015 * calf, .105 - .01 * calf)), .14); B.add('triceps', ell((.200, .440, .835), (.066, .125, .125), .35), .085); B.add('brisket', ell((0, .660 - .05 * calf, .705 + .08 * calf), (.112 + .03 * bull, .175 - .070 * calf, .110 - .045 * calf), .30), .17)
    if bull: B.add('crest', ell((0, .80, 1.330), (.115, .27, .105), .10), .13); B.add('hump', ell((0, .56, 1.335), (.130, .24, .085), -.05), .11); B.add('arm', ell((.205, .52, .95), (.085, .17, .24), -.2), .10); B.add('sheath', ell((0, -.20, .600), (.040, .16, .045), .12), .09)
    F = leg_table(S['fore']); H = leg_table(S['hind']); B.add('fore', lambda x, y, z: F(z, x, y), .055); B.add('hind', lambda x, y, z: H(z, x, y), .075)
    B.add('stifle', ell((.190, -.445, .775), (.062, .070, .095), .3), .075); B.add('ham', ell((.150, -.715, .945), (.110, .110, .20), .15), .09)
    # sinews: the string of the hock, the sinew behind each shank
    B.add('heel', rod((.154, -.834, .520), (.162, -.765, .740), .0165, .016), .070); B.add('hocktip', ell((.154, -.834, .524), (.020, .021, .034), -.2), .035); B.add('sinew', rod((.152, -.800, .42), (.153, -.785, .17), .0150, .0150), .018); B.add('sinewf', rod((.160, .470, .36), (.160, .468, .17), .0150, .0160), .018); B.add('pisi', ell((.166, .462, .412), (.019, .016, .024)), .025)
    # hoofs: two claws, and the two small ones behind
    def claw(cx, cy, s):
        def f(x, y, z):
            u, v = x - cx, y - cy; k = np.clip(1 - z / .085, 0, 1); a = .030 + .0055 * k; o = np.abs(u) - (.0285 + .003 * k); vv = v - .010 - .022 * k; h = np.where(vv > 0, .050 + .026 * k, .046 + .004 * k)
            q = np.hypot(o / a, vv / h); d = (q - 1) * np.minimum(a, h) * .9; d = np.maximum(d, z - .082 - .10 * (-(vv)) * .35); return np.maximum(d, .001 - z)
        return f
    B.add('hooff', claw(.164, .522, 1), .007); B.add('hoofh', claw(.157, -.728, 1), .007)
    for (cx, cy) in ((.161, .459), (.154, -.793)):
        B.add('dew', ell((cx + .020, cy, .118), (.0125, .0135, .019), -.4), .010); B.add('dew', ell((cx - .020, cy, .118), (.0125, .0135, .019), -.4), .010)
    # neck with its crest and the loose skin that hangs from throat to brisket
    n = S['neck']; N = loft([r[0] for r in n], [0] * len(n), [r[1] for r in n], [r[2] for r in n], [r[3] for r in n], [r[4] for r in n], [r[5] for r in n], [r[6] for r in n]); fr = frame(S['neck_o'], S['neck_a']); B.add('neck', lambda x, y, z: (lambda q: N(q[0], q[1], q[2]))(fr(x, y, z)), .10)
    B.add('dewlap', sheet(S['lap'], .020), .085)
    if not calf: B.add('throat', ell((0, .815, .895), (.066 + .02 * bull, .105, .250), .28), .11)
    # the head
    h = S['head']; D = loft([r[0] for r in h], [0] * len(h), [r[1] for r in h], [r[2] for r in h], [r[3] for r in h], [r[4] for r in h], [r[5] for r in h], [r[6] for r in h]); hd = frame(S['head_o'], S['head_a']); on = lambda g: (lambda x, y, z: (lambda q: g(q[1], q[0], q[2]))(hd(x, y, z)))
    B.head = hd; B.add('head', on(lambda x, t, v: D(t, x, v)), .030); B.add('cheek', on(ell((.068, .135, -.165), (.040, .082, .070))), .050); B.add('jaw', on(rod((.046, .20, -.200), (.034, .37, -.156), .026, .022)), .060); B.add('poll', on(ell((0, .010, -.040), (.086, .034, .037))), .05)
    B.add('browr', on(ell((.088, .158, -.031), (.026, .060, .022), 0, .0)), .065); B.add('cheekb', on(rod((.098, .190, -.098), (.060, .330, -.086), .017, .010)), .060)
    # the muzzle: broad, square, wet; the upper lip over the mouth, the lower one a little shorter, a soft chin
    B.add('muz', on(ell((0, .438, -.066), (.092, .070, .062))), .022); B.add('nosw', on(ell((.054, .442, -.040), (.035, .044, .029))), .028); B.add('lipu', on(ell((.040, .440, -.104), (.046, .048, .030))), .022); B.add('lip', on(ell((0, .428, -.142), (.070, .048, .028))), .014); B.add('chin', on(ell((0, .398, -.166), (.046, .044, .024))), .022)
    # ears: a broad spoon that stands out to the side, below the poll, hollow to the front, on a short stalk
    e0 = np.array([.092, .026, -.082]); a1 = np.array([.972, -.02, -.232]); a1 /= np.linalg.norm(a1); a3 = np.array([.06, .80, .60]); a3 -= a1 * (a3 @ a1); a3 /= np.linalg.norm(a3); a2 = np.cross(a3, a1)
    ET = [(-.02, .022, .020), (.02, .028, .020), (.055, .050, .020), (.095, .066, .020), (.140, .067, .018), (.180, .050, .014), (.210, .027, .010), (.226, .012, .008)]; EL = .226
    def ear(x, t_, v):
        X, Y, Z = x - e0[0], t_ - e0[1], v - e0[2]; a = X * a1[0] + Y * a1[1] + Z * a1[2]; b = X * a2[0] + Y * a2[1] + Z * a2[2]; c = X * a3[0] + Y * a3[1] + Z * a3[2]; w = spline([r[0] for r in ET], [r[1] for r in ET], a); cup = .034 * ss(-.02, .05, a) * (1 - .45 * ss(.09, .22, a)); s_ = np.clip(b / w, -1.4, 1.4); mid = -cup + (cup * 1.25) * s_**2 * np.minimum(1, w / .045); th = .0112 + .005 * (1 - ss(.0, .06, a)); o = np.maximum(np.maximum(-.02 - a, a - EL), 0)
        A_ = np.abs(c - mid) - th * np.sqrt(np.clip(1.05 - s_**2 * .45, .5, 1)) + .006; B_ = (np.abs(b) - w) * .8 + .006; d = np.hypot(np.maximum(A_, 0), np.maximum(B_, 0)) + np.minimum(np.maximum(A_, B_), 0) - .006; return np.where(o > 0, np.hypot(np.maximum(d, 0), o), d) * .8
    B.earf = (e0, a1, a2, a3); B.add('ear', on(ear), .016); B.add('earroot', on(rod((.060, .012, -.086), (.112, .008, -.098), .036, .024)), .045)
    # the eye, far out at the side under its bony rim: the ball, two lids round it
    EY = (.0950, .172, -.060); er = 1.12 if calf else 1; B.eye = EY; B.add('lids', on(ell((.0955, .172, -.060), (.0320, .054 * er, .041 * er), 0, -.20)), .035); B.dig(on(ell((.1275, .1800, -.0625), (.0135, .0390 * er, .0215 * er), -.30, -.28)), .003); B.eyeball = on(ell(EY, (.0280, .0440 * er, .0320 * er), -.30))
    if calf: B.add('dome', on(ell((0, .105, -.016), (.080, .090, .032))), .05)
    if bull: B.add('curls', on(ell((0, .055, -.008), (.090, .070, .030))), .04); B.add('jowl', on(ell((.072, .170, -.180), (.045, .10, .06))), .05)
    # nostrils at the outer corners, open to the side like commas; the mouth
    B.dig(on(ell((.0610, .482, -.050), (.0170, .032, .0170), .0, .62, -.6)), .010); B.dig(on(ell((.0735, .4705, -.0535), (.0135, .022, .0095), .0, .75, -.5)), .010)
    # hollows: the flank before the hip, behind the shoulder, beside the tail, between the haunches, over the elbow, above the eye
    B.dig(ell((.330, -.205, 1.175), (.075, .105, .085), .3), .12); B.dig(ell((.350, .290, 1.03), (.050, .070, .26)), .11); B.dig(ell((.064, -.845, 1.262), (.022, .045, .050)), .06); B.dig(ell((0, -.905, .93), (.026, .10, .28)), .075); B.dig(on(ell((.121, .088, -.044), (.020, .042, .022))), .055)
    if kind == 'cow': B.dig(ell((.255, -.30, .74), (.06, .10, .10)), .11)
    # the udder of a cow that raises a calf
    if kind == 'cow':
        B.udder = ell((.062, -.475, .640), (.088, .165, .092), .12); B.add('udder', B.udder, .035)
        for ty in (-.41, -.54): B.add('teat', rod((.062, ty, .565), (.066, ty - .002, .520), .0155, .0115), .016)
    if kind == 'cow': B.add('flankskin', ell((.140, -.36, .745), (.050, .125, .095 - .02 * (kind != 'cow')), -.35), .13)
    # the tail; its long hair is made of threads (hair.py)
    B.add('tail', rod((0, -.76, 1.305), (0, -.872, 1.245), .036, .029), .07); B.add('tail2', rod((0, -.872, 1.245), (0, -.915, 1.05), .028, .021), .022); B.add('tail3', rod((0, -.915, 1.05), (0, -.905, .66), .0205, .0130), .015)
    def skin(x, y, z, fine):
        # ribs, faint; folds of the neck, of the elbow and the flank; hide is never as smooth as an egg
        rib = np.exp(-(((y - .02) / .26)**2) - ((z - .97) / .19)**2) * ss(.17, .24, x); d = -.0016 * rib * np.cos((y + (z - 1) * .32) * 78)
        g = ss(.60, .72, y) * ss(1.10, .98, y) * ss(.70, .82, z) * ss(1.34, 1.2, z); d = d - .0030 * g * np.sin((y * .82 + z * .57) * 47 + 3.1 * np.sin(z * 7 + y * 4) + 2.0 * np.sin(z * 17 - y * 11)) * np.clip(np.sin(y * 13 + z * 19 + 1.5) * 1.3, 0, 1)
        fl = np.exp(-(((y + .30) / .10)**2) - ((z - .76) / .10)**2) * ss(.1, .18, x); d = d - .0011 * fl * np.sin((y * .8 - z * .9) * 52); el = np.exp(-(((y - .33) / .08)**2) - ((z - .76) / .10)**2) * ss(.1, .18, x); d = d - .0020 * el * np.sin((y * .9 + z * .5) * 74)
        d = d + .0035 * np.sin(x * 21 + 1.3) * np.sin(y * 17 + .4) * np.sin(z * 19 + 2.1)
        if fine:
            t, u, v = hd(x, y, z); m = ss(.405, .423, t + (v + .06) * .10) * ss(1.0, 1.1, y); q = (np.abs(np.sin(u * 420 + 1.7 * np.sin(t * 260))) * np.abs(np.sin((t + v) * 390 + 1.5 * np.sin(u * 230)))); d = d - .0011 * m * (q - .4); e = np.hypot(t - EY[1], (v - EY[2]) * 1.2); d = d - .0004 * np.sin(e * 640) * ss(.026, .031, e) * ss(.052, .040, e) * ss(.06, .09, np.abs(u)) * ss(.95, 1.05, y)
            mo = v - MOUTH(u, t); d = d + .0055 * np.exp(-(mo / .0042)**2) * ss(.335, .37, t) * ss(1., 1.1, y)   # the line of the mouth
            c = ss(.31, .37, t) * ss(.415, .385, t) * ss(1., 1.1, y); d = d - .0002 * c * np.sin(t * 700); d = d - .0008 * np.sin(z * 230 + np.sin(y * 60)) * ss(.09, .08, z)
        return d
    B.skins.append(skin); return B
