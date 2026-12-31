"""The bar's own surfaces, worked out like the lane's (tex.py: same three files each, every one tiles).  python bar_tex.py [name ...]"""
import sys; from tex import *
def grain(seed, warp=.9, fine=1., rings=9.):
    """how a sawn board looks: long rings that bend round knots, fine pores along it (y runs along the board)"""
    a = noise(seed, 1.5, 1, 40, ax=.10); b = noise(seed + 1, 1.2, 4, 300, ax=.05); ring = a * rings + b * .35 * warp; s = (ring % 1.); late = sm(.35, .92, s) * sm(1., .955, s); pore = sm(1.0, 2.4, noise(seed + 2, .35, 90, 1024, ax=.018)); fib = noise(seed + 3, .5, 60, 1024, ax=.022); return late, pore, fib, a
def bartop():
    """mahogany under forty years of varnish: clear and deep where nobody leans, dull along the edge, rings of wet glasses, scratches"""
    M = 1.8; r = np.random.default_rng(21); L, p, f, a = grain(40, rings=3.4); fig = noise(44, 1.0, 6, 90, ax=2.2, ay=.5); c = rgb((.115, .036, .014), 1 + .16 * f); c = mix(c, rgb((.040, .012, .006), 1 + .1 * f), (L * .75)[..., None]); c *= (1 + .16 * sm(-1, 2, fig) - .5 * p)[..., None]; ro = .11 + .035 * noise(45, 1.3, 2, 60); x, y = X * M / N, Y * M / N; h = .00002 * f; ring = np.zeros((N, N), np.float32)
    for i in range(26):   # where glasses stood
        q = r.random(2) * M; R = r.uniform(.031, .044); d = np.hypot((x - q[0] + M / 2) % M - M / 2, (y - q[1] + M / 2) % M - M / 2); an = np.arctan2((y - q[1] + M / 2) % M - M / 2, (x - q[0] + M / 2) % M - M / 2); part = sm(-.2, .6, np.cos(an - r.uniform(0, 6.28)) + r.uniform(-.2, 1.)); ring = np.maximum(ring, sm(.0022, .0004, np.abs(d - R)) * part * r.uniform(.3, 1.))
    scr = np.zeros((N, N), np.float32)
    for i in range(240):
        q = r.random(2) * M; t = r.uniform(0, np.pi); l = r.uniform(.02, .16); u, v = (x - q[0] + M / 2) % M - M / 2, (y - q[1] + M / 2) % M - M / 2; along = u * np.cos(t) + v * np.sin(t); ac = -u * np.sin(t) + v * np.cos(t) + r.uniform(-2, 2) * along ** 2; scr = np.maximum(scr, sm(.0009, .0002, np.abs(ac)) * sm(l, l * .7, np.abs(along)) * r.uniform(.2, .9))
    dull = sm(.4, 2., noise(46, 1.2, 2, 200)); c = mix(c, c * 1.5 + .012, (ring * .55)[..., None]); c = mix(c, c * 1.35 + .008, (scr * .5)[..., None]); save('bartop', c, h - .00012 * scr, np.clip(ro + .30 * ring + .28 * scr + .16 * dull, .05, .8), M, 1)
def walnut():
    """dark oiled panels: open pores, wax in the corners, dry where it was rubbed"""
    M = 1.2; L, p, f, a = grain(60, rings=4.5); c = rgb((.098, .046, .021), 1 + .18 * f + .12 * a); c = mix(c, rgb((.040, .017, .008), 1 + .12 * f), (L * .7)[..., None]); c *= (1 - .55 * p)[..., None]; rub = sm(.3, 1.8, noise(65, 1.4, 1, 60)); c = mix(c, c * 1.22 + .004, (rub * .5)[..., None]); dent = sm(2.0, 2.5, noise(66, .9, 20, 400)); c *= (1 - .3 * dent)[..., None]; save('walnut', c, .00006 * f - .00022 * p - .0004 * dent, np.clip(.34 + .05 * f + .15 * p + .12 * rub, .1, .9), M, 1)
