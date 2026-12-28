"""python sign.py <app folder>  -> town/signs/lane-<view>.webp: the lane's name over its roofs in the painted town, at rest | lit, twice the picture's size, see-through"""
import sys, math, numpy as np; from PIL import Image, ImageDraw, ImageFilter, ImageFont; import subprocess
A = sys.argv[1] + '/town/'; K, S = 2, 4   # K: what the town asks for; S: drawn that much larger again
def font(px): f = subprocess.run(['fc-match', '-f', '%{file}', 'DejaVu Sans Condensed:bold'], capture_output=True, text=True).stdout; return ImageFont.truetype(f, px)
W, H = 1760, 330
def face(lit):
    """the sign from the front: an iron frame on legs, letters with bulbs in them, an arrow that runs down to the lane"""
    base = Image.new('RGBA', (W, H + 130), (0, 0, 0, 0)); d = ImageDraw.Draw(base); iron = (26, 21, 19, 255)
    for x in range(60, W, 205): d.line([(x, 250), (x, H + 128)], fill=iron, width=13); d.line([(x, H + 120), (x + 205, 262)], fill=iron, width=7) if x + 205 < W else None
    for y in (22, 262): d.line([(20, y), (W - 20, y)], fill=iron, width=13)
    f = font(236); t = 'LANTERN LANE'; w = [f.getlength(c) for c in t]; k = (W - 70 - sum(w)) / (len(t) - 1); x = 35; body = Image.new('L', base.size, 0); b = ImageDraw.Draw(body); at = []
    for c, q in zip(t, w): b.text((x, 142), c, font=f, fill=255, anchor='lm'); at.append((x, q)); x += q + k
    red = Image.new('RGBA', base.size, (118, 26, 12, 255)); base.paste(red, (7, 9), body.point(lambda v: v)); face_ = Image.new('RGBA', base.size, (150, 42, 16, 255) if not lit else (232, 96, 30, 255)); base.paste(face_, (0, 0), body)
    # bulbs along the middle of every stroke: where the letter is thickest
    m = np.asarray(body.resize((W // 4, (H + 130) // 4), Image.BILINEAR)).astype(float) / 255; g = m.copy()
    for _ in range(3): g = np.asarray(Image.fromarray((g * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3))).astype(float) / 255
    ys, xs = np.nonzero(g > .5); P = []; R = np.random.default_rng(3)
    for i in R.permutation(len(xs)):
        p = (xs[i] * 4 + 2, ys[i] * 4 + 2)
        if all((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 > 27 ** 2 for q in P): P.append(p)
    glow = Image.new('RGBA', base.size, (0, 0, 0, 0)); e = ImageDraw.Draw(glow)
    for x, y in P: r = 10 if lit else 8; e.ellipse([x - r, y - r, x + r, y + r], fill=(255, 246, 214, 255) if lit else (255, 205, 128, 255))
    base.alpha_composite(glow); return base, body
def warp(im, q, size):   # the sign's corners onto four places of the picture
    w, h = im.size; src = [(0, 0), (w, 0), (w, h), (0, h)]; M = []; B = []
    for (X, Y), (x, y) in zip(q, src): M += [[X, Y, 1, 0, 0, 0, -x * X, -x * Y], [0, 0, 0, X, Y, 1, -y * X, -y * Y]]; B += [x, y]
    c = np.linalg.solve(np.array(M, float), np.array(B, float)); return im.transform(size, Image.PERSPECTIVE, c, Image.BICUBIC)
def make(view, box, quad):
    x, y, w, h = box; out = []
    for lit in (0, 1):
        im, body = face(lit); pr = lambda a: np.asarray(a).astype(float)
        a = pr(im).copy(); a[..., :3] *= a[..., 3:] / 255; q = [((X - x) * K * S, (Y - y) * K * S) for X, Y in quad]; big = warp(Image.fromarray(a.astype(np.uint8)), q, (w * K * S, h * K * S)).resize((w * K, h * K), Image.LANCZOS); lay = pr(big); halo = pr(warp(body, q, (w * K * S, h * K * S)).resize((w * K, h * K), Image.LANCZOS))
        al = lay[..., 3] / 255; c = lay[..., :3] / np.maximum(al, 1e-3)[..., None]; g1 = pr(Image.fromarray(halo.astype(np.uint8)).filter(ImageFilter.GaussianBlur(4 * K))) / 255; g2 = pr(Image.fromarray(halo.astype(np.uint8)).filter(ImageFilter.GaussianBlur(11 * K))) / 255; g = np.clip((g1 * .55 + g2 * .55) * (1.15 if lit else .5), 0, .85); ed = np.minimum.reduce([np.arange(h * K)[:, None] * np.ones(w * K), np.arange(h * K)[::-1, None] * np.ones(w * K), np.arange(w * K) * np.ones((h * K, 1)), np.arange(w * K)[::-1] * np.ones((h * K, 1))]) / (12. * K); g *= np.clip(ed, 0, 1)
        A_ = al + g * (1 - al); rgb = (c * al[..., None] + np.array([255, 132, 48.]) * (g * (1 - al))[..., None]) / np.maximum(A_, 1e-3)[..., None]; out.append(np.dstack([np.clip(rgb, 0, 255), A_ * 255]).round().astype(np.uint8))
    im = Image.fromarray(np.concatenate(out, 1)); im.save(f'{A}signs/lane-{view}.webp', quality=92, method=6); return im
B = {'1-town': ((452, 976, 270, 122), [(492, 1018), (684, 1000), (684, 1060), (492, 1086)]), 'near-oldtown': ((240, 330, 330, 170), [(290, 384), (513, 376), (513, 440), (290, 453)])}
if __name__ == '__main__':
    for v, (b, q) in B.items():
        im = make(v, b, q); p = Image.open(A + v + '.webp').convert('RGB'); c = p.crop((b[0] - 160, b[1] - 120, b[0] + b[2] + 160, b[1] + b[3] + 160)); c = c.resize((c.size[0] * K, c.size[1] * K), Image.LANCZOS); n = im.size[0] // 2; c.paste(im.crop((n, 0, 2 * n, im.size[1])).convert('RGB'), (160 * K, 120 * K), im.crop((n, 0, 2 * n, im.size[1])).split()[3]); c.save(f'/tmp/sign-{v}.jpg')
