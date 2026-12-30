"""The Last Round: a bar with a pool table, darts, booths, a jukebox and a way out at the back, built with the lane's kit (kit.py, lane.py). It has a place of its own:
   x along the street, y into the house, z up; 0, 0, 0 is the middle of its door, on the line of the house front. town/roam-bar.js sets it down wherever a door of 1.80 x 2.25 m and a front of 11.6 m are free.
   Groups that are not 'still' stay movable in the app: doorL, doorR, wc1, wc2, back (doors), seat0-7 (stools turn), fan0-1, screen …
   The lamps come in sets (LAMP): '' the bar's own, 'juke' 'red' 'blue' what glows in colours, 'cop1' 'cop2' a police car outside, 'sky' the light of day or of lightning through the windows."""
import numpy as np, math, os, sys, json
import bpy; import kit; from kit import Kit, V, MATS, SIZE
NEW = ['x15', 'bartop', 'walnut', 'boards', 'leather', 'felt', 'tin', 'hexa', 'flask', 'screen', 'stucco']
if 'bartop' not in MATS: MATS += NEW; SIZE.update(bartop=1.8, walnut=1.2, boards=2.4, leather=.8, felt=.6, tin=1.2, hexa=1.2, stucco=2.4)
import lane; lane.GLY.setdefault('U', [[(0, 1), (0, .30), *lane.arc(.31, .30, .31, 180, 360, 12, .30), (.62, 1)]]); from lane import PIC, pendant, frame, paper, glass, gooseneck, arc, word, neon as neon_, IRON, BRASS, STEEL, DARK, STONE, WALN, WARM, BULB
pi = math.pi; X0, X1, Y0, Y1, H = -4.7, 6.3, .35, 16.4, 3.9; POOL = (3.0, 12.9); BARREL = (-3.55, 12.55); DART = (-2.2, Y1); HALL = (.15, 1.45, 19.8); NICK = (1., 1., 1.)
WAL = (.80, .66, .55); OX = (.150, .018, .014); DEEP = (.070, .135, .112); GOLD = (.62, .44, .19); CREAM = (.46, .38, .26); LEAD = (.16, .17, .17); LAMP = {}; KEYS = ['', 'juke', 'red', 'blue', 'cop1', 'cop2', 'sky']; NOTE = {}
class Kit(Kit):
    """right, out, up stand here as they do in the world (the lane's are mirrored). A picture on a wall looks out of the wall; afterwards every picture that would read backwards is turned over (read)"""
    hang = False
    def at(s, o, right, out): s.hang = tuple(right) != (1, 0, 0); return super().at(o, right, out)
    def pic(s, p, cell, a=0., col=(1, 1, 1), mat='pic', **k):
        if s.hang and 'n' not in k and 'ns' not in k:
            q = np.asarray(p, float); n = np.cross(q[1] - q[0], q[2] - q[0]); n /= np.linalg.norm(n) + 1e-12
            if abs(n[2]) < .7: k['n'] = tuple(-n)
        super().pic(p, cell, a, col, mat, **k)
SCREEN = dict(telly=(0, 0, .7, .40), sleeve=(0, .5, .5, 1), game=(.5, .5, 1, 1), marquee=(0, .40, .5, .5))
def read(K):
    I = {MATS.index('pic'): np.array(list(PIC.values())), MATS.index('screen'): np.array(list(SCREEN.values()))}; n_ = 0
    for i, f in enumerate(K.F):
        if f[4] not in I: continue
        w, nn, uv = f[:3]; m = uv.mean(0); C = I[f[4]]; k = np.flatnonzero((C[:, 0] <= m[0]) & (m[0] <= C[:, 2]) & (C[:, 1] <= m[1]) & (m[1] <= C[:, 3]))
        if not len(k): continue
        a, b = w[1] - w[0], w[2] - w[0]; d1, d2 = uv[1] - uv[0], uv[2] - uv[0]; det = d1[0] * d2[1] - d1[1] * d2[0]; g = np.cross(a, b) @ nn.mean(0)
        if det * g < 0: c = C[k[0]]; uv = uv.copy(); uv[:, 0] = c[0] + c[2] - uv[:, 0]; K.F[i] = (*f[:2], uv, *f[3:]); n_ += 1
    return n_
def lamp(K, u, v, z, col, W, r=.03, key=''): LAMP.setdefault(key, []).append(dict(p=(V(u, v, z) @ K.B + K.O).tolist(), c=list(col), w=W, r=r))
def wall(K, w):   # what hangs on a wall: u along it (to the left for who looks at it), v out of it
    {'L': lambda: K.at((X0, Y1, 0), (0, -1, 0), (1, 0, 0)), 'R': lambda: K.at((X1, Y0, 0), (0, 1, 0), (-1, 0, 0)), 'B': lambda: K.at((X1, Y1, 0), (-1, 0, 0), (0, -1, 0)), 'F': lambda: K.at((X0, Y0, 0), (1, 0, 0), (0, 1, 0)), 'O': lambda: K.at((0, 0, 0), (-1, 0, 0), (0, -1, 0)), '0': lambda: K.at((0, 0, 0), (1, 0, 0), (0, 1, 0))}[w](); return K
def group(K, g, f): was = K.group; K.group = g; f(); K.group = was
def catmull(L, n):   # bent as glass is bent
    P = np.array([L[0], *L, L[-1]], float); return [tuple(.5 * (2 * P[i] + (P[i + 1] - P[i - 1]) * t + (2 * P[i - 1] - 5 * P[i] + 4 * P[i + 1] - P[i + 2]) * t * t + (3 * P[i] - P[i - 1] - 3 * P[i + 1] + P[i + 2]) * t ** 3)) for i in range(1, len(P) - 2) for t in np.arange(n) / n] + [tuple(P[-1])]
def ends(S):   # a ring of glass has two ends, side by side
    return [[*L[:-1], (L[-1][0] * .75 + L[-2][0] * .25 + .012, L[-1][1] * .75 + L[-2][1] * .25)] if len(L) > 3 and abs(L[0][0] - L[-1][0]) + abs(L[0][1] - L[-1][1]) < 1e-6 else L for L in S]
def neon(K, u, v, z, strokes, k, col, key, g=1., r=.0085, W=3.): strokes = ends(strokes); neon_(K, u, v, z, strokes, k, col, g, r, group='n' + key); P = np.concatenate([np.array(s) for s in strokes]); a, b = P.min(0), P.max(0); [lamp(K, u + (a[0] + (b[0] - a[0]) * t) * k, v + .10, z + (a[1] + b[1]) / 2 * k, col, W / 3, .10, key) for t in (.17, .5, .83)]
# ---------------------------------------------------------------- shapes
def plate(K, outline, holes, z, mat, col, a=1., up=True, uvo=(0, 0), swap=False):
    """a flat piece with any outline and holes in it, one piece of light"""
    from mathutils.geometry import tessellate_polygon; from mathutils import Vector
    L = [[Vector((x, y, 0)) for x, y in P] for P in [outline, *holes]]; F = np.array([p for P in [outline, *holes] for p in P], float); id_ = K.chart(); S = SIZE.get(mat, 1.); n = (0, 0, 1 if up else -1); lo = F.min(0)
    for t in tessellate_polygon(L): q = F[list(t)]; uv = (q[:, ::-1] if swap else q) / S + uvo; K.face([(x, y, z) for x, y in q], mat, col, a, n=n, uv=uv, big=False, ch=(id_, q - lo))
def hoop(K, outline, z0, z1, mat, col, a=1., inward=False, soft=True, v0=0.):
    """the side of such a piece"""
    P = np.array(outline, float); P = np.concatenate([P, P[:1]]); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); S = SIZE.get(mat, 1.); id_ = K.chart(); ar = np.sum(P[:-1, 0] * P[1:, 1] - P[1:, 0] * P[:-1, 1]); g = (1 if ar > 0 else -1) * (-1 if inward else 1); e = np.diff(P, axis=0); N = np.stack([e[:, 1], -e[:, 0]], 1) * g; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12; m = len(e)
    for i in range(m):
        n0 = N[i] + N[i - 1] if soft and N[i] @ N[i - 1] > .7 else N[i]; n1 = N[i] + N[(i + 1) % m] if soft and N[i] @ N[(i + 1) % m] > .7 else N[i]; q = np.array([[L[i], z0 + v0], [L[i + 1], z0 + v0], [L[i + 1], z1 + v0], [L[i], z1 + v0]]); K.face([(*P[i], z0), (*P[i + 1], z0), (*P[i + 1], z1), (*P[i], z1)], mat, col, a, ns=[(*n0, 0), (*n1, 0), (*n1, 0), (*n0, 0)], uv=q[:, ::-1] / S if mat in ('walnut', 'bartop', 'wood') else q / S, big=False, ch=(id_, q))
def oval(cx, cy, r, n=28, a0=0., a1=2 * pi): full = abs(a1 - a0) > 6.28; return [(cx + r * math.cos(a), cy + r * math.sin(a)) for a in np.linspace(a0, a1, n, endpoint=not full)]
def rrect(x0, y0, x1, y1, r, n=6): return [p for c, a in (((x1 - r, y0 + r), -pi / 2), ((x1 - r, y1 - r), 0), ((x0 + r, y1 - r), pi / 2), ((x0 + r, y0 + r), pi)) for p in oval(*c, r, n, a, a + pi / 2)]
def panel(K, u0, u1, z0, z1, v=0., mat='walnut', col=WAL, deep=.012):
    """a framed field: a groove round it, its middle raised"""
    K.box(u0, u1, v - .004, v + .010, z0, z1, mat, col, e=.004, skip='b'); r = .035
    for q in ((u0, u1, z0, z0 + r), (u0, u1, z1 - r, z1)): K.box(*q[:2], v, v + deep + .012, *q[2:], mat, tuple(c * .86 for c in col), e=.008, skip='b', long=0)
    for q in ((u0, u0 + r), (u1 - r, u1)): K.box(*q, v, v + deep + .012, z0 + r, z1 - r, mat, tuple(c * .86 for c in col), e=.008, skip='b', long=2)
    e = .055; K.box(u0 + r + .012, u1 - r - .012, v, v + deep + .007, z0 + r + .012, z1 - r - .012, mat, col, e=min(e, .05), skip='b', long=2)
def wains(K, u0, u1, h=1.12, step=.62, gaps=()):
    """panelled up to the elbow, with a foot and a rail one can put a glass on"""
    def piece(a, b):
        if b - a < .05: return
        K.box(a, b, 0, .018, 0, h, 'walnut', WAL, e=0, skip='bu'); K.box(a, b, 0, .034, 0, .17, 'walnut', tuple(c * .8 for c in WAL), e=.008, skip='bu', long=0); K.box(a, b, 0, .042, 0, .035, 'walnut', tuple(c * .7 for c in WAL), e=.01, skip='bu', long=0); K.box(a, b, 0, .050, h - .035, h, 'walnut', WAL, e=.010, skip='b', long=0); K.box(a, b, 0, .032, h - .075, h - .035, 'walnut', tuple(c * .85 for c in WAL), e=.010, skip='b', long=0); n = max(1, round((b - a) / step)); s = (b - a) / n; [panel(K, a + s * i + .045, a + s * (i + 1) - .045, .235, h - .125, .016) for i in range(n)]
    at = u0
    for a, b in sorted(gaps): piece(at, a); at = b
    piece(at, u1)
def cushion(K, w, l, ch, h=.10, col=OX, a=.62, edge=.045, seed=0):
    """leather with stuffing in it, sewn into rolls: u 0..w (its front edge at w is rounded), v 0..l, z 0 is its underside"""
    r = np.random.default_rng(seed); sag = r.uniform(.4, 1., ch)
    def f(x, y):
        v = y * l; c = min(ch - 1, int(y * ch)); t = (y * ch) % 1. if y < 1 else 1.; roll = (max(0., math.sin(pi * t))) ** .42; u = x * (w + .06); zz = h * (.80 + .20 * roll); fall = max(0., u - (w - edge)); q = min(1., fall / (edge + .06)); zz = zz - (h * .95) * q ** 2.2; uu = min(u, w - edge + edge * math.sin(min(1., q * 1.25) * pi / 2)); en = min(1., min(v, l - v) / .03); return (uu + .010 * roll * (q > .4), v, zz * (.72 + .28 * en ** .5) - .012 * sag[c] * math.exp(-((u - w * .55) / .16) ** 2) * roll)
    K.grid(f, 14, ch * 7, 'leather', col, a)
def pint(K, u, v, z, fill=.8, beer=(.52, .20, .035), k=1.):
    K.turn(u, v, z, [(.0, 0), (.030 * k, 0), (.031 * k, .004), (.0385 * k, .10 * k), (.0425 * k, .148 * k), (.0405 * k, .148 * k), (.036 * k, .10 * k), (.028 * k, .010), (0, .010)], 'flask', (.93, .95, .95), .10, n=20)
    if fill: K.turn(u, v, z + .010, [(0, 0), (.0275 * k, 0), (.0275 * k + .0095 * k * fill, .125 * k * fill), (0, .125 * k * fill)], 'flask', beer, .30, n=18); K.turn(u, v, z + .010 + .125 * k * fill, [(.0275 * k + .0095 * k * fill, 0), (.0375 * k, .014 * k), (0, .017 * k)], 'plain', (.80, .72, .56), .7, n=18)
def tumbler(K, u, v, z, fill=.4): K.turn(u, v, z, [(0, 0), (.034, 0), (.037, .004), (.040, .086), (.038, .086), (.035, .014), (0, .013)], 'flask', (.93, .95, .95), .08, n=18); fill and K.turn(u, v, z + .013, [(0, 0), (.0345, 0), (.0345 + .003 * fill, .07 * fill), (0, .07 * fill)], 'flask', (.48, .17, .03), .30, n=16)
KINDS = [([(0, 0), (.95, 0), (1, .02), (1, .56), (.92, .63), (.44, .74), (.38, .78), (.37, .93), (.45, .935), (.45, 1.), (0, 1.)], 1.), ([(0, 0), (.95, 0), (1, .02), (1.02, .62), (.98, .66), (.40, .70), (.36, .73), (.36, .92), (.44, .925), (.44, 1.), (0, 1.)], .88), ([(0, 0), (.9, 0), (1, .03), (1, .60), (.80, .72), (.42, .82), (.36, .87), (.36, .95), (.42, .955), (.42, 1.), (0, 1.)], 1.12), ([(0, 0), (1.10, 0), (1.18, .03), (1.22, .28), (1.05, .46), (.50, .58), (.36, .66), (.34, .90), (.48, .91), (.48, 1.), (0, 1.)], .86), ([(0, 0), (.78, 0), (.84, .02), (.92, .60), (.88, .68), (.42, .76), (.36, .80), (.36, .93), (.42, .935), (.42, 1.), (0, 1.)], 1.05)]
GLAS = [((.30, .085, .014), .34), ((.36, .12, .018), .34), ((.018, .070, .026), .34), ((.80, .86, .86), .10), ((.70, .80, .84), .10), ((.05, .11, .20), .30), ((.20, .035, .012), .36), ((.44, .20, .030), .30), ((.24, .05, .10), .34)]
def bottle(K, u, v, z, k=None, h=None, turn=None, full=True):
    """u, v, z: where it stands. Glass one looks into (flask), a label, a cap"""
    R = K.R; p, hk = KINDS[int(R.integers(5)) if k is None else k]; h = (h or R.uniform(.26, .31)) * hk; r = R.uniform(.034, .041); col, a = GLAS[int(R.integers(len(GLAS)))]; q = [(x * r, y * h) for x, y in p]; K.turn(u, v, z, q[:8], 'flask', col, a, n=14); K.turn(u, v, z, q[7:], 'plain', [(.42, .30, .12), (.03, .03, .032), (.34, .04, .03), (.5, .5, .48), (.10, .05, .025)][int(R.integers(5))], .34, n=12); an = (R.uniform(-.7, .7) if turn is None else turn); i = int(R.integers(12)); x0, y0, x1, y1 = PIC[f'l{i}']; n = 8; w = 1.15; s = max(x for x, y in p[:4]) * r + .0006; lo, hi = (.13, .50) if h < .30 else (.14, .46)
    P = lambda t, zz: (u + s * math.cos(t), v + s * math.sin(t), z + zz * h)
    for j in range(n): a0, a1 = [pi / 2 + an + w * (1 - 2 * (j + m) / n) for m in (0, 1)]; xa, xb = x0 + (x1 - x0) * j / n, x0 + (x1 - x0) * (j + 1) / n; K.pic([P(a0, lo), P(a1, lo), P(a1, hi), P(a0, hi)], (xa, y0, xb, y1), ns=[(math.cos(t), math.sin(t), 0) for t in (a0, a1, a1, a0)])