def boards():
    """the floor: oak boards of several widths, ends and nails, worn pale where people walk, black in the joints, a spill here and there"""
    M = 2.4; px = M / N; r = np.random.default_rng(31); W_ = np.array([.14, .16, .12, .15, .13, .17, .14, .12, .16, .13, .15, .14, .17, .13, .14, .15, .0]); W_ = W_[:16] / W_[:16].sum() * M; e = np.concatenate([[0], np.cumsum(W_)]); x, y = X * px, Y * px; k = np.clip(np.searchsorted(e, x[0], side='right') - 1, 0, 15); K = np.repeat(k[None], N, 0); off = r.random(16) * M; yy = (y + off[K]) % M; end = np.where(yy < M * .55, 0, 1); ln = np.where(end == 0, yy, yy - M * .55); le = np.where(end == 0, M * .55, M * .45); bid = K * 2 + end
    sh = (r.random((32, 2)) * N).astype(int); L, p, f, a = grain(70, rings=7.); iy, ix = (np.arange(N)[:, None] + sh[bid, 0]) % N, (np.arange(N)[None, :] + sh[bid, 1]) % N; L, p, f, a = L[iy, ix], p[iy, ix], f[iy, ix], a[iy, ix]; t = r.normal(0, 1, 32)[bid]; hue = r.random(32)[bid]
    c = rgb((.150, .086, .043), (1 + .17 * t) * (1 + .15 * f)); c = c * (1 + (hue[..., None] - .5) * np.array([.10, 0, -.16], np.float32)); c = mix(c, rgb((.060, .030, .015), 1 + .1 * f), (L * .62)[..., None]); c *= (1 - .5 * p)[..., None]; w = np.minimum(x - e[K], e[K + 1] - x); g = np.minimum(w, np.minimum(ln, le - ln)) + .0007 * noise(75, .9, 20, 500); gap = sm(.0024, .0008, g); edge = sm(.012, .001, g) * (1 - gap)
    walk = sm(-.4, 1.4, noise(76, 1.7, 1, 24)); c = mix(c, c * 1.45 + rgb((.020, .015, .010), 1 + 0 * f), (walk * .55 * (1 - .4 * L))[..., None]); c *= (1 - .45 * edge)[..., None]; c = mix(c, rgb((.011, .008, .006), 1 + .3 * f), gap[..., None])
    nail = np.zeros((N, N), np.float32)
    for q in (.03, -.03):
        for z in (.025, .035): cx = np.where(q > 0, e[K] + .026, e[K + 1] - .026); d = np.minimum(np.hypot(x - cx, ln - z), np.hypot(x - cx, le - ln - z)); nail = np.maximum(nail, sm(.0042, .0032, d)) if z == .025 else nail
    c = mix(c, rgb((.022, .018, .016), 1 + 0 * f), (nail * .9)[..., None]); sp = sm(1.5, 2.3, noise(77, 1.7, 1, 40)); c *= (1 - .30 * sp)[..., None]; sc = sm(1.9, 2.6, noise(78, .8, 10, 700, ax=.3) + .6 * walk); c = mix(c, c * 1.4 + .006, (sc * .4)[..., None]); cup = np.clip(w / (W_[K] / 2), 0, 1); H = (1 - gap) * (.0022 + .0006 * cup + .0004 * t + .00010 * f - .00025 * p) - .0008 * nail - .0002 * sc
    save('boards', c, H, np.clip(mix(.40 + .06 * f + .12 * p + .16 * walk + .10 * sc - .10 * sp, .95, gap), .12, .97), M, 1)
def leather():
    """grain like small stones, creases where it is sat on, polished on the heights; light grey, coloured by the thing"""
    M = .8; r = np.random.default_rng(5); n = 9000; P = r.random((n, 2)) * N; from scipy.spatial import cKDTree; T = cKDTree(P, boxsize=N); g = np.stack([X.ravel() + 6 * noise(80, 1, 20, 300).ravel(), Y.ravel() + 6 * noise(81, 1, 20, 300).ravel()], 1) % N; d, _ = T.query(g, k=2, workers=4); q = ((d[:, 1] - d[:, 0]) / 9.).reshape(N, N).astype(np.float32); st = sm(0., .75, q); cre = np.abs(noise(82, 1.25, 4, 130)); cr = sm(.035, .006, cre) * sm(.3, 1.5, noise(83, 1.5, 1, 20)); c = rgb((.5, .5, .5), .72 + .34 * st + .05 * noise(84, 1.3, 2, 60)); c *= (1 - .45 * cr)[..., None]; rub = sm(.5, 2., noise(85, 1.4, 1, 40)); c = mix(c, rgb((.66, .60, .52), 1 + 0 * q), (rub * st * .22)[..., None]); save('leather', c, .00016 * st - .0006 * cr + .0004 * noise(86, 1.6, 1, 30), np.clip(.44 - .13 * st * (.4 + rub) + .25 * cr + .05 * (1 - st), .1, .9), M, 1)
