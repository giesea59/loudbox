"""Surfaces for the lane, worked out as numbers: every one tiles, every one has its size in metres.
   For each: <name>_c.png colour (sRGB), <name>_n.png normal (OpenGL, +y up) with height in alpha, <name>_r.png roughness.  python tex.py [name ...]"""
import numpy as np, sys, os
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
N = 2048; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tex')
fx = np.fft.fftfreq(N)[:, None] * N; fy = np.fft.rfftfreq(N)[None, :] * N; FR = np.sqrt(fx * fx + fy * fy); FR[0, 0] = 1
def noise(seed, beta=1.0, lo=1, hi=1024, ax=1.0, ay=1.0):
    """goes on for ever; ax, ay stretch it along y or x"""
    r = np.random.default_rng(seed); f = np.sqrt((fx * ay) ** 2 + (fy * ax) ** 2); f[0, 0] = 1
    a = np.where((f >= lo) & (f <= hi), f ** -beta, 0); a[0, 0] = 0
    s = np.fft.irfft2(a * np.exp(2j * np.pi * r.random(a.shape)), s=(N, N)); return ((s - s.mean()) / s.std()).astype(np.float32)
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * t
def blur(h, s): return np.fft.irfft2(np.fft.rfft2(h) * np.exp(-2 * (np.pi * s / N) ** 2 * FR ** 2), s=(N, N)).astype(np.float32)
def rgb(c, k): return np.asarray(c, np.float32)[None, None] * k[..., None]
def save(name, c, h, r, metres, depth):
    """h in metres after depth"""
    c = np.clip(c, 0, 1); s = np.where(c <= .0031308, c * 12.92, 1.055 * np.power(np.maximum(c, 1e-6), 1 / 2.4) - .055); Image.fromarray((s * 255 + .5).astype(np.uint8)).save(f'{OUT}/{name}_c.png')
    H = h * depth; px = metres / N; dx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) / (2 * px); dy = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) / (2 * px); n = np.stack([-dx, dy, np.ones_like(dx)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    a = (h - h.min()) / (np.ptp(h) + 1e-9); Image.fromarray((np.dstack([n * .5 + .5, a]) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{name}_n.png'); Image.fromarray((np.clip(r, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{name}_r.png')
Y, X = np.mgrid[0:N, 0:N].astype(np.float32); Y = (N - 1 - Y)   # y up
def cells(x, y, w, d, seed):
    """rounded boxes: where in them (metres from the edge, inside > 0) with wobbling edges"""
def brick():
    M = 2.25; px = M / N; r = np.random.default_rng(3); x = X * px; y = Y * px; ch = .075; J = .0095
    wob = noise(1, 1.3, 6, 200) * .0011; wob2 = noise(2, 1.3, 6, 200) * .0011; x = x + wob; y = y + wob2
    row = np.floor(y / ch).astype(int) % 30; head = (row % 6) == 5; bw = np.where(head, .1125, .225); off = np.where(head, .05625 + .0281, np.where(row % 2 == 0, 0, .1125)); col = np.floor((x - off) / bw).astype(int); nc = np.where(head, 20, 10); col = col % nc; k = row * 40 + col; K = 40 * 31
    jx = (r.random(K) - .5) * .004; jy = (r.random(K) - .5) * .003; jr = (r.random(K) - .5) * .012; fx_ = ((x - off) % bw) - bw / 2 + jx[k]; fy_ = (y % ch) - ch / 2 + jy[k]; fx2 = fx_ + fy_ * jr[k]; fy2 = fy_ - fx_ * jr[k]; fx_, fy_ = fx2, fy2
    hw = bw / 2 - J / 2 - (r.random(K) * .0025)[k]; hh = ch / 2 - J / 2 - (r.random(K) * .0015)[k]; rad = .006; qx = np.abs(fx_) - hw + rad; qy = np.abs(fy_) - hh + rad; sd = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - rad
    chip = noise(5, 1.0, 20, 300); sd = sd + np.maximum(chip - 1.35, 0) * .006 * sm(-.03, 0, sd); ins = sm(.0012, -.0018, sd)
    g1 = noise(7, .6, 40, 1024); g2 = noise(8, 1.2, 4, 80); pits = sm(1.9, 2.6, noise(9, .35, 60, 420)); drag = noise(10, .5, 30, 700, ay=9) ; sand = noise(11, .15, 200, 1024)
    tone = np.clip(r.normal(.0, 1, K), -2, 2); hue = r.random(K); burnt = r.random(K) < .10; pale = r.random(K) < .07
    A = np.array([[.205, .068, .040], [.150, .046, .030], [.240, .098, .058], [.175, .060, .044]], np.float32)[(hue * 4).astype(int)] * (1 + tone[:, None] * .17); A[burnt] = np.array([.060, .036, .034]) * (1 + tone[burnt][:, None] * .2); A[pale] = np.array([.30, .165, .105])
    c = A[k] * (1 + .10 * g1 + .16 * g2)[..., None]; c *= (1 - .5 * pits)[..., None]; spots = sm(1.5, 2.1, noise(12, .7, 30, 500)); c = mix(c, c * .35, (spots * .7)[..., None])
    mort = rgb((.215, .195, .168), 1 + .11 * sand + .16 * noise(13, 1.1, 3, 60)); smear = sm(1.1, 2.0, noise(14, 1.0, 10, 250) - sd * 0) * sm(-.018, -.001, sd) * .55
    lime = sm(1.0, 2.4, noise(15, 1.5, 2, 90)) * (.5 + .5 * sm(-1, 1, g1)); c = mix(c, rgb((.42, .38, .34), 1 + .05 * sand), (lime * .28 + smear)[..., None]); c = mix(mort, c, ins[..., None])
    soot = sm(-.6, 2.0, noise(16, 1.7, 1, 40)); c *= (1 - .42 * soot)[..., None]
    prou = (r.normal(0, 1, K) * .0011)[k]; dome = np.clip(-sd, 0, .012) / .012; hgt = ins * (.0062 + prou + .0014 * dome + .00032 * g1 + .00025 * drag + .0006 * g2 - .0016 * pits) + (1 - ins) * (.0011 * noise(17, 1.0, 20, 400) * .6 + .00022 * sand); ro = mix(.93, .80 + .05 * g1 - .06 * (tone[k] < -1), ins); save('brick', c, hgt, ro, M, 1)
def setts():
    M = 2.4; px = M / N; r = np.random.default_rng(5); x = X * px + noise(1, 1.4, 3, 40) * .0042; y = Y * px + noise(2, 1.4, 3, 40) * .0042; ch = .12; rows = 20; row = np.floor(y / ch).astype(int) % rows; edges = []; 
    K = rows * 32; sd = np.full((N, N), 9., np.float32); kid = np.zeros((N, N), int)
    for i in range(rows):   # each row its own widths
        w = r.uniform(.15, .235, 40); n = int(round(M / .19)); w = w[:n] / w[:n].sum() * M; e = np.concatenate([[0], np.cumsum(w)]); o = r.random() * M; m = row == i; u = (x[m] - o) % M; j = np.clip(np.searchsorted(e, u, side='right') - 1, 0, n - 1); fxx = u - (e[j] + e[j + 1]) / 2; k = i * 32 + j; hw = w[j] / 2 - .0065 - (r.random(K) * .005)[k]; hh = ch / 2 - .006 - (r.random(K) * .005)[k]; fyy = (y[m] % ch) - ch / 2; rot = (r.normal(0, .025, K))[k]; a, b = fxx + fyy * rot, fyy - fxx * rot; rad = .022; qx = np.abs(a) - hw + rad; qy = np.abs(b) - hh + rad; sd[m] = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - rad; kid[m] = k
    sd += noise(4, 1.0, 20, 300) * .0011; ins = sm(.0015, -.003, sd); g = noise(5, .45, 80, 1024); g2 = noise(6, 1.1, 5, 90); tone = np.clip(r.normal(0, 1, K), -2, 2); hue = r.random(K)
    A = np.array([[.115, .112, .115], [.135, .118, .108], [.090, .094, .104], [.150, .138, .128]], np.float32)[(hue * 4).astype(int)] * (1 + tone[:, None] * .2); fl = sm(.9, 1.6, noise(7, .2, 160, 900)); dk = sm(.8, 1.5, noise(8, .2, 160, 900)); c = A[kid] * (1 + .12 * g + .12 * g2)[..., None]; c = mix(c, rgb((.26, .25, .24), 1 + 0 * g), (fl * .55)[..., None]); c *= (1 - .55 * dk)[..., None]
    grit = noise(9, .3, 60, 1024); dirt = rgb((.040, .034, .027), 1 + .3 * grit); moss = sm(.4, 1.6, noise(10, 1.2, 2, 30)); dirt = mix(dirt, rgb((.028, .036, .014), 1 + .3 * grit), (moss * .6)[..., None]); c = mix(dirt, c, ins[..., None]); c *= (1 - .3 * sm(0, 2, noise(11, 1.6, 1, 20)))[..., None]
    dome = np.sqrt(np.clip(-sd, 0, .05) / .05); tilt = (r.normal(0, .035, K))[kid] * ((x % .2) - .1) * 0; prou = r.normal(0, .0022, K)[kid]; h = ins * (.010 + .0085 * dome + prou + .0007 * g2 + .00028 * g) + (1 - ins) * (.0012 * noise(12, .9, 20, 500)); save('setts', c, h, mix(.95, np.clip(.62 + .06 * g - .1 * dome, .4, .9), ins), M, 1)
def slab():
    M = 2.4; px = M / N; r = np.random.default_rng(8); x = X * px + noise(1, 1.4, 3, 60) * .0012; y = Y * px + noise(2, 1.4, 3, 60) * .0012; row = np.floor(y / .6).astype(int) % 4; w = .8; off = np.array([0, .4, .13, .53])[row]; col = np.floor((x - off) / w).astype(int) % 3; k = row * 3 + col; fxx = np.abs(((x - off) % w) - w / 2); fyy = np.abs((y % .6) - .3); sd = np.maximum(fxx - w / 2, fyy - .3) + .004; sd += np.maximum(noise(3, 1.0, 10, 250) - 1.5, 0) * .009 * sm(-.05, 0, sd); ins = sm(.001, -.003, sd)
    g = noise(5, .35, 80, 1024); g2 = noise(6, 1.3, 2, 60); riv = noise(7, .9, 10, 260); tone = r.normal(0, 1, 12)[k]; c = rgb((.165, .152, .134), (1 + .13 * tone) * (1 + .07 * g + .13 * g2)); c = mix(c, c * np.array([1.08, .96, .84], np.float32), sm(0, 1.5, noise(9, 1.5, 1, 20))[..., None]); fl = sm(1.4, 2.2, noise(10, .2, 120, 800)); c = mix(c, c * .4, (fl * .6)[..., None])
    gum = np.zeros((N, N), np.float32); 
    for i in range(34): cx, cy, q = r.random() * M, r.random() * M, r.uniform(.009, .019); d = np.hypot((X * px - cx + M / 2) % M - M / 2, (Y * px - cy + M / 2) % M - M / 2); gum = np.maximum(gum, sm(q, q * .72, d + noise(20, 1, 20, 200)[0, 0] * 0))
    c = mix(c, rgb((.035, .034, .034), 1 + 0 * g), (gum * .75)[..., None]); cr = np.abs(noise(11, 1.5, 2, 90)); crack = sm(.012, .003, cr) * sm(.9, 1.5, noise(12, 1.6, 1, 6)); c *= (1 - .7 * crack)[..., None]; c = mix(rgb((.045, .040, .033), 1 + .25 * g), c, ins[..., None])
    h = ins * (.006 + r.normal(0, .0012, 12)[k] + .00055 * riv + .00016 * g + .0011 * g2 * .5 - .002 * crack + .0008 * gum) + (1 - ins) * .0006 * noise(13, .8, 20, 500); save('slab', c, h, mix(.95, .80 + .05 * g - .22 * gum, ins), M, 1)
def plaster():
    M = 3.; g = noise(1, .5, 60, 1024); g2 = noise(2, 1.4, 2, 90); tro = noise(3, 1.0, 8, 200, ax=1, ay=2); st = noise(4, 1.0, 2, 400, ax=.12); cr = np.abs(noise(5, 1.45, 3, 160)); crack = sm(.010, .002, cr) * sm(.7, 1.4, noise(6, 1.6, 1, 8)); c = rgb((.42, .385, .33), 1 + .035 * g + .08 * g2); c *= (1 - .30 * sm(.2, 2.2, st) - .25 * sm(0, 2, noise(7, 1.7, 1, 20)))[..., None]; peel = sm(1.55, 1.75, noise(8, 1.25, 2, 160)); c = mix(c, rgb((.20, .17, .14), 1 + .2 * g), peel[..., None]); c *= (1 - .6 * crack)[..., None]; h = .0006 * tro + .00016 * g + .001 * g2 - .0022 * crack - .0022 * peel; save('plaster', c, h, .88 + .03 * g, M, 1)
def paint():
    """oil paint on wood, brushed, chipped at places; its colour comes from the thing (kept light grey here)"""
    M = 1.2; br = noise(1, .7, 6, 900, ax=.05); g = noise(2, .5, 60, 1024); g2 = noise(3, 1.4, 2, 60); cr = np.abs(noise(4, 1.2, 20, 260, ax=.12)); crack = sm(.02, .004, cr) * sm(.5, 1.5, noise(5, 1.4, 1, 20)); q_ = noise(6, .95, 14, 420, ax=.6) + .55 * noise(8, 1.3, 1, 6); chip = sm(2.75, 2.9, q_); edge = sm(2.62, 2.75, q_) - chip; c = rgb((.5, .5, .5), 1 + .03 * br + .05 * g2); c *= (1 - .22 * sm(.3, 2.2, noise(7, 1.4, 1, 60)))[..., None]; wood = rgb((.24, .185, .13), 1 + .25 * br); c = mix(c, wood, chip[..., None]); c = mix(c, c * 1.25, edge[..., None]); c *= (1 - .55 * crack)[..., None]; h = .00012 * br + .00004 * g + .0002 * g2 - .0005 * chip - .0004 * crack; save('paint', c, h, np.clip(.40 + .05 * g2 + .4 * chip + .06 * br, .2, .95), M, 1)
def wood():
    """boards, oiled long ago"""
    M = 1.8; px = M / N; r = np.random.default_rng(9); n = 15; w = M / n; k = np.floor(X * px / w).astype(int) % n; f = np.abs((X * px % w) - w / 2); sh = (r.random(n) * N).astype(int); a = noise(1, 1.0, 3, 900, ax=.035); b = noise(2, 1.3, 2, 60, ax=.16); idx = (np.arange(N)[:, None] + sh[k[0]][None, :]) % N; a = a[idx, np.arange(N)[None, :]]; b = b[idx, np.arange(N)[None, :]]; ring = np.sin(b * 7 + a * .6) * .5 + .5; t = r.normal(0, 1, n)[k]; c = rgb((.19, .105, .052), (1 + .16 * t) * (1 + .10 * a)) * (1 - .35 * ring * .6)[..., None]; wear = sm(.2, 1.6, noise(4, 1.5, 1, 40)); c = mix(c, c * 1.35 + .01, (wear * .5)[..., None]); gap = sm(w / 2 - .0022, w / 2 - .0006, f); c *= (1 - .88 * gap)[..., None]; h = .0002 * a - .0025 * gap - .0003 * sm(w / 2 - .008, w / 2, f); save('wood', c, h, np.clip(.46 + .06 * a + .16 * wear, .2, .95), M, 1)
def metal():
    """painted iron, rust coming through; light grey, coloured by the thing"""
    M = 1.; g = noise(1, .5, 60, 1024); g2 = noise(2, 1.4, 2, 80); q = noise(3, 1.2, 3, 400); ru = sm(1.25, 1.6, q); run = sm(.9, 2, noise(4, 1.0, 3, 300, ax=.1)) * .5; c = rgb((.5, .5, .5), 1 + .04 * g2 + .02 * g); rust = rgb((.145, .052, .020), 1 + .35 * g + .3 * noise(5, .8, 10, 500)); c = mix(c, rust, np.clip(ru + run * .5, 0, 1)[..., None]); c *= (1 - .2 * sm(0, 2, noise(6, 1.5, 1, 30)))[..., None]; h = .00006 * g + .00015 * g2 + .0004 * ru * (1 + .5 * g); save('metal', c, h, np.clip(.42 + .04 * g + .45 * ru + .2 * run, .1, .95), M, 1)
def tile():
    """glazed wall tiles, 15 x 7.5 cm; white, coloured by the thing"""
    M = 1.2; px = M / N; r = np.random.default_rng(4); x = X * px; y = Y * px; row = np.floor(y / .075).astype(int) % 16; off = np.where(row % 2 == 0, 0, .075); col = np.floor((x - off) / .15).astype(int) % 8; k = row * 8 + col; fxx = np.abs((x - off) % .15 - .075); fyy = np.abs(y % .075 - .0375); sd = np.maximum(fxx - .075, fyy - .0375) + .0013; ins = sm(.0004, -.0006, sd); tone = r.normal(0, 1, 128)[k]; g = noise(1, 1.2, 4, 200); c = rgb((.60, .59, .555), 1 + .025 * tone + .012 * g); cz = sm(.012, .003, np.abs(noise(2, 1.1, 40, 300))) * sm(1.2, 1.7, r.normal(0, 1, 128)[k] + 0 * g); c *= (1 - .35 * cz)[..., None]; gr = rgb((.16, .145, .12), 1 + .2 * noise(3, .6, 20, 800)); c = mix(gr, c, ins[..., None]); tx = r.normal(0, .004, 128)[k] * ((x - off) % .15 - .075) + r.normal(0, .004, 128)[k] * (y % .075 - .0375); h = ins * (.0014 + tx + .00006 * g) - .0009 * sm(-.004, 0, sd) * ins; save('tile', c, h, mix(.85, .10 + .02 * g, ins), M, 1)
def cloth():
    M = .5; px = M / N; wv = np.sin(X * 2 * np.pi / 8) * np.sin(Y * 2 * np.pi / 8); g = noise(1, .8, 4, 700, ax=.2) + noise(2, .8, 4, 700, ay=.2); c = rgb((.5, .5, .5), 1 + .10 * wv + .06 * g); save('cloth', c, .0002 * wv + .00005 * g, .92 + .02 * g, M, 1)
def grime():
    """dirt for everything: r soot and damp in clouds, g what ran down, b fine spots"""
    a = sm(-1.4, 2.2, noise(1, 1.5, 1, 200)); b = sm(.0, 2.6, noise(2, 1.0, 2, 700, ax=.07) + .5 * noise(3, 1.4, 1, 20)); c = sm(1.2, 2.4, noise(4, .7, 20, 700)); Image.fromarray((np.dstack([a, b, c]) * 255).astype(np.uint8)).save(f'{OUT}/grime.png')
ALL = dict(brick=brick, setts=setts, slab=slab, plaster=plaster, paint=paint, wood=wood, metal=metal, tile=tile, cloth=cloth, grime=grime)
def go(n): ALL[n](); return n
if __name__ == '__main__':
    with ProcessPoolExecutor(4) as p:
        for n in p.map(go, sys.argv[1:] or ALL): print(n)