def wine(K, u, v, z, up=True):   # upside down in its rack
    pr = [(0, 0), (.033, 0), (.033, .002), (.005, .006), (.004, .085), (.012, .096), (.032, .120), (.038, .150), (.034, .195), (.032, .195), (.035, .150), (.029, .122), (0, .10)]; pr = pr if up else [(r, -h) for r, h in pr]; K.turn(u, v, z, pr if up else pr[::-1], 'flask', (.93, .95, .95), .06, n=16)
def chair(K, u, v, yaw, col=(.36, .26, .20)):
    """bent beech, a cane seat"""
    K.push(u, v, 0, yaw=yaw); W = lambda P, r, rd=6: K.tube(P, r, 'walnut', col, n=8, round_=rd); K.turn(0, 0, .435, [(0, .012), (.17, .012), (.19, .018), (.20, .008), (.20, -.008), (.185, -.018), (0, -.018)], 'walnut', col, n=30)
    for s in (-1, 1): W([(s * .125, .135, .425), (s * .150, .165, .22), (s * .175, .205, 0)], [.016, .015, .012]); W([(s * .165, -.225, 0), (s * .150, -.165, .24), (s * .155, -.165, .44), (s * .165, -.215, .72), (s * .115, -.250, .885), (0, -.262, .915)], [.013, .015, .016, .015, .015, .015], 5)
    W([(-.10, -.180, .435), (-.095, -.215, .66), (0, -.236, .765), (.095, -.215, .66), (.10, -.180, .435)], .010); K.tube([(.150 * math.cos(a), .150 * math.sin(a), .225) for a in np.linspace(0, 2 * pi, 25)], .009, 'walnut', col, n=7, ends=False); K.pop()
def rtable(K, u, v, r=.38, h=.74, col=(.62, .50, .42)):
    K.turn(u, v, 0, [(.24, 0), (.25, .012), (.235, .030), (.12, .050), (.055, .085), (.040, .13), (.034, h - .14), (.050, h - .09), (.10, h - .045), (.17, h - .035)], 'metal', (.05, .05, .052), n=30); K.turn(u, v, h - .035, [(0, 0), (r - .02, 0), (r, .008), (r + .003, .020), (r - .006, .033), (r - .014, .035), (0, .035)], 'bartop', col, n=52)
def seat(K, u, v, i, z=.76):
    """a stool: an iron foot, a ring for the shoes; its cushion turns"""
    K.turn(u, v, 0, [(0, 0), (.215, 0), (.222, .010), (.200, .024), (.09, .040), (.040, .065), (.030, .10), (.026, z - .09), (.040, z - .075), (.040, z - .055)], 'steel', (.42, .41, .40), .30, n=34); K.tube([(u + .165 * math.cos(a), v + .165 * math.sin(a), .27) for a in np.linspace(0, 2 * pi, 33)], .010, 'steel', BRASS, .30, n=8, ends=False); [K.tube([(u + .026 * math.cos(a), v + .026 * math.sin(a), .27), (u + .16 * math.cos(a), v + .16 * math.sin(a), .27)], .006, 'steel', BRASS, .3, n=6) for a in (0, 2.09, 4.19)]
    def top():
        K.turn(u, v, z - .055, [(0, 0), (.15, 0), (.178, .010), (.183, .020), (.183, .034), (.178, .040)], 'steel', BRASS, .26, n=40); n = 8
        def f(x, y): a = 2 * pi * x; R = .186 * math.sin(min(1., y * 1.02) * pi / 2) if y < 1 else .186; t = abs(math.sin(a * n / 2)) ** .5; q = math.sqrt(max(0., 1 - (R / .1865) ** 4)); rr = min(1., R / .186); return (u + R * math.cos(a), v + R * math.sin(a), z - .018 + .055 * q * (.80 + .20 * (t if rr > .22 else 1)) + (0 if rr > .1 else -.004))
        K.grid(f, n * 7, 10, 'leather', OX, .62, flip=True); K.turn(u, v, z + .026, [(.018, 0), (.016, .008), (0, .012)], 'leather', OX, n=14)
    group(K, f'seat{i}', top); NOTE.setdefault('seats', []).append([u, v, z])
# ---------------------------------------------------------------- the room
def shell(K):
    wall(K, '0'); q = K.quad; q((X0, Y0, 0), (X1, Y0, 0), (X1, Y1, 0), (X0, Y1, 0), 'boards', (.66, .635, .62), n=(0, 0, 1)); q((X0, Y0, H), (X1, Y0, H), (X1, Y1, H), (X0, Y1, H), 'tin', (.30, .235, .155), n=(0, 0, -1))
    # a mat of small tiles inside the door, let into the boards
    K.box(-1.25, 1.25, Y0 - .5, 2.05, -.02, .006, 'hexa', (.95, .92, .86), e=.003, skip='u'); K.box(-1.27, 1.27, 2.05, 2.075, -.02, .010, 'steel', BRASS, .4, e=.003, skip='u')
    wall(K, 'R'); L = Y1 - Y0; q((0, 0, 1.0), (L, 0, 1.0), (L, 0, H), (0, 0, H), 'brick', (.78, .68, .60), n=(0, 1, 0)); wains(K, 0, L)
    wall(K, 'L'); q((0, 0, 1.0), (L, 0, 1.0), (L, 0, H), (0, 0, H), 'stucco', DEEP, n=(0, 1, 0)); wains(K, 0, 5.2); wains(K, 13.10, L)
    wall(K, 'B'); B = X1 - X0; a, b = X1 - HALL[1], X1 - HALL[0]; C = (.205, .044, .036)
    for u0, u1, z0, z1 in ((0, a, 1.0, H), (b, B, 1.0, H), (a, b, 2.32, H)): q((u0, 0, z0), (u1, 0, z0), (u1, 0, z1), (u0, 0, z1), 'stucco', C, n=(0, 1, 0))
    wains(K, 0, B, gaps=[(a - .11, b + .11)])
    for s0, s1 in ((a - .11, a + .02), (b - .02, b + .11)): K.box(s0, s1, -.22, .045, 0, 2.42, 'walnut', WAL, e=.012, skip='u')
    K.box(a - .16, b + .16, -.22, .060, 2.30, 2.46, 'walnut', WAL, e=.016, long=0); K.box(a - .20, b + .20, -.02, .10, 2.46, 2.50, 'walnut', WAL, e=.014, long=0)
    # the front, from inside: piers and the wall over the windows
    wall(K, 'F'); d0, d1 = -X0 - 1.12, -X0 + 1.12
    for u0, u1, z0, z1 in ((0, .22, .78, H), (B - .22, B, .78, H), (d0, d0 + .22, .0, H), (d1 - .22, d1, .0, H), (.22, d0, 3.05, H), (d1, B - .22, 3.05, H), (d0 + .22, d1 - .22, 2.95, H), (0, d0, 0, .78), (d1, B, 0, .78)): q((u0, 0, z0), (u1, 0, z0), (u1, 0, z1), (u0, 0, z1), 'stucco', C, n=(0, 1, 0))
    for u0, u1 in ((0, d0), (d1, B)): wains(K, u0, u1, .80); K.box(u0 + (.0 if u0 else 0), u1, -.34, .20, .80, .835, 'bartop', (.75, .62, .52), e=.010, long=0)
    # where the walls meet the ceiling, and one beam in the middle
    for w, l in (('L', L), ('R', L), ('B', B), ('F', B)): wall(K, w); [K.box(0, l, 0, v, H - z1, H - z0, 'plaster', (.30, .24, .16), e=.012, skip='bt') for v, z0, z1 in ((.15, 0, .035), (.115, .035, .075), (.07, .075, .12), (.035, .12, .22), (.055, .22, .245))]
    wall(K, '0'); K.box(X0, X1, 9.55, 9.83, H - .30, H, 'walnut', WAL, e=.02, skip='tlr', long=0); [K.box(X0, X1, 9.55 - .03 + q, 9.55 + .03 + q, H - .32, H - .26, 'walnut', tuple(c * .8 for c in WAL), e=.012, skip='lr', long=0) for q in (0, .28)]
    for x in (4.0, -1.35):   # two posts of cast iron carry it
        K.turn(x, 9.69, 0, [(.13, 0), (.13, .06), (.10, .085), (.105, .13), (.080, .17), (.066, .24), (.062, 1.00), (.072, 1.02), (.072, 1.05), (.060, 1.075), (.053, 2.95), (.064, 2.98), (.064, 3.02), (.055, 3.05), (.070, 3.12), (.105, 3.24), (.13, 3.30), (.13, H - .32)], 'metal', (.075, .080, .078), n=28); K.box(x - .15, x + .15, 9.54, 9.84, H - .33, H - .30, 'metal', (.075, .08, .078), e=.01)
        K.turn(x, 9.69, 1.085, [(.058, 0), (.20, 0), (.205, .010), (.20, .022), (.058, .022)], 'bartop', (.8, .66, .56), n=36)   # a shelf round it for a glass
def door(K):   # two leaves of wood and glass that swing both ways
    wall(K, '0'); C = (.028, .050, .042); W_ = .90
    for s, g in ((-1, 'doorL'), (1, 'doorR')):
        def leaf():
            P = lambda a, b, y0, y1, z0, z1, **k: K.box(s * a, s * b, y0, y1, z0, z1, 'paint', C, **k); y = .16; [P(*q, y - .022, y + .022, .012, 2.235, e=.007, long=2) for q in ((.004, .112), (W_ - .11, W_ - .003))]; [P(.112, W_ - .11, y - .022, y + .022, *q, e=.007, long=0) for q in ((.012, .27), (.86, .98), (2.10, 2.235))]; P(.112, W_ - .11, y - .011, y + .011, .27, .86, e=.003)
            for o in (-1, 1): P(.15, W_ - .15, y + o * .010, y + o * .020, .31, .82, e=.010); K.box(s * .02, s * .10, y + o * .022, y + o * .027, .98, 1.34, 'steel', BRASS, .30, e=.002); K.box(s * .03, s * (W_ - .03), y + o * .022, y + o * .027, .03, .235, 'steel', BRASS, .42, e=.002); K.tube([(s * .062, y + o * .024, 1.02), (s * .062, y + o * .072, 1.05), (s * .062, y + o * .076, 1.16), (s * .062, y + o * .072, 1.27), (s * .062, y + o * .024, 1.30)], .0105, 'steel', BRASS, .22, n=10)
            K.quad((s * .112, y, .98), (s * (W_ - .11), y, .98), (s * (W_ - .11), y, 2.10), (s * .112, y, 2.10), 'glass', (1, 1, 1), .45, n=(0, -1, 0), big=False); K.quad((s * .112, y + .004, .98), (s * (W_ - .11), y + .004, .98), (s * (W_ - .11), y + .004, 2.10), (s * .112, y + .004, 2.10), 'glass', (1, 1, 1), .45, n=(0, 1, 0), big=False)
            if s > 0: K.pic([(.24, y - .006, 1.55), (.66, y - .006, 1.55), (.66, y - .006, 1.83), (.24, y - .006, 1.83)], PIC['s_open'])
        group(K, g, leaf); NOTE[g] = [s * W_, .16, s]