def felt():
    """worsted cloth for a pool table: fine nap that lies one way, chalk dust, pale burns where the cue ball starts; light grey, coloured by the thing"""
    M = .6; w = np.sin((X + Y) * 2 * np.pi / 8) * .5 + np.sin((X - Y) * 2 * np.pi / 8) * .5; f = noise(90, .35, 100, 1024, ax=.25); l = noise(91, 1.2, 2, 60, ax=.4); dust = sm(1.7, 2.8, noise(92, .9, 8, 500)); c = rgb((.5, .5, .5), 1 + .05 * w + .10 * f + .05 * l); c = mix(c, rgb((.55, .62, .70), 1 + 0 * f), (dust * .16)[..., None]); save('felt', c, .00006 * w + .00008 * f, .93 + .02 * f, M, 1)
def tin():
    """pressed tin, tiles of 60 cm, painted over many times; light grey, coloured by the thing"""
    M = 1.2; px = M / N; x, y = (X * px) % .6 - .3, (Y * px) % .6 - .3; ax, ay = np.abs(x), np.abs(y); m = np.maximum(ax, ay); d = np.hypot(x, y); th = np.arctan2(y, x)
    bead = lambda t, r, k: np.sqrt(np.clip(r * r - t * t, 0, None)) * k; h = bead(m - .262, .010, .55) + bead(m - .230, .005, .6) + .006 * sm(.222, .205, m); s = np.minimum(ax, ay)[...]
    along = np.where(ax > ay, y, x); egg = np.hypot((along + .025) % .05 - .025, (m - .246) * 1.) ; h += .0045 * np.sqrt(np.clip(1 - (egg / .0125) ** 2, 0, 1))   # a row of eggs in the frame
    pet = np.cos(th * 8); R1 = .135 + .026 * pet; h += .0085 * sm(R1 + .008, R1 - .030, d) - .0055 * sm(.020, .0, np.abs(((th + np.pi / 8) % (np.pi / 4)) - np.pi / 8) * np.maximum(d, .02)) * sm(.03, .05, d) * sm(R1, R1 - .03, d); h += .008 * np.sqrt(np.clip(1 - (d / .034) ** 2, 0, 1)) + bead(d - .046, .005, .6)   # a flower
    for sx in (-1, 1):
        for sy in (-1, 1): q = np.hypot(x - sx * .178, y - sy * .178); tq = np.arctan2(y - sy * .178, x - sx * .178); rq = .026 + .008 * np.cos(tq * 4); h += .006 * sm(rq + .004, rq - .012, q)
    seam = sm(.0030, .0010, .3 - m); lap = sm(.286, .290, m) * .0009; h = blur(h, 1.2) + lap - .0025 * seam; dent = noise(100, 1.7, 2, 24) * .0007; g = noise(101, .5, 60, 1024); chip = sm(2.35, 2.5, noise(102, 1.0, 10, 400) + .6 * noise(103, 1.5, 1, 8)); stain = sm(.8, 2.2, noise(104, 1.6, 1, 20)); hol = blur(h, 9) - h; c = rgb((.5, .5, .5), 1 + .03 * g + .05 * noise(105, 1.4, 1, 40)); c *= (1 - np.clip(hol / .004, 0, 1) * .50)[..., None]; c *= (1 - .7 * seam)[..., None]; c = mix(c, c * np.array([.80, .62, .42], np.float32), (stain * .55)[..., None]); c = mix(c, rgb((.17, .11, .07), 1 + .3 * g), (chip * .85)[..., None]); save('tin', c, h + dent - .0002 * chip, np.clip(.46 + .05 * g + .2 * chip + .12 * stain, .1, .95), M, 1)
