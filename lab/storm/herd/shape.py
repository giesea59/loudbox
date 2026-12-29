"""the measures of bull and calf: warp(kind, P) carries every point of the cow's own measure over; BONES where its joints are (left side; the right is the mirror)"""
import numpy as np
from body import ss, spline, COW, frame
hx, hy = np.cos(COW['head_a']), np.sin(COW['head_a'])
def headpt(x, t, v): return (x, COW['head_o'][1] + t * hx - v * hy, COW['head_o'][2] + t * hy + v * hx)
#        name        parent  joint
BONES = [('hips', -1, (0, -.35, 1.12)), ('chest', 0, (0, .02, 1.12)), ('neck', 1, (0, .60, 1.04)), ('neck2', 2, (0, .85, 1.205)), ('head', 3, headpt(0, .015, -.080)), ('jaw', 4, headpt(0, .110, -.150)),
         ('fore', 1, (.170, .50, .95)), ('knee', 6, (.161, .505, .435)), ('foot', 7, (.161, .505, .138)), ('foreR', 1, 6), ('kneeR', 9, 7), ('footR', 10, 8),
         ('hip', 0, (.165, -.56, 1.06)), ('stifle', 12, (.180, -.47, .800)), ('hock', 13, (.154, -.770, .510)), ('foot2', 14, (.154, -.745, .140)), ('hipR', 0, 12), ('stifleR', 16, 13), ('hockR', 17, 14), ('foot2R', 18, 15),
         ('tail', 0, (0, -.80, 1.285)), ('tail2', 20, (0, -.905, 1.06)), ('tail3', 21, (0, -.91, .80)), ('ear', 4, headpt(.100, .030, -.086)), ('earR', 4, 23)]
def joints():
    J = []
    for n, p, j in BONES: J.append(np.array(j, float) if not isinstance(j, int) else np.array(BONES[j][2], float) * (-1, 1, 1))
    return np.array(J)
def warp(kind, P):
    """P: points (n, 3) of the cow's measure"""
    if kind == 'cow': return P.copy()
    x, y, z = P.T.copy(); sx = np.sign(x) + (x == 0); x = np.abs(x)
    zone = np.maximum(np.maximum(ss(.20, .13, np.abs(y - .50)), ss(.22, .14, np.abs(y + .70))), ss(.52, .47, z)) * ss(.03, .10, x)   # where a leg is and no belly
    if kind == 'calf':
        # head and neck by themselves: a big head on a thin short neck
        k = ss(.50, .98, y + (z - 1.1) * .4) * ss(.72, .95, z); leg = ss(.80, .55, z) * zone
        Z = spline([0, .10, .30, .43, .56, .70, .95, 1.20, 1.36, 1.6], [0, .100, .320, .455, .605, .738, .915, 1.115, 1.235, 1.435], z); cx = .150; X = (cx * .72 + (x - .160) * 1.12) * leg + x * .735 * (1 - leg); cy = np.where(y > 0, .505, -.75 + .10 * ss(.2, .8, z)); Y = (cy * .85 + (y - cy) * 1.05) * leg + y * .85 * (1 - leg)
        # the head is turned about the poll and grows; its nose is short
        o, a = COW['head_o'], COW['head_a']; t, u, v = frame(o, a)(x, y, z); hk = ss(-.13, .07, t) * k * ss(-.46, -.27, v); tt = np.where(t > .10, .10 + (t - .10) * .80, t) * 1.00; vv = v * .98; uu = x * (1.03 - .10 * ss(.2, .4, t)); base = np.array([.85 * o[1] - .030, 1.275]); hY = base[0] + tt * np.cos(a) - vv * np.sin(a); hZ = base[1] + tt * np.sin(a) + vv * np.cos(a)
        # what lies between: along the neck
        X = X * (1 - hk) + uu * hk; Y = Y * (1 - hk) + hY * hk; Z = Z * (1 - hk) + hZ * hk; s = .635
    else:
        front = ss(-.15, .55, y); leg = ss(.80, .50, z) * zone; X = x * (1 + .17 * front - .02 * (1 - front)); X = X * (1 - leg) + (x * 1.04 + (x - .16) * .14) * leg; Z = np.where(z > .60, z + .015 * ss(.6, 1.2, z), z); Z = np.where(z < .9, Z - .035 * np.exp(-((z - .56) / .13)**2) * (1 - leg * 0), Z); Z = np.where(Z < .62, Z * .93, Z - .0434); Y = y * 1.03
        o, a = COW['head_o'], COW['head_a']; t, u, v = frame(o, a)(x, y, z); hk = ss(-.06, .06, t) * ss(-.46, -.27, v) * ss(.72, .95, z) * ss(.8, 1.0, y); X = X * (1 + .22 * hk); v = -.055 + (v + .055) * 1.17; tt = np.where(t > .1, .1 + (t - .1) * .88, t) * 1.05; Y = Y * (1 - hk) + hk * 1.03 * (o[1] + tt * np.cos(a) - v * np.sin(a)); Z = Z * (1 - hk) + hk * (.015 - .0434 + o[2] + tt * np.sin(a) + v * np.cos(a)); s = 1.17
    return np.stack([X * sx * s, Y * s, Z * s], 1)