def outside(K):
    """the house front of the bar, as high as one floor"""
    wall(K, 'O'); C = (.042, .078, .064); P = lambda *q, **k: K.box(*q, 'paint', C, **k); A, B = -X1 - .30, -X0 + .30; zt, zf = 3.08, 3.72; g = GOLD
    for u in (A, B - .34, -1.30, .96):   # piers
        P(u, u + .34, -.36, .05, 0, zf, skip='u', long=2); P(u - .025, u + .365, -.05, .085, 0, .26, e=.014, skip='bu'); P(u - .015, u + .355, -.05, .070, .26, .31, e=.014, skip='b'); P(u + .06, u + .28, .045, .066, .42, 1.62, e=.014, skip='b'); P(u + .06, u + .28, .045, .066, 1.76, zt - .16, e=.014, skip='b'); P(u - .03, u + .37, 0, .11, zt - .04, zt + .05, e=.016, skip='b'); [K.box(u + .055 + i * .048, u + .079 + i * .048, .05, .064, .50, 1.54, 'paint', g, e=.004, skip='b') for i in range(0)]
    K.box(A + .34, B - .34, -.36, .02, zt, zf, 'paint', C, skip='b', long=0); K.pic([(-3.3, .062, zt + .085), (3.3, .062, zt + .085), (3.3, .080, zf - .045), (-3.3, .080, zf - .045)][:4], PIC['fascia']); P(-3.36, 3.36, .0, .058, zt + .05, zf - .01, e=.014, skip='b', long=0)
    for v, z0, z1 in ((.10, zf - .01, zf + .05), (.17, zf + .05, zf + .11), (.27, zf + .11, zf + .19), (.31, zf + .19, zf + .235)): P(A - .04, B + .04, -.02, v, z0, z1, e=.014, skip='b', long=0)
    K.quad((A - .04, .31, zf + .235), (B + .04, .31, zf + .235), (B + .04, -.02, zf + .30), (A - .04, -.02, zf + .30), 'metal', (.28, .32, .31)); [K.box(u, u + .09, 0, .15, zf + .055, zf + .115, 'paint', C, e=.008, skip='b') for u in np.arange(A + .05, B - .1, .20)]
    for a, b in ((A + .34, -1.30), (1.30, B - .34)):   # tiles, a sill, windows in three with small panes above
        K.box(a, b, -.30, .0, 0, .70, 'tile', (.21, .026, .022), e=.004, skip='bu'); K.box(a, b, -.05, .035, 0, .12, 'plaster', STONE, e=.012, skip='b'); P(a, b, -.34, .065, .70, .78, e=.018, long=0); n = 3; s = (b - a) / n; tr = 2.46
        for i in range(n + 1): u = min(b - .035, max(a + .035, a + s * i)); P(u - .035, u + .035, -.17, -.05, .78, zt, e=.012, long=2)
        P(a, b, -.17, -.05, .78, .84, e=.012, long=0); P(a, b, -.17, -.045, tr - .035, tr + .035, e=.012, long=0); P(a, b, -.17, -.05, zt - .055, zt, e=.012, long=0)
        for i in range(n):
            glass(K, a + s * i, a + s * (i + 1), -.11, .82, tr, .4); m = 3
            for j in range(m): x = a + s * (i + j / m); P(x - .012, x + .012, -.13, -.085, tr, zt - .05, e=.004, long=2) if j else None; glass(K, x, x + s / m, -.11, tr, zt - .04, .7)
    # the doorway: reveals, a light over it, a worn step
    for s in (-1, 1): P(s * .90, s * .98, -.40, -.02, 0, zt, e=.012, long=2)
    P(-.98, .98, -.40, -.03, 2.255, 2.335, e=.014, long=0); glass(K, -.90, .90, -.16, 2.33, zt - .03, .6); P(-.98, .98, -.36, -.05, zt - .05, zt, e=.01, long=0); K.box(-.96, .96, -.42, .06, -.10, .020, 'plaster', tuple(c * .8 for c in STONE), e=.016, skip='u'); K.box(-.90, .90, -.20, -.12, .018, .024, 'steel', BRASS, .45, e=.002, skip='u')
    # gold leaf on the panes
    for x, t in ((-3.7, 'BEER'), (2.95, 'POOL')): pass
    for i, u in enumerate((-5.2, -2.6, 0., 2.6, 4.6)): K.push(u, 0, zf + .31); gooseneck(K, 0, 0, col=(.02, .03, .028), W=0, reach=.66, tint=WARM); K.pop(); lamp(K, u, .60, zf + .30, WARM, 17, .04)
    # a sign that hangs out over the pavement, a glass of beer in neon on either side of it
    K.push(B - .17, .0, 2.50); [K.tube([(0, .02, z), (0, .98, z)], .013, 'metal', IRON, n=9) for z in (.98, -.06)]; K.box(-.045, .045, .12, .92, -.02, .94, 'paint', (.016, .022, .024), e=.012); [K.box(-.055, .055, .10, .94, z, z + .03, 'paint', C, e=.008) for z in (-.04, .93)]; [K.box(-.055, .055, y, y + .03, -.04, .96, 'paint', C, e=.008) for y in (.09, .92)]
    glass_ = [[(.16, .62), (.175, .45), (.19, .28), (.205, .13), (.225, .075), (.28, .055), (.38, .05), (.48, .055), (.535, .075), (.555, .13), (.57, .28), (.585, .45), (.60, .62)], [(.595, .53), (.68, .53), (.745, .49), (.76, .40), (.74, .30), (.68, .245), (.575, .235)], [(.30, .16), (.29, .32), (.28, .48)], [(.385, .15), (.385, .32), (.385, .49)], [(.47, .16), (.48, .32), (.49, .48)]]; foam = [[(.13, .635), (.10, .70), (.135, .765), (.205, .765), (.245, .82), (.33, .835), (.385, .79), (.44, .84), (.53, .825), (.565, .765), (.635, .765), (.665, .70), (.635, .635), (.50, .615), (.36, .63), (.22, .615), (.15, .63)]]
    for s in (-1, 1):
        K.push(s * .062, .52, 0, yaw=-s * pi / 2); neon_(K, -.40, .0, .02, [catmull(l, 7) for l in glass_], 1.0, (1, .42, .06), 1., .0085, group='nred'); neon_(K, -.40, .0, .02, [catmull(l, 6) for l in foam], 1.0, (1, .80, .55), 1., .0085, group='nred'); lamp(K, 0, .14, .45, (1, .42, .10), 5, .2, 'red'); K.pop()
    K.pop()
def windows(K):   # neon in the panes, things on the sill
    wall(K, 'F'); S = [[(0, .5), *arc(.35, .5, .35, 180, -180, 26, .5)], ] ; O, w = word('BEER', .16); f = lambda L: L
    neon(K, .55, -.20, 1.70, f(O), .40, (1, .085, .05), 'red', W=4.); O, w = word('POOL', .16); f2 = lambda L: L; neon(K, 7.35, -.20, 1.72, f2(O), .38, (.08, .50, 1), 'blue', W=4.)
    neon(K, 7.20, -.20, 1.56, [[(0, 0), (1.5, 0)], [(0, 1.02), (1.5, 1.02)]], .80, (.08, .5, 1), 'blue', W=2.) if 0 else None
    R = K.R
    for u in (.55, 1.0, 1.62): bottle(K, u, -.06, .835)
    K.turn(9.9, -.05, .835, [(0, 0), (.075, 0), (.08, .01), (.03, .03), (.022, .07), (.05, .10), (.075, .17), (.082, .23), (.076, .23), (.05, .12), (0, .10)], 'steel', BRASS, .30, n=24); [K.tube([(9.9 + s * .075, -.05, 1.05), (9.9 + s * .125, -.05, 1.02), (9.9 + s * .115, -.05, .96), (9.9 + s * .055, -.05, .935)], .006, 'steel', BRASS, .3, n=7, round_=4) for s in (-1, 1)]   # somebody won it
    for u in (3.0, 8.9):   # a fern that gets no sun
        K.turn(u, -.04, .835, [(0, 0), (.065, 0), (.095, .14), (.102, .14), (.102, .16), (.085, .16), (.08, .12), (0, .12)], 'plaster', (.60, .26, .15), n=24)
        for j in range(34): an, l, dr = R.uniform(0, 6.28), R.uniform(.16, .34), R.uniform(.5, 1.4); c = tuple(np.array((.030, .085, .024)) * R.uniform(.6, 1.6)); ca, sa = math.cos(an), math.sin(an); K.grid(lambda x, y: (u + ca * l * y * .8 - sa * (x - .5) * .030 * math.sin(pi * min(1, .08 + y * .92)) ** .8, -.04 + (sa * l * y * .8 + ca * (x - .5) * .030 * math.sin(pi * min(1, .08 + y * .92)) ** .8) * .8, .96 + l * (y * 1.1 - dr * y * y) + abs(x - .5) * .008), 2, 6, 'cloth', c, both=True, thick=.0008)
# ---------------------------------------------------------------- the counter, and all that stands behind it
CNT = (-3.30, -2.62, 3.20, 11.0)
def counter(K):
    wall(K, '0'); x0, x1, y0, y1 = CNT; T = (1., .84, .72); z = 1.10; G = .10
    # its body: an L, the short side with a flap that stands open
    K.box(x0 + .06, x1 - .10, y0 + .10, y1 - .06, 0, z - .045, 'walnut', WAL, e=0, skip='tu'); K.box(-3.95, x0 + .07, y0 + .10, y0 + .62, 0, z - .045, 'walnut', WAL, e=0, skip='tu')
    K.at((x1 - .10, y1 - .06, 0), (0, -1, 0), (1, 0, 0)); l = y1 - y0 - .16; n = 11; s = l / n; K.box(0, l, 0, .05, 0, .16, 'walnut', tuple(c * .7 for c in WAL), e=.01, skip='bu', long=0); [panel(K, s * i + .05, s * (i + 1) - .05, .24, .90) for i in range(n)]; [K.box(s * i - .035, s * i + .035, 0, .040, .16, .97, 'walnut', WAL, e=.012, skip='b', long=2) for i in range(n + 1)]; K.box(-.03, l + .03, 0, .055, .955, 1.055, 'walnut', WAL, e=.016, skip='b', long=0)
    K.tube([(-.02, .15, .20), (l + .02, .15, .20)], .024, 'steel', BRASS, .22, n=14); [(K.tube([(u, .0, .22), (u, .10, .235), (u, .15, .225)], .011, 'steel', BRASS, .3, n=8), K.turn(u, .15, .20, [(.031, -.022), (.034, -.014), (.034, .014), (.031, .022)], 'steel', BRASS, .3, n=16, way='u'), K.turn(u, .004, .22, [(.032, 0), (.028, .008), (0, .010)], 'steel', BRASS, .3, n=16, way='v')) for u in np.linspace(.25, l - .25, 7)]
    K.at((-3.95, y0 + .10, 0), (1, 0, 0), (0, -1, 0)); K.at((x1 - .10, y0 + .10, 0), (-1, 0, 0), (0, -1, 0)); w = x1 - .10 + 3.95; [panel(K, w / 2 * i + .05, w / 2 * (i + 1) - .05, .24, .90) for i in (0, 1)]; K.box(0, w, 0, .05, 0, .16, 'walnut', tuple(c * .7 for c in WAL), e=.01, skip='bu', long=0); K.box(0, w, 0, .055, .955, 1.055, 'walnut', WAL, e=.016, skip='b', long=0)
    # the top: one piece round the corner, its edge like a rail one leans on
    wall(K, '0'); r = .26; O = [(-3.95, y0), *oval(x1 - r, y0 + r, r, 14, -pi / 2, 0), (x1, y1), (x0, y1), (x0, y0 + .72), (-3.95, y0 + .72)]; plate(K, O, [], z, 'bartop', T)
    path = [(-3.95, y0), (x1 - r, y0), *oval(x1 - r, y0 + r, r, 18, -pi / 2, 0)[1:-1], (x1, y0 + r), *[(x1, y) for y in np.linspace(y0 + r, y1, 14)[1:]]]; prof = [(-.012, z - .001), (.012, z + .012), (.036, z + .016), (.056, z + .006), (.066, z - .014), (.062, z - .036), (.044, z - .050), (-.02, z - .052)]; K.sweep(path, prof, 'bartop', T, side=1)
    hoop(K, O, z - .045, z, 'bartop', T); K.box(x0 - .012, x0 + .012, y0 + .72, y1, z - .05, z + .004, 'steel', STEEL, .35, e=.003); K.box(x0 + .02, x0 + .12, y0 + .9, y1 - .1, z + .001, z + .005, 'cloth', (.05, .05, .055), e=.002)   # a mat to pour on
    # behind it: steel, a sink, ice, crates
    K.box(x0 - .30, x0 + .06, y0 + .8, y1 - .1, .80, .86, 'steel', STEEL, .34, e=.01); K.box(x0 - .28, x0 + .06, y0 + .8, y1 - .1, .10, .80, 'steel', (.5, .5, .5), .42, e=.01, skip='u'); K.box(x0 - .24, x0 - .02, 6.2, 6.9, .855, .862, 'plain', (.03, .03, .03), .3, e=.002)
    K.tube([(x0 - .02, 6.55, .86), (x0 - .02, 6.55, 1.02), (x0 - .06, 6.55, 1.08), (x0 - .13, 6.55, 1.06), (x0 - .14, 6.55, 1.01)], .011, 'steel', STEEL, .15, n=10, round_=4)
    # taps: a bridge of brass, six handles, no two alike
    ty = 7.1; K.push(x0 + .16, ty, z); [K.turn(0, q, 0, [(.055, 0), (.055, .010), (.036, .022), (.030, .05), (.030, .30), (.040, .33)], 'steel', BRASS, .18, n=24) for q in (-.36, .36)]; K.tube([(0, -.56, .36), (0, .56, .36)], .042, 'steel', BRASS, .16, n=20); [K.turn(0, q, .36, [(.042, -.0), (.050, .006), (.046, .020), (0, .034)] if q > 0 else [(0, -.034), (.046, -.020), (.050, -.006), (.042, 0)], 'steel', BRASS, .16, n=20, way='v') for q in (-.56, .56)]
    for i, c in enumerate(((.02, .10, .07), (.30, .04, .03), (.55, .40, .12), (.03, .04, .09), (.60, .57, .48), (.05, .05, .05))): y = -.45 + i * .18; K.tube([(-.035, y, .36), (-.085, y, .355), (-.095, y, .30)], .012, 'steel', BRASS, .2, n=10, round_=3); K.turn(-.055, y, .372, [(.010, 0), (.010, .035), (.018, .042), (.025, .09), (.027, .17), (.020, .205), (0, .212)], 'plain', c, .22, n=16); K.pic([(-.031, y + .017, .47), (-.031, y - .017, .47), (-.031, y - .017, .53), (-.031, y + .017, .53)][::-1], PIC[f'co{i % 3}'])
    K.box(-.15, .02, -.52, .52, 0, .014, 'steel', STEEL, .3, e=.004); [K.box(-.145, .015, y, y + .012, .014, .020, 'steel', STEEL, .3, e=.002) for y in np.arange(-.5, .5, .035)]; K.pop()
    # on it
    R = K.R; cz = z + .001; C = lambda x, y, i=0: K.turn(x, y, cz, [(0, 0), (.048, 0), (.048, .002), (0, .0022)], 'pic', (1, 1, 1), 0., n=24) if 0 else lane.lathe_disc(K, x, y, cz + .0022, .048, PIC[f'co{i}'])
    for x, y, i in ((-2.80, 4.55, 0), (-2.78, 5.50, 1), (-2.82, 8.32, 0), (-2.76, 9.25, 2), (-2.83, 9.62, 0)): C(x, y, i)
    pint(K, -2.80, 4.55, cz + .002, .62); pint(K, -2.76, 9.25, cz + .002, .9); tumbler(K, -2.83, 9.62, cz + .002, .5); pint(K, -2.92, 8.75, cz, 0)
    for y in (3.95, 7.95): K.box(-2.98, -2.86, y, y + .10, cz, cz + .10, 'steel', (.5, .5, .5), .30, e=.006); K.box(-2.97, -2.87, y + .01, y + .09, cz + .02, cz + .135, 'plain', (.72, .70, .64), .9, e=.004)
    K.turn(-2.80, 6.05, cz, [(0, 0), (.07, 0), (.115, .045), (.122, .062), (.114, .062), (.075, .012), (0, .012)], 'walnut', (.7, .5, .4), n=30)   # peanuts
    for i in range(90): a, r_ = R.uniform(0, 6.28), .092 * math.sqrt(R.random()); K.push(-2.80 + r_ * math.cos(a), 6.05 + r_ * math.sin(a), cz + .035 + .028 * (1 - (r_ / .1) ** 2) + R.uniform(-.004, .006), yaw=R.uniform(0, 3), pitch=R.uniform(-.5, .5)); K.turn(0, 0, 0, [(0, -.015), (.006, -.011), (.0075, -.004), (.006, 0), (.0075, .005), (.006, .011), (0, .015)], 'plain', tuple(np.array((.50, .32, .15)) * R.uniform(.75, 1.15)), .8, n=7, way='u', fine=False); K.pop()
    K.turn(-3.05, 10.55, cz, [(0, 0), (.055, 0), (.060, .01), (.062, .17), (.058, .17), (.055, .012), (0, .012)], 'flask', (.93, .95, .95), .08, n=20); [K.push(-3.05 + R.normal(0, .015), 10.55 + R.normal(0, .015), cz + .02 + i * .018, yaw=R.uniform(0, 3), roll=R.uniform(-.9, .9)) and (K.pic([(-.035, -.0, 0), (.035, 0, 0), (.035, 0, .034), (-.035, 0, .034)], PIC['cash']), K.pop()) for i in range(6)]   # tips
    # the bell: whoever rings it buys the round
    K.push(-2.98, 3.55, z); K.box(-.07, .07, -.07, .07, 0, .018, 'walnut', WAL, e=.006); K.tube([(0, .055, .01), (0, .055, .30), (0, .03, .345), (0, -.03, .33)], .010, 'steel', BRASS, .2, n=10, round_=5); K.pop()
    group(K, 'bell', lambda: (K.turn(-2.98, 3.52, z + .205, [(.078, 0), (.080, .006), (.066, .024), (.052, .070), (.044, .100), (.022, .116), (0, .118)], 'steel', BRASS, .14, n=36), K.turn(-2.98, 3.52, z + .205, [(0, .100), (.040, .095), (.048, .068), (.062, .022), (.076, .002)], 'steel', (.5, .36, .16), .4, n=36), K.tube([(-2.98, 3.52, z + .29), (-2.98, 3.52, z + .19)], .004, 'steel', BRASS, .3, n=6), K.turn(-2.98, 3.52, z + .178, [(0, 0), (.010, .004), (.012, .012), (0, .022)], 'steel', BRASS, .3, n=12), K.tube([(-2.98, 3.52, z + .178), (-2.975, 3.515, z + .10), (-2.985, 3.522, z + .055)], .0055, 'cloth', (.60, .10, .06), n=7))); NOTE['bell'] = [-2.98, 3.52, z + .33]
    for i, y in enumerate(np.linspace(4.15, 10.35, 7)): seat(K, -2.13, float(y), i)