def hexa():
    """small six-sided tiles, black and bone, in a pattern; grout that was white once"""
    M = 1.2; px = M / N; r = np.random.default_rng(7); nx = 40; s = M / nx; ry = M / round(M / (s * math.sqrt(3) / 2) / 2) / 2; x, y = X * px, Y * px; best = np.full((N, N), 9., np.float32); idx = np.zeros((N, N), int); snd = np.full((N, N), 9., np.float32); ny = int(round(M / ry)); r0 = np.floor(y / ry).astype(int)
    for dr in (-1, 0, 1, 2):
        ro = r0 + dr; o = (ro % 2) * s / 2; c0 = np.floor((x - o) / s).astype(int)
        for dc in (0, 1): cx = (c0 + dc) * s + o; d = np.hypot(x - cx, (y - ro * ry) * 1.); n = d < best; snd = np.where(n, best, np.minimum(snd, d)); idx = np.where(n, (ro % ny) * nx + (c0 + dc) % nx, idx); best = np.where(n, d, best)
    sd = (snd - best) / 2; ins = sm(.0006, .0013, sd); k = r.random(nx * ny)[idx]; row, col = idx // nx, idx % nx; dark = ((row % 6 == 0) & (col % 3 == (row // 6) % 3)) | ((row % 6 == 3) & (col % 3 == 1)); t = r.normal(0, 1, nx * ny)[idx]; g = noise(110, 1.1, 4, 300); c = np.where(dark[..., None], np.array([.022, .021, .022], np.float32), np.array([.50, .455, .36], np.float32)) * (1 + .07 * t + .05 * g)[..., None]; miss = k < .006; c = mix(c, rgb((.10, .085, .07), 1 + .2 * g), miss.astype(np.float32)[..., None]); dirt = sm(-.2, 1.8, noise(111, 1.5, 1, 40)); c *= (1 - .38 * dirt)[..., None]; c = mix(rgb((.085, .070, .052), 1 + .2 * noise(112, .6, 20, 700)), c, ins[..., None]); save('hexa', c, ins * (.0011 - .001 * miss + .00015 * t), np.clip(mix(.92, .24 + .22 * dirt + .5 * miss, ins), .1, .97), M, 1)
def stucco():
    """an old wall under many coats of eggshell paint: the brush went up and down, hands and shoulders have polished it, a few hairlines; light grey, coloured by the thing"""
    M = 2.4; b = noise(120, .8, 20, 700, ax=1., ay=.05); lump = noise(121, 1.6, 2, 40); peel_ = noise(122, .7, 60, 600); g = noise(123, .4, 120, 1024); soot = sm(.2, 2.4, noise(124, 1.7, 1, 9)); run = sm(1.6, 2.6, noise(125, 1.1, 3, 200, ax=1., ay=.03)); cr = np.abs(noise(126, 1.5, 3, 200)); crack = sm(.0050, .0012, cr) * sm(1.5, 2.1, noise(127, 1.6, 1, 6)); nick = sm(2.75, 2.95, noise(128, .8, 20, 300)); c = rgb((.5, .5, .5), 1 + .018 * b + .035 * lump + .012 * g); c *= (1 - .16 * soot - .10 * run - .45 * crack)[..., None]; c = mix(c, rgb((.62, .57, .48), 1 + .1 * g), (nick * .7)[..., None]); save('stucco', c, .00010 * b + .0011 * lump + .00007 * peel_ - .0006 * crack - .0007 * nick, np.clip(.46 + .03 * b + .05 * lump + .12 * soot + .3 * nick, .2, .95), M, 1)
import math
ALL_ = dict(bartop=bartop, walnut=walnut, boards=boards, leather=leather, felt=felt, tin=tin, hexa=hexa, stucco=stucco)
def go_(n): ALL_[n](); return n
if __name__ == '__main__':
    with ProcessPoolExecutor(3) as p:
        for n in p.map(go_, sys.argv[1:] or ALL_): print(n, flush=True)