def backbar(K):
    """against the left wall: cupboards with cold bottles in them, a mirror, shelves lit from below, columns, a cornice"""
    wall(K, 'L'); a, b = Y1 - 11.05, Y1 - 3.30; w = b - a; z = .94; T = (1., .84, .72); R = K.R; W2 = tuple(c * .92 for c in WAL)
    K.box(a, b, 0, .46, z - .035, z, 'bartop', T, e=.012, skip='b', long=0); K.box(a, b, 0, .40, 0, .09, 'walnut', tuple(c * .6 for c in WAL), e=0, skip='bu', long=0); n = 9; s = w / n
    for i in range(n):
        u0, u1 = a + s * i, a + s * (i + 1); K.box(u0 - .02, u0 + .02, 0, .44, .09, z - .035, 'walnut', W2, e=.008, skip='b', long=2)
        if i in (2, 3, 6):   # cold, behind glass
            K.quad((u0 + .02, .02, .10), (u1 - .02, .02, .10), (u1 - .02, .02, z - .05), (u0 + .02, .02, z - .05), 'plain', (.55, .60, .62), .5, n=(0, 1, 0)); [K.box(u0 + .02, u1 - .02, .02, .38, q, q + .010, 'steel', STEEL, .3, e=.002) for q in (.11, .38, .65)]; K.box(u0 + .05, u1 - .05, .36, .385, z - .075, z - .060, 'glow', (.62, .86, 1.), .30, e=0); [lamp(K, u0 + s * t, .33, z - .10, (.62, .86, 1.), 1.1, .03) for t in (.3, .7)]
            for q in (.12, .39, .66):
                for vv in (.30, .20): [(K.turn(u + .0, vv, q, [(0, 0), (.029, 0), (.030, .004), (.030, .115), (.013, .165), (.0125, .205), (0, .205)], 'flask', [(.30, .085, .014), (.018, .070, .026)][int((u * 7) % 2 > 1)], .34, n=11), K.turn(u, vv, q + .045, [(.0304, 0), (.0304, .05)], 'plain', [(.65, .58, .42), (.42, .06, .04), (.06, .20, .15)][(i + int(q * 4)) % 3], .5, n=11)) for u in np.arange(u0 + .07, u1 - .05, .070)]
            for q in ((u0 + .02, u0 + .055), (u1 - .055, u1 - .02)): K.box(*q, .40, .43, .10, z - .045, 'walnut', W2, e=.006, long=2)
            for q in ((.10, .135), (z - .080, z - .045)): K.box(u0 + .05, u1 - .05, .40, .43, *q, 'walnut', W2, e=.006, long=0)
            K.quad((u0 + .05, .415, .13), (u1 - .05, .415, .13), (u1 - .05, .415, z - .075), (u0 + .05, .415, z - .075), 'glass', (1, 1, 1), .3, n=(0, 1, 0), big=False); K.tube([(u1 - .085, .43, .52), (u1 - .085, .46, .54), (u1 - .085, .46, .66), (u1 - .085, .43, .68)], .006, 'steel', BRASS, .25, n=8, round_=3)
        else: K.box(u0 + .02, u1 - .02, 0, .40, .09, z - .035, 'walnut', W2, e=0, skip='b'); panel(K, u0 + .035, u1 - .035, .12, z - .055, .40, col=W2); K.turn(u1 - .10, .425, .56, [(.008, 0), (.008, .012), (.017, .018), (.014, .030), (0, .034)], 'steel', BRASS, .22, n=14, way='v')
    K.box(b, b + .02, 0, .44, 0, z - .035, 'walnut', W2, e=.006); K.box(a - .02, a, 0, .44, 0, z - .035, 'walnut', W2, e=.006)
    # three bays between four columns
    ty = 3.02; col = [a + .10, a + .10 + (w - .2) * .30, a + .10 + (w - .2) * .70, b - .10]
    for u in col: K.box(u - .085, u + .085, 0, .20, z, z + .20, 'walnut', WAL, e=.012, skip='bu', long=2); K.turn(u, .115, z + .20, [(.070, 0), (.070, .025), (.052, .045), (.056, .07), (.046, .10), (.050, .50), (.046, 1.42), (.050, 1.45), (.046, 1.48), (.062, 1.55), (.075, 1.60)], 'walnut', WAL, n=30); K.box(u - .095, u + .095, 0, .215, z + 1.80, ty, 'walnut', WAL, e=.014, skip='b', long=2)
    for v, z0, z1 in ((.24, ty - .16, ty - .06), (.29, ty - .06, ty), (.36, ty, ty + .06), (.42, ty + .06, ty + .10)): K.box(a - .02, b + .02, 0, v, z0, z1, 'walnut', WAL, e=.016, skip='b', long=0)
    [K.box(u, u + .055, .20, .275, ty - .135, ty - .075, 'walnut', WAL, e=.006, skip='b') for u in np.arange(a + .02, b - .05, .115)]; K.box(a, b, 0, .22, ty - .20, ty - .155, 'glow', (1, .60, .28), .22, e=0, skip='bfrlt'); [lamp(K, u, .19, ty - .23, (1, .62, .32), 3.2, .05) for u in np.linspace(a + .5, b - .5, 6)]
    for i in range(3):
        u0, u1 = col[i] + .09, col[i + 1] - .09; K.box(u0, u1, .001, .008, z + .02, ty - .20, 'steel', (.80, .79, .74), .045, e=0, skip='b'); K.box(u0 - .02, u1 + .02, 0, .03, z, z + .035, 'walnut', WAL, e=.006, skip='b', long=0)
        for q in (1.36, 1.76, 2.16):
            K.box(u0, u1, .008, .20, q - .022, q, 'plain', (.52, .58, .56), .10, e=.004); K.box(u0 + .01, u1 - .01, .012, .030, q - .034, q - .023, 'glow', (1, .60, .27), .50, e=0); m = max(2, round((u1 - u0) / .7)); [lamp(K, u0 + (u1 - u0) * (j + .5) / m, .075, q - .05, (1, .60, .28), 1.25, .05) for j in range(m)]; [K.tube([(x, .01, q - .03), (x, .17, q - .026)], .006, 'steel', BRASS, .3, n=7) for x in (u0 + .12, u1 - .12)]
        for q in (z, 1.36, 1.76, 2.16):
            u = u0 + .05
            while u < u1 - .05:
                if R.random() < (.16 if q > z else .62): u += R.uniform(.05, .24); continue
                bottle(K, u, (.105 if q > z else .14) + R.normal(0, .012), q + .0005); u += R.uniform(.084, .112)
    m = (col[1] + col[2]) / 2   # in the middle: a till, a clock, photographs stuck to the mirror
    K.push(m + .75, .24, z); K.box(-.20, .20, -.17, .14, 0, .13, 'steel', (.36, .27, .15), .34, e=.012); K.box(-.18, .18, -.17, .02, .13, .34, 'steel', (.36, .27, .15), .34, e=.03); K.grid(lambda x, y: (-.17 + .34 * x, .13 - .12 * y, .13 + .10 * y), 2, 2, 'plain', (.03, .03, .03), .4, flip=True); [K.turn(-.13 + .052 * i, .115 - .036 * j, .150 + .030 * j, [(.004, 0), (.004, .012), (.013, .015), (.012, .020), (0, .021)], 'plain', (.72, .68, .56) if (i + j) % 5 else (.5, .05, .04), .3, n=10) for i in range(6) for j in range(3)]; K.box(-.12, .12, -.10, -.06, .34, .43, 'steel', (.36, .27, .15), .34, e=.01); K.pic([(-.10, -.058, .355), (.10, -.058, .355), (.10, -.058, .415), (-.10, -.058, .415)], PIC['cash'], .3); K.pop()
    K.push(m, .30, ty - .02); K.turn(0, 0, .30, [(0, -.04), (.17, -.04), (.19, -.02), (.19, .025), (.175, .045), (.160, .040), (.158, .020)], 'steel', BRASS, .22, n=44, way='v'); K.turn(0, 0, .30, [(.158, .021), (0, .021)], 'plain', (.82, .76, .62), .5, n=44, way='v'); K.box(-.14, .14, -.10, .05, .10, .14, 'walnut', WAL, e=.012)
    for i in range(12): q = i * pi / 6; K.push(math.sin(q) * .135, .022, .30 + math.cos(q) * .135, roll=0); K.box(-.004, .004, 0, .003, -.012 if i % 3 else -.018, .012 if i % 3 else .018, 'plain', (.03, .03, .03), .5, e=.001); K.pop()
    O_ = (V(0, 0, .30) @ K.B + K.O).tolist(); NOTE['clock'] = O_
    for g, l, w, y, c in (('hourh', .088, .0085, .0245, (.02, .018, .016)), ('minh', .132, .006, .0275, (.02, .018, .016)), ('sech', .138, .0018, .0305, (.42, .03, .02))): group(K, g, lambda: (K.box(-w, w, y, y + .002, .30 - l * .20, .30 + l, 'plain', c, .3, e=.0006), K.turn(0, y, .30, [(.012, 0), (.012, .0025), (0, .003)], 'plain', c, .3, n=16, way='v')))
    K.pop()
    for x, zz, w_, i, t in ((m - .62, 2.46, .17, 0, .05), (m - .40, 2.42, .17, 1, -.06), (m + .10, 2.45, .17, 3, .03), (m + .36, 2.44, .17, 4, -.04), (m - 1.55, 2.44, .16, 6, .07), (m - 1.18, 2.47, .17, 7, -.04)): paper(K, x, .013, zz, w_, w_ * 1.27, f'ph{i}', t, .008)
    frame(K, a + 1.05, .012, 2.30, .34, .44, 'ph2'); K.pic([(b - 1.35, .30, z + .001), (b - 1.35 + .36, .30, z + .001), (b - 1.35 + .36, .28, z + .26), (b - 1.35, .28, z + .26)], PIC['s_tab'])
    wall(K, '0')   # glasses over the counter, upside down in a rack of brass, and the lamps
    for x in (-3.02, -2.90): K.tube([(x, 4.2, 2.20), (x, 9.9, 2.20)], .010, 'steel', BRASS, .22, n=8)
    [K.tube([(-2.96, y, 2.20), (-2.96, y, H)], .008, 'steel', BRASS, .25, n=8) for y in np.linspace(4.3, 9.8, 5)]; [K.tube([(-3.05, y, 2.20), (-2.87, y, 2.20)], .006, 'steel', BRASS, .25, n=6) for y in np.linspace(4.3, 9.8, 5)]
    for y in np.arange(4.45, 9.7, .092): (R.random() < .82) and wine(K, -2.96 + R.normal(0, .004), float(y), 2.205, False)
    for y in np.linspace(3.9, 10.3, 5): shade(K, -2.55, float(y), 2.06, H, (.30, .19, .06), 27, .125)
def shade(K, u, v, z, top, col, W, r=.17, inner=(.86, .80, .66)):
    """a hanging lamp: a shade of spun metal, white inside, a bulb one sees"""
    K.tube([(u, v, z + r * 1.2), (u, v, top)], .0045, 'plain', DARK, .6, n=6); K.turn(u, v, top - .035, [(.045, 0), (.045, .012), (.02, .030), (0, .035)], 'steel', BRASS, .3, n=18); K.turn(u, v, z, [(r, 0), (r * 1.005, .004), (r * .97, .012), (r * .86, .055 * r / .125), (r * .55, .095 * r / .125), (r * .30, .118 * r / .125), (.030, .126 * r / .125), (.026, .16 * r / .125), (.018, .175 * r / .125), (0, .176 * r / .125)], 'steel' if col[0] > col[2] * 3 else 'plain', col if col[0] <= col[2] * 3 else BRASS, .24, n=36); K.turn(u, v, z + .001, [(0, .118 * r / .125), (r * .28, .112 * r / .125), (r * .53, .090 * r / .125), (r * .84, .050 * r / .125), (r * .985, .004)], 'plain', inner, .42, n=36); K.turn(u, v, z + .004 + r * .52, [(0, 0), (.016, .003), (.027, .016), (.030, .032), (.024, .052), (.014, .072), (.013, .095)], 'glow', BULB, 1.0, n=18); lamp(K, u, v, z + .015 + r * .52, (1, .70, .42), W * 1.9, .03)
# ---------------------------------------------------------------- where one sits
def booths(K):
    wall(K, 'R'); t = 1.98; u0 = 2.10 - Y0; n = 3; W2 = tuple(c * .9 for c in WAL); C = OX; NOTE['booth'] = []
    for i in range(n + 1):   # a wall between two benches
        u = u0 + t * i; K.box(u - .045, u + .045, .0, 1.36, 0, 1.30, 'walnut', W2, e=.008, skip='bu', long=2); K.box(u - .070, u + .070, 0, 1.40, 1.30, 1.345, 'walnut', WAL, e=.016, skip='b', long=1); K.box(u - .060, u + .060, 1.33, 1.42, 0, 1.36, 'walnut', WAL, e=.014, skip='u', long=2); K.turn(u, 1.375, 1.36, [(.050, 0), (.050, .012), (.026, .022), (.034, .045), (.040, .066), (.030, .090), (0, .098)], 'steel', BRASS, .2, n=20)
        K.tube([(u, 1.42, 1.18), (u, 1.47, 1.18), (u, 1.49, 1.22)], .007, 'steel', BRASS, .25, n=7, round_=3)   # a hook for a coat
        for s in (-1, 1):
            if (i == 0 and s < 0) or (i == n and s > 0): panel(K, 0, 0, 0, 0) if 0 else None; continue
            K.push(u + s * .045, 0, 0); b = lambda x: s * x; K.box(b(0), b(.44), .04, 1.30, 0, .30, 'walnut', W2, e=.006, skip='bu', long=1)
            K.push(b(.055), .045, .30, k=1.); 
            if s < 0: K.stack.append((K.O, K.B)); K.B = np.diag([-1., 1., 1.]) @ K.B
            cushion(K, .42, 1.25, 9, .125, C, .62, seed=i * 2 + (s > 0)); K.stack.append((K.O, K.B)); K.O = K.O + V(.01, 0, .13) @ K.B; q = K.B.copy(); K.B = np.array([q[2], q[1], -q[0]])   # the back: the same, stood up
            K.B = np.array([q[2], q[1], q[0]]); cushion(K, .72, 1.25, 9, .085, C, .62, seed=20 + i * 2 + (s > 0)); K.O, K.B = K.stack.pop()
            if s < 0: K.O, K.B = K.stack.pop()
            K.pop(); K.pop()
    R = K.R
    for i in range(n):
        u = u0 + t * (i + .5); O = rrect(u - .31, .03, u + .31, 1.27, .05); K.stack.append((K.O, K.B)); plate(K, O, [], .76, 'bartop', (.92, .78, .68), swap=False); hoop(K, O, .722, .76, 'steel', BRASS, .34); K.pop(); K.turn(u, 1.0, 0, [(.20, 0), (.21, .012), (.19, .028), (.06, .05), (.036, .09), (.034, .68), (.09, .722)], 'metal', (.05, .05, .052), n=26); K.box(u - .02, u + .02, .02, .06, .55, .72, 'walnut', WAL, e=.004)
        tiffany(K, u, .66, 1.62, i); frame(K, u, .0, 1.62 + .22, .40, .585, ['bill1', 'bill3', 'bill4'][i]) ; NOTE['booth'].append((V(u, .66, .76) @ K.B + K.O).tolist())
        z = .7605; K.box(u - .06, u + .06, .10, .17, z, z + .075, 'steel', (.5, .5, .5), .3, e=.005); K.box(u - .055, u + .055, .108, .162, z + .01, z + .10, 'plain', (.72, .70, .64), .9, e=.004); [K.turn(u + q, .20, z, [(0, 0), (.021, 0), (.022, .05), (.014, .062), (.015, .080), (0, .084)], 'flask' if q < 0 else 'plain', (.93, .95, .95) if q < 0 else (.42, .05, .03), .1 if q < 0 else .3, n=14) for q in (-.095, .095)]
        if i == 0: lane.lathe_disc(K, u - .12, .72, z + .002, .048, PIC['co0']); pint(K, u - .12, .72, z + .002, .35); pint(K, u + .14, .85, z, 0.); [K.push(u + .05 + .012 * j, .42 + .035 * j, z + .0008 * (j + 1), yaw=.5 - .22 * j) and (K.pic([(-.031, -.044, 0), (.031, -.044, 0), (.031, .044, 0), (-.031, .044, 0)], PIC['card']), K.pop()) for j in range(5)]
        if i == 1: K.push(u - .02, .55, z + .001, yaw=.18); K.pic([(-.15, -.20, 0), (.15, -.20, 0), (.15, .20, 0), (-.15, .20, 0)], PIC['paper']); K.pop(); K.turn(u + .18, .78, z, [(0, 0), (.028, 0), (.036, .012), (.041, .075), (.038, .075), (.033, .014), (0, .012)], 'plain', (.72, .70, .66), .16, n=22); K.turn(u + .18, .78, z + .058, [(.0365, 0), (0, 0)], 'plain', (.03, .014, .006), .1, n=22)
        if i == 2: tumbler(K, u + .10, .98, z, 0.); bottle(K, u - .16, .36, z, 0)
def tiffany(K, u, v, z, i):
    """a lampshade of leaded glass: its light goes through it in colours"""
    r = .215; c0, c1, c2 = [((.62, .20, .035), (.55, .36, .10), (.045, .20, .080)), ((.05, .22, .10), (.55, .38, .12), (.50, .10, .03)), ((.55, .30, .06), (.10, .24, .22), (.52, .07, .03))][i]; n = 16; K.tube([(u, v, z + .20), (u, v, H)], .0055, 'plain', DARK, .6, n=6); K.turn(u, v, H - .04, [(.05, 0), (.05, .012), (.02, .034), (0, .04)], 'steel', BRASS, .3, n=18)
    P = lambda t, h: (lambda q: (u + q * math.cos(t), v + q * math.sin(t), z + h))(r * (1.0 if h < .035 else math.sqrt(max(.02, 1 - ((h - .035) / .150) ** 2)) * .98 + .02)); rows = (0, .040, .080, .118, .150, .170)
    for a in range(n):
        for j in range(5): t0, t1 = a * 2 * pi / n, (a + 1) * 2 * pi / n; c = (c0, c1, c2, c1, c0)[j] if (a + j) % 2 else (c2 if j == 1 else c1); c = tuple(np.array(c) * K.R.uniform(.7, 1.25)); K.quad(P(t0, rows[j]), P(t1, rows[j]), P(t1, rows[j + 1]), P(t0, rows[j + 1]), 'glow', c, .082, big=False)
        K.tube([P(a * 2 * pi / n, h) for h in rows], .0022, 'plain', (.05, .045, .04), .5, n=5)
    [K.tube([P(t, h) for t in np.linspace(0, 2 * pi, 33)], .0024 if h else .0045, 'plain', (.05, .045, .04), .5, n=5, ends=False) for h in rows[:5]]; K.turn(u, v, z + .168, [(.050, 0), (.045, .012), (.018, .022), (.016, .05), (0, .055)], 'steel', BRASS, .26, n=18); lamp(K, u, v, z + .055, (1, .62, .32), 15, .03); K.turn(u, v, z + .045, [(0, 0), (.024, .010), (.030, .030), (.016, .060)], 'glow', BULB, .9, n=14)
def tables(K):
    wall(K, '0'); R = K.R; T = ((1.75, 4.55, 2.4), (1.95, 7.55, .7), (4.75, 1.35, 1.9)); NOTE['tables'] = [[x, y, .38] for x, y, _ in T]; NOTE['chairs'] = []
    for i, (x, y, a0) in enumerate(T):
        rtable(K, x, y)
        for j in range(3 if i < 2 else 2): a = a0 + j * 2.094 + R.normal(0, .15); d = .62 + R.uniform(-.06, .14); cx, cy = x + d * math.cos(a), y + d * math.sin(a); chair(K, cx, cy, a + pi / 2 + R.normal(0, .14) ); NOTE['chairs'].append([cx, cy])
    z = .7405; lane.lathe_disc(K, 1.62, 4.42, z + .002, .048, PIC['co1']); pint(K, 1.62, 4.42, z + .002, .85); K.turn(1.90, 4.62, z, [(0, 0), (.05, 0), (.062, .014), (.056, .016), (.046, .005), (0, .005)], 'flask', (.30, .12, .03), .3, n=20); K.turn(1.98, 7.50, z, [(0, 0), (.036, 0), (.040, .012), (.036, .05), (.040, .062), (.036, .062), (.032, .010), (0, .010)], 'flask', (.55, .06, .03), .3, n=18); K.turn(1.98, 7.50, z + .012, [(0, 0), (.022, 0), (.022, .026), (0, .027)], 'glow', (1, .55, .2), .16, n=12); lamp(K, 1.98, 7.50, z + .10, (1, .5, .18), 1.6, .03)
HIGH = (.55, 10.95); MORE_T = ((.05, 6.15, 1.0, 2), (.25, 8.70, 3.3, 3), (-3.0, 1.62, 5.6, 2))
def tables2(K):
    """the middle of the room, where most of the evening happens: more tables, a candle on each, a lamp with a green shade low over them; one table to stand at"""
    wall(K, '0'); R = np.random.default_rng(77); z = .7405; n0 = len(NOTE['chairs'])
    for x, y, a0, n in MORE_T:
        rtable(K, x, y); NOTE['tables'].append([x, y, .38])
        for j in range(n): a = a0 + j * (2.094 if n > 2 else 2.7) + R.normal(0, .12); d = .64 + R.uniform(-.05, .12); cx, cy = x + d * math.cos(a), y + d * math.sin(a); chair(K, cx, cy, a + pi / 2 + R.normal(0, .16)); NOTE['chairs'].append([cx, cy])
    x, y = HIGH; K.turn(x, y, 0, [(.24, 0), (.25, .012), (.22, .030), (.07, .055), (.040, .10), (.036, 1.02), (.10, 1.065)], 'metal', (.06, .062, .062), n=30); K.turn(x, y, 1.065, [(0, 0), (.33, 0), (.345, .008), (.348, .020), (.340, .032), (0, .034)], 'bartop', (.80, .66, .56), n=48); K.turn(x, y, .28, [(.034, -.010), (.17, -.010), (.178, 0), (.17, .010), (.034, .010)], 'steel', BRASS, .3, n=36); NOTE['high'] = [x, y, .35]
    def candle(x, y, z, k): K.turn(x, y, z, [(0, 0), (.036, 0), (.040, .012), (.036, .05), (.040, .062), (.036, .062), (.032, .010), (0, .010)], 'flask', [(.55, .06, .03), (.50, .22, .04)][k], .3, n=18); K.turn(x, y, z + .012, [(0, 0), (.022, 0), (.022, .026), (0, .027)], 'glow', (1, .55, .2), .16, n=12); lamp(K, x, y, z + .10, (1, .5, .18), 1.3, .03)
    for (x, y), k in (((.02, 6.12), 0), ((.30, 8.66), 1), ((-3.02, 1.66), 0), ((1.72, 4.60), 1)): candle(x, y, z, k)
    candle(HIGH[0] + .04, HIGH[1] + .03, 1.0995, 0); h = 1.0995
    for x, y, zz, f in ((-.14, 6.02, z, .9), (.22, 6.30, z, .25), (.06, 8.52, z, .7), (.46, 8.84, z, 0.), (-2.86, 1.50, z, .5), (.36, 10.86, h, .8), (.74, 11.05, h, .15)): lane.lathe_disc(K, x, y, zz + .002, .048, PIC['co' + '012'[int(abs(x * 50)) % 3]]); pint(K, x, y, zz + .002, f)
    bottle(K, .12, 8.92, z, 0); bottle(K, -3.18, 1.74, z, 1); bottle(K, .60, 10.72, h, 2)
    K.push(.24, 6.0, z + .001, yaw=.7); K.pic([(-.13, -.17, 0), (.13, -.17, 0), (.13, .17, 0), (-.13, .17, 0)], PIC['paper']); K.pop(); [K.push(.38 + .030 * j, 8.55 + .012 * j, z + .0008 * (j + 1), yaw=.9 - .3 * j) and (K.pic([(-.031, -.044, 0), (.031, -.044, 0), (.031, .044, 0), (-.031, .044, 0)], PIC['card']), K.pop()) for j in range(4)]
    for x, y, zl, W in ((1.75, 4.55, 1.86, 21), (1.95, 7.55, 1.88, 19), (4.60, 1.45, 1.90, 17), (.05, 6.15, 1.90, 17), (.25, 8.70, 1.86, 21), (-3.0, 1.62, 1.92, 17), (.55, 10.95, 2.12, 15)): shade(K, x, y, zl, H, (.018, .070, .046), W, .19, (.80, .72, .54))
    lamp(K, -4.25, 13.1, 2.3, (1, .62, .32), 2.4, .05)
# ---------------------------------------------------------------- what there is to do
def pool(K):
    """the table: 2 x 1 m between the cushions, as in games/pool.js; its cloth lies at .80 m"""
    K.at((*POOL, 0), (1, 0, 0), (0, 1, 0)); Z = .80; F = (.055, .235, .150); T = (.86, .66, .52); PK = [(-1.030, -.530, .064), (0, -.556, .056), (1.030, -.530, .064), (-1.030, .530, .064), (0, .556, .056), (1.030, .530, .064)]; NOTE['pool'] = [*POOL, Z]
    # the bed, notched where the pockets are
    out = []
    def notch(c, r, a0, a1): out.extend(oval(c[0], c[1], r, 12, a0, a1))
    hx, hy = 1.062, .562; d = math.acos; import itertools
    B = [(-hx, -hy + .10), (-hx + .10, -hy)]; bed = []
    def cut(px, py, r):   # where a circle meets the bed's edge, walked round inside the bed
        A = [a for a in np.linspace(0, 2 * pi, 721) if abs(px + r * math.cos(a)) <= hx and abs(py + r * math.sin(a)) <= hy]; return A
    from shapely.geometry import Polygon, Point, box as sbox
    b = sbox(-hx, -hy, hx, hy)
    for x, y, r in PK: b = b.difference(Point(x, y).buffer(r, 20))
    co = list(b.exterior.coords)[:-1]; plate(K, co, [], Z, 'felt', F); hoop(K, co, Z - .03, Z, 'felt', tuple(c * .8 for c in F))
    # cushions: their noses are where the game has them (.036 over the cloth), their ends slanted into the pockets
    c, m = .095, .07; S = [((-1 + c, y), (-m, y), (-1 + c - .05, y + math.copysign(.056, y)), (-m + .016, y + math.copysign(.056, y))) for y in (-.5, .5)] + [((m, y), (1 - c, y), (m - .016, y + math.copysign(.056, y)), (1 - c + .05, y + math.copysign(.056, y))) for y in (-.5, .5)] + [((x, -.5 + c), (x, .5 - c), (x + math.copysign(.056, x), -.5 + c - .05), (x + math.copysign(.056, x), .5 - c + .05)) for x in (-1, 1)]
    for a, b_, a1, b1 in S:
        a, b_, a1, b1 = map(np.array, (a, b_, a1, b1)); q = lambda p, z: (p[0], p[1], Z + z); inn = (a + b_) / 2; o = (a1 + b1) / 2 - inn; o = o / np.linalg.norm(o); nz_ = .040; und = .026; aa, bb = a + o * .016, b_ + o * .016
        K.face([q(a, nz_), q(b_, nz_), q(b1, .044), q(a1, .044)], 'felt', F, n=(-o[0] * .06, -o[1] * .06, 1)); K.face([q(a, und), q(b_, und), q(b_, nz_), q(a, nz_)], 'felt', F, n=(-o[0], -o[1], .2)); K.face([q(aa, 0), q(bb, 0), q(b_, und), q(a, und)], 'felt', tuple(c * .8 for c in F), n=(-o[0], -o[1], -.6)); [K.face([q(p, und), q(p1, 0), q(p1, .044), q(p, nz_)], 'felt', F, n=(*(np.array([-(p1 - p)[1], (p1 - p)[0]]) * g), 0)) for p, p1, g in ((a, a1, 1), (b_, b1, -1))]; K.face([q(aa, 0), q(a, und), q(a1, 0)], 'felt', F); K.face([q(bb, 0), q(b_, und), q(b1, 0)], 'felt', F)
    # the rails of wood round it, with their holes
    ox, oy = 1.185, .685; O = rrect(-ox, -oy, ox, oy, .10, 8); inn = sbox(-1.056, -.556, 1.056, .556)
    for x, y, r in PK: inn = inn.union(Point(x + math.copysign(.004, x) * (x != 0), y + math.copysign(.006, y), ).buffer(r + .004, 20))
    I = list(inn.exterior.coords)[:-1]; plate(K, O, [I[::-1]], Z + .046, 'walnut', T, swap=True); hoop(K, I, Z - .12, Z + .046, 'walnut', tuple(c * .5 for c in T), inward=True); K.sweep([*O, O[0], O[1]], [(-.004, Z + .046), (.012, Z + .040), (.016, Z + .020), (.016, Z - .030), (.006, Z - .046), (-.02, Z - .046)], 'walnut', T, caps=False, closed=False)
    for x, y, r in PK:   # pockets: a rim of leather, a net of straps, darkness
        cx, cy = x + math.copysign(.004, x) * (x != 0), y + math.copysign(.006, y); A = [t for t in np.linspace(0, 2 * pi, 49) if not (abs(cx + (r + .004) * math.cos(t)) < 1.05 and abs(cy + (r + .004) * math.sin(t)) < .55)]; t0 = math.atan2(cy if x == 0 else cy * 1.9, cx); half_ = 1.95 if x else 1.45; K.tube([(cx + (r + .004) * math.cos(t), cy + (r + .004) * math.sin(t), Z + .046) for t in np.linspace(t0 - half_, t0 + half_, 22)], .0075, 'leather', (.055, .040, .032), n=10); K.turn(cx, cy, Z - .16, [(.0, 0), (r * .66, .0), (r * .86, .03), (r + .002, .10), (r + .003, .165)], 'leather', (.040, .030, .024), n=26) if 0 else None
        K.grid(lambda a, b: (cx + (r + .003) * (1 - .30 * (1 - b) ** 2) * math.cos(2 * pi * a), cy + (r + .003) * (1 - .30 * (1 - b) ** 2) * math.sin(2 * pi * a), Z - .17 + .195 * b), 26, 6, 'leather', (.045, .032, .026)); K.turn(cx, cy, Z - .17, [(r * .71, 0), (0, -.008)], 'leather', (.03, .022, .018), n=26)
    for i in range(1, 8):   # marks of mother of pearl
        if i != 4: [K.turn(-1 + i * .25, s * .628, Z + .0462, [(.0065, 0), (.006, .0004), (0, .0005)], 'plain', (.82, .80, .72), .12, n=14) for s in (-1, 1)]
    [K.turn(s * 1.128, -.5 + i * .25, Z + .0462, [(.0065, 0), (.006, .0004), (0, .0005)], 'plain', (.82, .80, .72), .12, n=14) for s in (-1, 1) for i in (1, 2, 3)]
    # its body and legs
    K.box(-1.12, 1.12, -.62, .62, Z - .30, Z - .045, 'walnut', T, e=.012, skip='t', long=0); K.box(-1.14, 1.14, -.64, .64, Z - .32, Z - .285, 'walnut', T, e=.014, long=0); [K.box(-1.02, 1.02, s * .62, s * .632, Z - .26, Z - .085, 'walnut', tuple(c * .8 for c in T), e=.010, long=0) for s in (-1, 1)]; [K.box(s * 1.12, s * 1.132, -.50, .50, Z - .26, Z - .085, 'walnut', tuple(c * .8 for c in T), e=.010, long=1) for s in (-1, 1)]
    for x in (-.93, .93):
        for y in (-.45, .45): K.turn(x, y, 0, [(.060, 0), (.066, .018), (.058, .045), (.046, .06), (.050, .10), (.078, .22), (.082, .28), (.066, .36), (.060, .385), (.084, .41), (.088, .48)], 'walnut', T, n=30); K.box(x - .10, x + .10, y - .10, y + .10, .475, Z - .31, 'walnut', T, e=.010, long=2)
    K.box(-.17, .17, -.655, -.632, Z - .24, Z - .10, 'steel', BRASS, .3, e=.004); [K.box(-.11 + .065 * i, -.075 + .065 * i, -.672, -.655, Z - .15, Z - .125, 'steel', STEEL, .25, e=.002) for i in range(4)]
    # three lamps on a bar over it
    K.tube([(-.95, 0, 1.92), (.95, 0, 1.92)], .014, 'steel', BRASS, .22, n=12); [K.tube([(x, 0, 1.92), (x * .8, 0, H)], .005, 'steel', BRASS, .3, n=6) for x in (-.8, .8)]; [K.turn(s * .95, 0, 1.92, [(.022, 0), (.024, .010), (0, .026)] if s > 0 else [(0, -.026), (.024, -.010), (.022, 0)], 'steel', BRASS, .22, n=14, way='u') for s in (-1, 1)]
    for x in (-.62, 0, .62):
        K.push(x, 0, 1.60); K.turn(0, 0, 0, [(.205, 0), (.207, .004), (.200, .012), (.165, .070), (.105, .125), (.050, .158), (.036, .175), (.030, .215), (.014, .30), (.014, .32)], 'plain', (.012, .075, .042), .10, n=44); K.turn(0, 0, .001, [(0, .158), (.05, .152), (.10, .118), (.160, .066), (.198, .008), (.204, .001)], 'plain', (.84, .82, .74), .38, n=44); K.tube([(.206 * math.cos(a), .206 * math.sin(a), .003) for a in np.linspace(0, 2 * pi, 45)], .0045, 'steel', BRASS, .25, n=7, ends=False); K.turn(0, 0, .024, [(0, 0), (.018, .004), (.030, .020), (.032, .038), (.022, .062), (.014, .085)], 'glow', (1, .72, .42), 1.1, n=18); K.pop(); lamp(K, x, 0, 1.625, (1, .78, .54), 30, .035)
    # cues on the wall, a triangle, chalk, the rules
    wall(K, 'B'); u = .85; K.box(u - .02, u + .92, 0, .030, .30 + 1.12, .44 + 1.12, 'walnut', WAL, e=.010, skip='b', long=0) if 0 else None; K.box(u - .06, u + .92, .02, .13, .13, .19, 'walnut', WAL, e=.012, long=0); K.box(u - .06, u + .92, .0, .075, 1.42, 1.50, 'walnut', WAL, e=.012, skip='b', long=0)
    for i in range(6):
        x = u + .06 + i * .145
        if i in (1, 4): continue
        K.tube([(x, .085, .17), (x, .082, .90), (x, .078, 1.63)], [.0145, .0110, .0064], 'bartop', [(1.6, 1.2, .9), (.8, .5, .4), (2.2, 1.8, 1.3), (1.1, .5, .4)][i % 4], n=12); K.tube([(x, .085, .17), (x, .0835, .56)], [.0150, .0134], 'plain', [(.02, .02, .022), (.20, .02, .02), (.02, .05, .10), (.05, .03, .02)][i % 4], .16, n=12); K.tube([(x, .078, 1.63), (x, .078, 1.645)], .0064, 'plain', (.75, .72, .64), .3, n=10)
    NOTE['cues'] = (V(u + .43, .1, .9) @ K.B + K.O).tolist(); P = [(0, .29), (-.165, 0), (.165, 0), (0, .29)]; K.push(u + 1.25, .045, 1.52); K.tube([(x, 0, z) for x, z in P], .011, 'walnut', (1.1, .7, .5), n=8, round_=5); K.pop(); K.tube([(u + 1.25, .0, 1.80), (u + 1.25, .06, 1.82)], .005, 'steel', BRASS, .3, n=6)
    frame(K, u + .43, .0, 1.78, .52, .644, 's_rules'); [K.box(u + 1.05 + q, u + 1.075 + q, .055, .080, 1.13, 1.152, 'plain', (.10, .24, .42), .9, e=.003) for q in (0, .20)]
    frame(K, 2.9, .0, 1.62, .46, .674, 'bill2')
def darts(K):
    wall(K, 'B'); u = X1 - DART[0]; z = 1.73; K.box(u - .52, u + .52, 0, .035, z - .60, z + .60, 'cloth', (.05, .045, .042), e=.01, skip='b'); [K.box(u + a, u + b, 0, .055, z + c, z + d, 'walnut', WAL, e=.012, skip='b') for a, b, c, d in ((-.57, .57, .56, .62), (-.57, .57, -.62, -.56), (-.57, -.51, -.56, .56), (.51, .57, -.56, .56))]
    K.turn(u, .035, z, [(.2255, 0), (.2255, .034), (.222, .038)], 'plain', (.02, .02, .02), .6, n=60, way='v'); K.push(u, .0735, z); x0, y0, x1, y1 = PIC['dart']; n = 60; cx, cy, r = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2; id_ = K.chart()
    for i in range(n): a, b = i * 2 * pi / n, (i + 1) * 2 * pi / n; q = [(0, 0), (.2255 * math.cos(a), .2255 * math.sin(a)), (.2255 * math.cos(b), .2255 * math.sin(b))]; K.face([(x, 0, y) for x, y in q], 'pic', (1, 1, 1), 0., n=(0, 1, 0), uv=np.array([(cx + x / .2255 * r, cy + y / .2255 * r) for x, y in q]), big=False, ch=(id_, np.array(q) + .23))
    for q in (.170, .162, .107, .099, .0159, .00635): K.tube([(q * math.cos(a), .0008, q * math.sin(a)) for a in np.linspace(0, 2 * pi, 61)], .0008, 'steel', (.6, .6, .6), .35, n=4, ends=False)
    for i in range(20): a = pi / 20 + i * pi / 10; K.tube([(.0159 * math.cos(a), .0008, .0159 * math.sin(a)), (.176 * math.cos(a), .0008, .176 * math.sin(a))], .0008, 'steel', (.6, .6, .6), .35, n=4)
    K.pop(); NOTE['dart'] = (V(u, .0735, z) @ K.B + K.O).tolist()
    K.tube([(u, .02, z + .72), (u, .30, z + .78), (u, .42, z + .74)], .010, 'steel', BRASS, .25, n=9, round_=5); K.push(u, .42, z + .66, pitch=.55); K.turn(0, 0, 0, [(.085, 0), (.080, .02), (.045, .07), (.022, .09), (0, .095)], 'plain', (.02, .05, .045), .2, n=26); K.turn(0, 0, .002, [(0, .07), (.04, .064), (.076, .02), (.083, .001)], 'plain', (.86, .84, .78), .4, n=26); K.turn(0, 0, .008, [(0, 0), (.020, .010), (.022, .03), (.012, .055)], 'glow', (1, .78, .50), 1., n=14); K.pop(); lamp(K, u, .47, z + .62, (1, .78, .52), 11, .03)
    u += 1.96; frame(K, u - .98, .0, z - .22, .42, .38, 'ck_score', (.30, .22, .16)); frame(K, u - .98, 0, z + .28, .42, .15, 's_darts'); K.box(u - 1.17, u - .79, .0, .05, z - .29, z - .27, 'walnut', WAL, e=.005, skip='b'); [K.box(u - 1.1 + i * .07, u - 1.06 + i * .07, .025, .037, z - .27, z - .260, 'plain', (.8, .8, .76), .9, e=.004) for i in range(3)]
    wall(K, '0'); K.box(DART[0] - .42, DART[0] + .42, Y1 - 2.40, Y1 - 2.37, 0, .012, 'steel', BRASS, .4, e=.003, skip='u')
def jukebox(K):
    """an arch of walnut and nickel with tubes of colour in it. What glows takes its colour from the song (group ljuke)"""
    wall(K, 'R'); u = 9.35 - Y0; K.push(u, .36, 0); W, D, zt = .47, .30, 1.06; A = [(-W, .10), *[(W * math.cos(a), zt + W * math.sin(a)) for a in np.linspace(pi, 0, 26)], (W, .10)]; C = (.95, .62, .48); NOTE['juke'] = (V(0, .30, 1.2) @ K.B + K.O).tolist(); NOTE['jukeyaw'] = -1
    from mathutils.geometry import tessellate_polygon; from mathutils import Vector
    def sheet(P, v, mat, col, a=1., back=False): Q = np.array(P); id_ = K.chart(); [K.face([(Q[i][0], v, Q[i][1]) for i in t], mat, col, a, n=(0, -1 if back else 1, 0), uv=Q[list(t)] / SIZE.get(mat, 1.), big=False, ch=(id_, Q[list(t)] - Q.min(0))) for t in tessellate_polygon([[Vector((x, y, 0)) for x, y in P]])]
    def band(P, v0, v1, mat, col, a=1., inn=False):   # a strip that follows a line, from v0 to v1
        Q = np.array(P); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]); K.grid(lambda x, y: (float(np.interp(x * (len(Q) - 1), range(len(Q)), Q[:, 0])), v0 + (v1 - v0) * y, float(np.interp(x * (len(Q) - 1), range(len(Q)), Q[:, 1]))), len(Q) - 1, 1, mat, col, a, flip=not inn, along='u')
    off = lambda k: [(-W + k, .10), *[((W - k) * math.cos(a), zt + (W - k) * math.sin(a)) for a in np.linspace(pi, 0, 26)], (W - k, .10)]
    band(A, -D, D - .06, 'walnut', C); sheet([*A], -D, 'walnut', C, back=True); K.box(-W - .02, W + .02, -D, D - .02, 0, .11, 'walnut', tuple(c * .8 for c in C), e=.012, skip='u'); K.box(-W - .03, W + .03, D - .08, D + .005, .05, .13, 'steel', STEEL, .16, e=.010)
    ring = lambda k0, k1, v, mat, col, a: (lambda P, Q: K.grid(lambda x, y: tuple((np.array([np.interp(x * (len(P) - 1), range(len(P)), P[:, 0]), v, np.interp(x * (len(P) - 1), range(len(P)), P[:, 1])]) * (1 - y) + np.array([np.interp(x * (len(P) - 1), range(len(P)), Q[:, 0]), v, np.interp(x * (len(P) - 1), range(len(P)), Q[:, 1])]) * y).tolist()), len(P) - 1, 1, mat, col, a))(np.array(off(k0)), np.array(off(k1)))
    ring(0, .022, D - .06, 'walnut', C, 1.); [K.tube([(x, D - .045, z) for x, z in off(k)], .010, 'steel', STEEL, .12, n=9) for k in (.012, .112)]; ring(.02, .11, D - .075, 'plain', (.04, .03, .03), .3)
    group(K, 'njuke', lambda: [K.tube([(x, D - .050, z) for x, z in off(k)], .0205, 'glow', c, .34, n=14, ends=True) for k, c in ((.040, (1, 1, 1)), (.084, (.55, .55, .55)))]); [K.box(s * (W - .12), s * (W - .005), D - .062, D - .018, z, z + .035, 'steel', STEEL, .14, e=.008) for s in (-1, 1) for z in (.13, .62, zt - .02)]
    k = .122; sheet(off(k), D - .085, 'plain', (.030, .022, .020), .3); K.box(-W + .13, W - .13, D - .09, D - .055, .74, .785, 'steel', STEEL, .14, e=.008)
    K.quad((-.30, D - .078, .80), (.30, D - .078, .80), (.30, D - .070, 1.06), (-.30, D - .070, 1.06), 'pic', (1, 1, 1), .30, n=(0, 1, .03), big=False, uv=np.array([[PIC['strips'][0], PIC['strips'][1]], [PIC['strips'][2], PIC['strips'][1]], [PIC['strips'][2], (PIC['strips'][1] + PIC['strips'][3]) / 2], [PIC['strips'][0], (PIC['strips'][1] + PIC['strips'][3]) / 2]])); [K.box(-.305 + q, -.295 + q, D - .080, D - .062, .79, 1.07, 'steel', STEEL, .15, e=.002) for q in (0, .30, .60)]
    K.quad((-.155, D - .076, 1.10), (.155, D - .076, 1.10), (.155, D - .076, 1.41), (-.155, D - .076, 1.41), 'screen', (1, 1, 1), 1., n=(0, 1, 0), uv=np.array([[0, .5], [.5, .5], [.5, 1.], [0, 1.]]), big=False); [K.box(*q, D - .084, D - .066, *z, 'steel', STEEL, .14, e=.005) for q, z in (((-.170, .170), (1.082, 1.10)), ((-.170, .170), (1.41, 1.428)), ((-.172, -.155), (1.082, 1.428)), ((.155, .172), (1.082, 1.428)))]   # the sleeve of the song that plays
    for i in range(12): K.turn(-.275 + i * .05, D - .062, .762, [(.012, 0), (.012, .012), (.010, .016), (0, .017)], 'plain', (.74, .70, .60) if i < 8 else (.55, .06, .04), .2, n=12, way='v')
    G = lambda x, y: (-.30 + .60 * x, D - .085 + .030 * math.sin(pi * x) ** .6, .17 + .53 * y); K.grid(G, 24, 2, 'cloth', (.36, .22, .08), flip=True); [K.tube([(x, D - .070 + .030 * math.sin(pi * (x + .30) / .60) ** .6, .16), (x, D - .070 + .030 * math.sin(pi * (x + .30) / .60) ** .6, .72)], .007, 'steel', STEEL, .14, n=8) for x in np.linspace(-.26, .26, 9)]; [K.tube([(-.30 + .60 * t, D - .066 + .030 * math.sin(pi * t) ** .6, z) for t in np.linspace(.01, .99, 18)], .006, 'steel', STEEL, .14, n=7) for z in (.30, .44, .58)]
    K.box(.335, .40, D - .062, D - .030, .80, .95, 'steel', STEEL, .2, e=.006) if 0 else None; K.pop(); [lamp(K, u + x, .36 + D + .06, z, (1, 1, 1), 2.6, .12, 'juke') for x, z in ((-.42, .5), (.42, .5), (-.38, 1.2), (.38, 1.2), (0, 1.52))]
def cabinet(K):
    """an arcade cabinet by the left wall: it plays the games of Loudbox"""
    wall(K, 'L'); u = 2.35; K.push(u, .02, 0); C = (.028, .030, .052); w = .33; S = [(0, 0), (.62, 0), (.66, .06), (.66, .86), (.80, .94), (.80, 1.0), (.62, 1.06), (.50, 1.50), (.66, 1.62), (.66, 1.86), (0, 1.86)]
    from mathutils.geometry import tessellate_polygon; from mathutils import Vector
    for s in (-1, 1): Q = np.array(S); id_ = K.chart(); [K.face([(s * w, Q[i][0], Q[i][1]) for i in t], 'plain', C, .32, n=(s, 0, 0), big=False, ch=(id_, Q[list(t)])) for t in tessellate_polygon([[Vector((x, y, 0)) for x, y in S]])]; K.tube([(s * w, a, b) for a, b in S], .009, 'plain', (.55, .42, .08), .4, n=6); [K.pic([(s * (w + .002), .18, z), (s * (w + .002), .18 + .20 * 1, z), (s * (w + .002), .38, z + .2), (s * (w + .002), .18, z + .2)][:: 1], PIC[f'st{i}'], n=(s, 0, 0)) for i, z in ((1, .5), (3, .9), (5, 1.3))]
    for (a, b), (c, d) in zip(S[1:-1], S[2:]): K.quad((-w, a, b), (w, a, b), (w, c, d), (-w, c, d), 'plain', C, .34)
    K.quad((-w + .035, .628, 1.075), (w - .035, .628, 1.075), (w - .035, .512, 1.495), (-w + .035, .512, 1.495), 'screen', (1, 1, 1), 1., uv=np.array([[.5, .5], [1., .5], [1., 1.], [.5, 1.]]), n=(0, 1, .28), big=False); K.quad((-w + .02, .664, 1.65), (w - .02, .664, 1.65), (w - .02, .664, 1.83), (-w + .02, .664, 1.83), 'screen', (1, 1, 1), 1., uv=np.array([[0, .40], [.5, .40], [.5, .5], [0, .5]]), n=(0, 1, 0), big=False)
    K.tube([(-.12, .70, 1.0), (-.12, .70, 1.08)], .006, 'steel', STEEL, .2, n=8); K.turn(-.12, .70, 1.075, [(0, 0), (.014, .004), (.018, .018), (.012, .032), (0, .036)], 'plain', (.5, .03, .03), .15, n=16); [K.turn(.04 + .055 * i, .705 + .02 * (i % 2), .995, [(.015, 0), (.015, .012), (.011, .016), (0, .017)], 'plain', [(.6, .45, .06), (.05, .22, .45), (.08, .36, .12), (.5, .04, .04)][i], .2, n=14) for i in range(4)]; K.box(-.10, .10, .655, .668, .30, .62, 'steel', (.4, .4, .4), .4, e=.006); [K.box(q - .010, q + .010, .666, .674, .52, .56, 'glow', (1, .25, .06), .10, e=0) for q in (-.05, .05)]; lamp(K, 0, .80, 1.30, (.55, .65, 1), 1.6, .15); K.pop(); NOTE['cabinet'] = (V(u, .7, 1.2) @ K.B + K.O).tolist()
def telly(K):   # high up at the end of the counter: the weather
    wall(K, 'L'); u = Y1 - 11.75; K.push(u, .36, 2.52, yaw=.50, pitch=-.0); K.push(0, 0, 0, pitch=-.20); K.box(-.43, .43, -.05, .010, -.27, .27, 'plain', (.018, .018, .020), .3, e=.010); K.quad((-.405, .0115, -.235), (.405, .0115, -.235), (.405, .0115, .245), (-.405, .0115, .245), 'screen', (1, 1, 1), 1., uv=np.array([[0, 0], [.7, 0], [.7, .40], [0, .40]]), n=(0, 1, 0), big=False); NOTE['telly'] = (V(0, .02, 0) @ K.B + K.O).tolist(); lamp(K, 0, .30, 0, (.60, .74, 1), 3.2, .22); K.pop(); K.pop(); K.tube([(u, .0, 2.55), (u, .18, 2.55), (u + .0, .32, 2.53)], .018, 'metal', (.05, .05, .05), n=8); cable_ = lane.cable(K, [(u, .02, 2.5), (u - .1, .02, 1.2)], .0, .005)
def back(K):
    """the passage: two doors, a telephone, a way out to the yard"""
    x0, x1, y1 = HALL; wall(K, '0'); q = K.quad; h = 2.55; C = (.050, .085, .070); T = (.62, .60, .53)
    q((x0, Y1, 0), (x1, Y1, 0), (x1, y1, 0), (x0, y1, 0), 'hexa', (.95, .92, .86), n=(0, 0, 1)); q((x0, Y1 + .2, h), (x1, Y1 + .2, h), (x1, y1, h), (x0, y1, h), 'plaster', (.42, .36, .27), n=(0, 0, -1)); D = {-1: (17.15, 18.0), 1: (18.35, 19.2)}
    for s, x in ((-1, x0), (1, x1)):
        a, b = D[s]
        for y0, y2, z0, z1, m, c in ((Y1, a, 0, 1.28, 'tile', T), (b, y1, 0, 1.28, 'tile', T), (Y1, a, 1.28, h, 'stucco', C), (b, y1, 1.28, h, 'stucco', C), (a, b, 2.1, h, 'stucco', C)): q((x, y0, z0), (x, y2, z0), (x, y2, z1), (x, y0, z1), m, c, n=(-s, 0, 0))
        [K.box(min(x, x - s * .018), max(x, x - s * .018), y0, y2, 1.27, 1.31, 'tile', (.05, .10, .08), e=.006) for y0, y2 in ((Y1 + .24, a - .07), (b + .07, y1))]; [K.box(min(x + s * .12, x - s * .025), max(x + s * .12, x - s * .025), *w, *z, 'paint', (.10, .075, .055), e=.008) for w, z in (((a - .07, a), (0, 2.16)), ((b, b + .07), (0, 2.16)), ((a - .07, b + .07), (2.08, 2.16)))]
        def leaf(): c = (.085, .060, .042); K.box(min(x + s * .05, x + s * .09), max(x + s * .05, x + s * .09), a + .003, b - .003, .012, 2.075, 'paint', c, e=.004, long=2); X = x + s * .05; [K.box(min(X, X - s * .010), max(X, X - s * .010), a + .10, b - .10, *z, 'paint', c, e=.012, long=2) for z in ((.16, .92), (1.06, 1.93))]; K.box(min(X, X - s * .004), max(X, X - s * .004), a + .02, a + .11, .92, 1.22, 'steel', BRASS, .35, e=.001); K.turn(X - s * .0, a + .065, 1.02, [(.010, 0), (.010, -s * .030), (.024, -s * .040), (.026, -s * .056), (.012, -s * .066), (0, -s * .067)], 'steel', BRASS, .22, n=18, way='u'); K.stack.append((K.O, K.B)); K.pop(); y_ = (a + b) / 2; w = .11 if s < 0 else .135; X2 = X - s * .0125; K.pic([(X2, y_ + s * w, 1.62), (X2, y_ - s * w, 1.62), (X2, y_ - s * w, 1.73), (X2, y_ + s * w, 1.73)][::1], PIC['s_wc1' if s < 0 else 's_wc2'])
        group(K, 'wc1' if s < 0 else 'wc2', leaf); NOTE['wc1' if s < 0 else 'wc2'] = [x + s * .07, b, s]
    # the end: a door of steel with a bar across it
    a, b = x0 + .15, x1 - .15
    for u0, u1, z0, z1 in ((x0, a, 0, h), (b, x1, 0, h), (a, b, 2.12, h)): q((u0, y1, z0), (u1, y1, z0), (u1, y1, z1), (u0, y1, z1), 'stucco', C, n=(0, -1, 0))
    [K.box(*w, y1 - .03, y1 + .16, *z, 'metal', (.05, .055, .055), e=.008) for w, z in (((a - .05, a), (0, 2.17)), ((b, b + .05), (0, 2.17)), ((a - .05, b + .05), (2.10, 2.17)))]
    def leaf(): K.box(a + .003, b - .003, y1 + .03, y1 + .075, .010, 2.098, 'metal', (.16, .055, .045), e=.004, long=2); K.box(a + .06, b - .06, y1 - .035, y1 + .0, .985, 1.045, 'steel', STEEL, .3, e=.010); [K.box(w, w + .06, y1 - .03, y1 + .03, .955, 1.075, 'steel', (.4, .4, .4), .35, e=.008) for w in (a + .05, b - .11)]
    group(K, 'back', leaf); NOTE['back'] = [a, y1 + .05, 1]; q((a - .4, y1 + .9, 0), (b + .4, y1 + .9, 0), (b + .4, y1 + .9, 2.4), (a - .4, y1 + .9, 2.4), 'brick', (.5, .44, .4), n=(0, -1, 0))
    m = (a + b) / 2; K.box(m - .17, m + .17, y1 - .075, y1 - .0, 2.22, 2.40, 'plain', (.05, .05, .05), .4, e=.006); K.at((m, y1, 0), (-1, 0, 0), (0, -1, 0)); K.pic([(-.155, .0765, 2.235), (.155, .0765, 2.235), (.155, .0765, 2.385), (-.155, .0765, 2.385)], PIC['s_exit'], .8); lamp(K, 0, .16, 2.28, (1, .07, .035), 3.2, .10); wall(K, '0')
    K.turn((x0 + x1) / 2, 17.6, h - .10, [(0, 0), (.05, .012), (.075, .045), (.075, .075)], 'glow', (1, .72, .42), .5, n=20); K.turn((x0 + x1) / 2, 17.6, h - .025, [(.10, 0), (.10, .012), (.085, .025)], 'steel', BRASS, .35, n=22); lamp(K, (x0 + x1) / 2, 17.6, h - .14, (1, .70, .42), 9, .06)
    # a telephone nobody has taken away, numbers round it
    K.at((x1, 0, 0), (0, 1, 0), (-1, 0, 0)); K.push(17.45, 0, 1.24); K.box(-.13, .13, 0, .11, -.02, .42, 'plain', (.030, .032, .034), .3, e=.014); K.box(-.115, .115, .11, .118, .20, .40, 'steel', STEEL, .25, e=.003); [K.turn(.005 + .036 * (i % 3), .118, .35 - .036 * (i // 3), [(.011, 0), (.011, .006), (0, .007)], 'plain', (.6, .6, .58), .3, n=8, way='v') for i in range(12)]; K.tube([(-.075, .125, .12), (-.075, .155, .14), (-.075, .160, .24), (-.075, .155, .34), (-.075, .125, .36)], [.021, .017, .013, .017, .021], 'plain', (.02, .02, .02), .22, n=12, round_=3); K.tube([(-.075, .13, .11), (-.09, .12, -.10), (-.06, .11, -.26), (-.02, .10, -.24), (.0, .06, -.03)], .006, 'steel', (.5, .5, .5), .35, n=7, round_=5); K.pic([(-.11, .02, .44), (.11, .02, .44), (.11, .02, .52), (-.11, .02, .52)], PIC['s_phone']); K.box(-.24, .24, 0, .20, -.16, -.13, 'walnut', WAL, e=.008); K.pop(); NOTE['phone'] = [x1, 17.45, 1.45]
    [paper(K, 17.45 + a_, .004, z, w, w, f'st{i}', t, .004) for i, (a_, z, w, t) in enumerate(((.30, 1.75, .10, .2), (-.32, 1.55, .12, -.1), (.36, 1.52, .09, -.3), (-.24, 1.86, .11, .12), (.62, 1.62, .10, .05)))]
def corner(K):
    """a barrel to stand at, by the machine; and what the house has won at darts and pool, in a case"""
    wall(K, '0'); x, y = BARREL; pr = [(0, 0), (.225, 0), (.232, .008), (.262, .16), (.283, .32), (.290, .45), (.283, .58), (.262, .74), (.232, .892), (.225, .90), (.21, .885), (0, .885)]; K.turn(x, y, .02, pr, 'walnut', (.72, .56, .44), n=44)
    rad = lambda h: float(np.interp(h, [q for _, q in pr[1:10]], [q for q, _ in pr[1:10]]))
    for h, w_ in ((.05, .045), (.22, .038), (.64, .038), (.82, .045)): K.turn(x, y, .02 + h, [(rad(h) - .004, 0), (rad(h) + .004, 0), (rad(h + w_) + .004, w_), (rad(h + w_) - .004, w_)], 'metal', (.075, .070, .066), n=44)
    [K.tube([(x + (rad(h) + .0005) * math.cos(a), y + (rad(h) + .0005) * math.sin(a), .02 + h) for h in np.linspace(.01, .89, 12)], .0022, 'plain', (.02, .014, .010), .8, n=4, ends=False) for a in np.arange(22) * 2 * pi / 22]
    K.turn(x, y, .915, [(0, .0), (.37, .0), (.385, .008), (.388, .020), (.380, .032), (0, .034)], 'bartop', (.80, .66, .56), n=52); z = .9495
    lane.lathe_disc(K, x + .16, y - .12, z + .002, .048, PIC['co1']); lane.lathe_disc(K, x - .18, y + .06, z + .002, .048, PIC['co2']); pint(K, x + .16, y - .12, z + .003, .35); K.turn(x - .02, y + .20, z, [(0, 0), (.05, 0), (.062, .014), (.056, .016), (.046, .005), (0, .005)], 'flask', (.30, .12, .03), .3, n=20)
    wall(K, 'B'); u = X1 + .97; z = 1.42; K.box(u - .60, u + .60, 0, .02, z, z + .56, 'cloth', (.018, .030, .060), e=.004, skip='b'); [K.box(u + a, u + b, 0, .13, z + c, z + d, 'walnut', WAL, e=.010, skip='b') for a, b, c, d in ((-.64, .64, -.04, 0), (-.64, .64, .56, .60), (-.64, -.60, 0, .56), (.60, .64, 0, .56))]; K.quad((u - .60, .118, z), (u + .60, .118, z), (u + .60, .118, z + .56), (u - .60, .118, z + .56), 'glass', (1, 1, 1), .25, n=(0, 1, 0), big=False)
    K.box(u - .60, u + .60, .02, .118, z + .012, z + .024, 'walnut', WAL, e=.003, skip='b', long=0)
    for c, k_, cu in ((-.44, .62, STEEL), (-.22, .80, BRASS), (.02, 1., (.80, .56, .20)), (.25, .78, BRASS), (.45, .60, STEEL)):   # cups
        pr = [(0, 0), (.046, 0), (.046, .030), (.040, .034), (.030, .038), (.012, .062), (.009, .10), (.016, .125), (.034, .142), (.047, .20), (.050, .27), (.053, .285), (.049, .286), (.044, .20), (0, .15)]; K.turn(u + c, .070, z + .024, [(a * k_ ** .5, b * k_ * 1.35) for a, b in pr], 'steel', cu, .20, n=30); [K.tube([(u + c + s * .046 * k_ ** .5, .070, z + .024 + b * k_ * 1.35) if q == 0 else (u + c + s * (.046 * k_ ** .5 + q), .070, z + .024 + b * k_ * 1.35) for q, b in ((0, .262), (.018, .27), (.026, .235), (.016, .19), (0, .18))], .0032, 'steel', cu, .2, n=7, round_=4) for s in (-1, 1)]
        K.box(u + c - .028, u + c + .028, .1155, .1170, z + .030, z + .044, 'steel', BRASS, .3, e=0, skip='b')
    [K.tube([(u + a, .034, z + .40 + .03 * abs(a) * 0), (u + b, .034, z + .40)], .0055, 'walnut', (1.0, .72, .5), n=7) for a, b in ((-.52, -.16), (.16, .52))]
    lamp(K, u, .30, z + .50, (1, .78, .52), 2.0, .03); K.tube([(u - .3, .10, z + .555), (u + .3, .10, z + .555)], .008, 'glow', (1, .78, .52), .5, n=8)
def walls(K):
    """what has gathered on them"""
    wall(K, 'R'); frame(K, .98, .0, 1.62, .46, .62, 'bill4') if 0 else None; K.push(.95, .014, 1.95); K.box(-.33, .33, -.012, .006, -.215, .215, 'metal', (.10, .10, .10), e=.004); K.pic([(-.325, .0075, -.206), (.325, .0075, -.206), (.325, .0075, .206), (-.325, .0075, .206)], PIC['s_beer1']); K.pop(); paper(K, .62, .006, 1.38, .16, .08, 's_plate1', .02, 0.); K.push(11.0, .014, 1.92); K.box(-.33, .33, -.012, .006, -.215, .215, 'metal', (.10, .10, .10), e=.004); K.pic([(-.325, .0075, -.206), (.325, .0075, -.206), (.325, .0075, .206), (-.325, .0075, .206)], PIC['s_beer2']); K.pop()
    O, w = word('LAST ROUND', .15); f = lambda L: [[(w - x, y) for x, y in s] for s in L]; neon(K, 11.95, .055, 2.55, f(O), .30, (1, .10, .055), 'red', W=6.); neon(K, 11.85, .055, 2.42, [[(0, 0), (w * .30 + .20, 0)]], 1., (.08, .52, 1), 'blue', W=2.)
    for i, (u, z) in enumerate(((12.35, 1.60), (12.72, 1.72), (13.10, 1.58), (13.46, 1.70), (13.82, 1.60))): frame(K, u, .0, z, .24, .304, f'ph{[2, 5, 6, 7, 8][i]}')
    wall(K, 'L'); frame(K, .72, .0, 1.62, .62, .44, 'map'); K.pic([(3.35, .0045, 1.36), (3.67, .0045, 1.36), (3.67, .0045, 1.52), (3.35, .0045, 1.52)], PIC['s_plate2']); frame(K, 3.95, 0, 1.50, .52, .52, 'ck_menu', (.30, .22, .16)); frame(K, 14.65, .0, 1.62, .42, .615, 'bill2'); frame(K, 15.35, .0, 1.68, .24, .304, 'ph3')
    wall(K, 'B'); K.push(X1 + 3.95, .012, 1.62); K.pic([(-.21, .0, -.095), (.21, .0, -.095), (.21, .0, .095), (-.21, .0, .095)], PIC['s_bell']); K.pop()
    # a coat stand by the door, an umbrella that nobody came back for
    wall(K, '0'); x, y = -4.25, 1.05; K.turn(x, y, 0, [(.20, 0), (.21, .014), (.17, .035), (.05, .06), (.026, .10), (.022, 1.70), (.034, 1.74), (.012, 1.80), (0, 1.82)], 'walnut', WAL, n=26); [K.tube([(x, y, 1.62), (x + .13 * math.cos(a), y + .13 * math.sin(a), 1.60), (x + .20 * math.cos(a), y + .20 * math.sin(a), 1.70)], .010, 'walnut', WAL, n=8, round_=5) for a in np.arange(6) * pi / 3 + .3]
    def coat(cx, cy, a, c, seed): r = np.random.default_rng(seed); ph = r.uniform(0, 6, 4); K.grid(lambda u, w: (lambda t, rr: (cx + rr * math.cos(t), cy + rr * math.sin(t) * .62, 1.64 - 1.02 * w))(2 * pi * u, (.035 + .13 * min(1, w * 2.6) ** .6 + .035 * w) * (1 + .16 * math.sin(2 * pi * u * 3 + ph[0] + w * 1.5) * min(1, w * 3) + .08 * math.sin(2 * pi * u * 7 + ph[1] - w * 2) * w)), 44, 16, 'cloth', c, flip=True)
    coat(x + .20, y + .08, 0, (.075, .060, .045), 1); coat(x - .13, y + .17, 0, (.030, .042, .060), 2)
    # bulbs on a wire, criss-cross under the ceiling, as many as nobody counted
    for a, b in (((-1.35, 9.55, 3.35), (6.2, 2.4, 3.55)), ((4.0, 9.55, 3.35), (-1.0, 2.3, 3.55))):
        P = [np.array(a) * (1 - t) + np.array(b) * t - np.array([0, 0, .42 * 4 * t * (1 - t)]) for t in np.linspace(0, 1, 40)]; K.tube(P, .0035, 'plain', DARK, .6, n=5); n = 12
        for i in range(n): t = (i + .5) / n; p = np.array(a) * (1 - t) + np.array(b) * t - np.array([0, 0, .42 * 4 * t * (1 - t)]); K.turn(p[0], p[1], p[2] - .035, [(.010, .008), (.011, .035)], 'plain', DARK, .5, n=10); K.turn(p[0], p[1], p[2] - .082, [(0, 0), (.014, .005), (.021, .020), (.020, .034), (.010, .050)], 'glow', BULB, .30, n=12); lamp(K, p[0], p[1], p[2] - .07, BULB, .62, .03)
    for x, y in ((.45, 3.0), (-3.35, 1.9), (3.35, 6.1), (-.10, 10.75), (-2.6, 13.6)):   # globes of milk glass, turned down for the evening
        z = 2.92; K.tube([(x, y, z + .22), (x, y, H)], .008, 'steel', BRASS, .25, n=8); K.turn(x, y, H - .04, [(.065, 0), (.065, .010), (.03, .032), (0, .04)], 'steel', BRASS, .3, n=22); K.turn(x, y, z + .13, [(.070, 0), (.074, .010), (.066, .030), (.030, .055), (.014, .09), (0, .10)], 'steel', BRASS, .24, n=26); K.turn(x, y, z, [(0, -.150), (.050, -.143), (.095, -.118), (.132, -.075), (.150, -.020), (.148, .030), (.125, .080), (.095, .110), (.070, .130)], 'glow', (1, .56, .26), .020, n=34); lamp(K, x, y, z - .02, (1, .60, .30), 4.2, .14)
    for i, (x, y) in enumerate(((.35, 5.6), (1.2, 13.2))):   # fans
        K.turn(x, y, H - .34, [(0, 0), (.085, 0), (.105, .035), (.105, .10), (.05, .13), (.016, .15), (.016, .31), (.06, .32), (.06, .34)], 'steel', BRASS, .3, n=28)
        def blades(): [(K.push(x, y, H - .30, yaw=j * pi / 2 + .4, roll=0), K.box(.08, .26, -.022, .022, -.006, .004, 'steel', BRASS, .3, e=.002), K.push(.45, 0, 0, pitch=.20), K.box(-.23, .27, -.070, .070, -.005, .004, 'walnut', WAL, e=.003, long=0), K.pop(), K.pop()) for j in range(4)]
        group(K, f'fan{i}', blades); NOTE.setdefault('fans', []).append([x, y])
def world(K):
    """what stands outside while the light is worked out; it isn't written into the file"""
    def f():
        wall(K, '0'); K.quad((-30, -4.5, -.02), (30, -4.5, -.02), (30, .3, -.02), (-30, .3, -.02), 'plain', (.17, .16, .145), .9, n=(0, 0, 1)); K.quad((-30, -20, -.12), (30, -20, -.12), (30, -4.5, -.12), (-30, -4.5, -.12), 'plain', (.065, .065, .068), .7, n=(0, 0, 1)); K.quad((-30, -21, 0), (30, -21, 0), (30, -21, 11), (-30, -21, 11), 'plain', (.16, .10, .08), .9, n=(0, 1, 0)); K.quad((-30, -.002, 4.05), (X0 - .3, -.002, 0), (X0 - .3, -.002, 4.05), (-30, -.002, 4.05), 'plain', (.2, .12, .1), .9, n=(0, -1, 0)) if 0 else None
        K.quad((X0 - .3, -.30, 4.02), (X1 + .3, -.30, 4.02), (X1 + .3, Y1 + .1, 4.02), (X0 - .3, Y1 + .1, 4.02), 'plain', (.05, .05, .05), .9, n=(0, 0, 1)); [K.quad((a, .34, 0), (a, Y1, 0), (a, Y1, 4.02), (a, .34, 4.02), 'plain', (.05, .05, .05), .9) for a in (X0 - .06, X1 + .06)]
        [K.quad((x, Y1 + .2, 0), (x, Y1 + 5, 0), (x, Y1 + 5, 3.4), (x, Y1 + .2, 3.4), 'plain', (.05, .05, .05), .9) for x in (HALL[0] - .16, HALL[1] + .16)]; K.quad((HALL[0] - .3, Y1 + .1, 2.62), (HALL[1] + .3, Y1 + .1, 2.62), (HALL[1] + .3, Y1 + 5, 2.62), (HALL[0] - .3, Y1 + 5, 2.62), 'plain', (.05, .05, .05), .9); K.quad((HALL[0] - .3, Y1 + .1, -.01), (HALL[1] + .3, Y1 + .1, -.01), (HALL[1] + .3, Y1 + 5, -.01), (HALL[0] - .3, Y1 + 5, -.01), 'plain', (.05, .05, .05), .9)
        r = np.random.default_rng(4); [K.quad((x, -20.95, z), (x + 1.1, -20.95, z), (x + 1.1, -20.95, z + 1.6), (x, -20.95, z + 1.6), 'glow', (1, .66, .34), float(r.choice([.004, .016, .03])), n=(0, 1, 0)) for x in np.arange(-24, 24, 2.6) for z in (4.2, 7.4) if r.random() < .55]
        [K.quad((x, -20.9, .5), (x + 3.6, -20.9, .5), (x + 3.6, -20.9, 2.9), (x, -20.9, 2.9), 'glow', c, .03, n=(0, 1, 0)) for x, c in ((-13, (1, .6, .3)), (-3, (.5, .8, 1)), (7, (1, .5, .25)))]
        for x in (-7.5, 8.5): lamp(K, x, -5.2, 4.8, (1, .66, .34), 190, .10)
    group(K, 'world', f)
    # a police car at the kerb, half on it: its two lamps
    lamp(K, 2.6, -5.0, 1.75, (1, 1, 1), 420, .10, 'cop1'); lamp(K, 3.7, -5.0, 1.75, (1, 1, 1), 420, .10, 'cop2')
def build():
    LAMP.clear(); NOTE.clear(); lane.LAMPS.clear(); K = Kit(40); [f(K) for f in (shell, door, outside, windows, counter, backbar, booths, tables, pool, darts, jukebox, cabinet, telly, corner, back, walls, tables2, world)]; NOTE['turned'] = read(K); return K, LAMP, NOTE
if __name__ == '__main__': K, L, N = build(); from collections import Counter; print('faces', len(K.F), Counter(MATS[f[4]] for f in K.F).most_common(12), 'lamps', {k: len(v) for k, v in L.items()}); print(json.dumps(N)[:900]); print('odd', K.odd[:12])
