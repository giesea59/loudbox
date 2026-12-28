"""What was painted on the bricks of Crown Street long ago, and the plates that name it: 1024 more rows under pics2.png (python pics4.py after pics3.py; SEND=1 writes the sheet for the app).
   The painted ones lie in the wall itself: export.py names their places (PAINT here), roam-draw.js lets brick, joints and weather through them."""
import os, sys, json, math, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from fonts import font
H = os.path.dirname(os.path.abspath(__file__)); APP = os.environ.get('LOUDBOX', '../../') + 'town/roam/'; W, H0, H1 = 4096, 2048, 3072
# where: x0, z0, x1, z1 on the wall at y, which way it looks (1: seen from the south), its picture, how much is left
PAINT = [dict(p=[24.20, 1.00, 27.40, 4.80], y=-9.70, s=1, c='w_cocoa', k=.92), dict(p=[24.20, 1.00, 27.40, 4.80], y=-19.30, s=-1, c='w_paper', k=.88), dict(p=[16.15, 3.52, 22.35, 4.66], y=-8.60, s=1, c='w_ice', k=.80), dict(p=[3.55, 3.86, 7.75, 4.62], y=-8.60, s=1, c='w_rooms', k=.66)]
def text(d, xy, s, f, fill, track=0):
    w = sum(f.getlength(c) + track for c in s) - track; x = xy[0] - w / 2
    for c in s: d.text((x, xy[1]), c, font=f, fill=fill, anchor='lm'); x += f.getlength(c) + track
def fit(s, name, px, wide, track=0):
    f = font(name, px)
    while sum(f.getlength(c) + track for c in s) - track > wide and px > 8: px -= 1; f = font(name, px)
    return f
def brushed(im, seed):   # a brush went along it; the sign painter's second coat didn't reach everywhere
    r = np.random.default_rng(seed); a = np.asarray(im, np.float32); h, w = a.shape[:2]; n = np.asarray(Image.fromarray((r.random((h // 3, w // 90 + 2)) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), np.float32) / 255 - .5; m = np.asarray(Image.fromarray((r.random((h // 70 + 2, w // 70 + 2)) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), np.float32) / 255 - .5; return Image.fromarray(np.clip(a * (1 + .16 * n + .24 * m)[..., None], 0, 255).astype(np.uint8))
CREAM, NAVY, RED, OCH = (232, 218, 184), (38, 52, 78), (164, 46, 36), (214, 158, 70)
def cocoa():
    w, h = 860, 1020; im = Image.new('RGB', (w, h), NAVY); d = ImageDraw.Draw(im); d.rectangle([22, 22, w - 23, h - 23], outline=CREAM, width=9); text(d, (w / 2, 112), 'LULLABY', fit('LULLABY', 'Caladea:bold', 170, w * .84, 6), CREAM, 6); text(d, (w / 2, 226), 'COCOA', fit('COCOA', 'Inter Display:black', 118, w * .7, 22), OCH, 22)
    cx, cy = w / 2, 610; d.ellipse([cx - 236, cy - 268, cx + 236, cy + 204], fill=OCH); d.ellipse([cx - 142, cy - 300, cx + 268, cy + 110], fill=NAVY); d.pieslice([cx - 178, cy - 170, cx + 146, cy + 210], 0, 180, fill=CREAM); d.rectangle([cx - 178, cy - 34, cx + 146, cy + 22], fill=CREAM); d.arc([cx + 96, cy - 24, cx + 232, cy + 106], -100, 112, fill=CREAM, width=28); d.ellipse([cx - 178, cy - 66, cx + 146, cy - 4], fill=CREAM); d.ellipse([cx - 154, cy - 56, cx + 122, cy - 14], fill=(110, 58, 36)); d.ellipse([cx - 236, cy + 176, cx + 204, cy + 232], fill=CREAM)
    for k in (-70, -10, 50): d.line([(cx + k + 17 * math.sin(t * .055 + k), cy - 74 - t) for t in range(0, 120, 4)], fill=CREAM, width=12, joint='curve')
    text(d, (w / 2, 896), 'for those who cannot,', fit('for those who cannot,', 'Caladea:italic', 66, w * .84), CREAM); text(d, (w / 2, 958), 'and those who will not', fit('and those who will not', 'Caladea:italic', 66, w * .84), CREAM); return brushed(im, 1)
def paper():
    w, h = 860, 1020; im = Image.new('RGB', (w, h), CREAM); d = ImageDraw.Draw(im); d.rectangle([0, 0, w, 250], fill=RED); text(d, (w / 2, 84), 'READ THE', fit('READ THE', 'Inter:bold', 70, w * .6, 14), CREAM, 14); text(d, (w / 2, 178), 'Evening Lamp', fit('Evening Lamp', 'Caladea:bold', 150, w * .90), CREAM)
    cx, cy = w / 2, 560; [d.polygon([(cx + 120 * math.cos(a), cy - 60 + 120 * math.sin(a)), (cx + 640 * math.cos(a - .05), cy - 60 + 640 * math.sin(a - .05)), (cx + 640 * math.cos(a + .05), cy - 60 + 640 * math.sin(a + .05))], fill=(236, 196, 116)) for a in np.arange(0, 6.28, .2618)]; d.rectangle([0, 0, w, 250], fill=RED); text(d, (w / 2, 84), 'READ THE', fit('READ THE', 'Inter:bold', 70, w * .6, 14), CREAM, 14); text(d, (w / 2, 178), 'Evening Lamp', fit('Evening Lamp', 'Caladea:bold', 150, w * .90), CREAM)
    d.ellipse([cx - 112, cy - 190, cx + 112, cy + 34], fill=OCH); d.polygon([(cx - 62, cy + 10), (cx + 62, cy + 10), (cx + 44, cy + 84), (cx - 44, cy + 84)], fill=OCH); [d.rounded_rectangle([cx - 46, cy + 88 + j * 26, cx + 46, cy + 107 + j * 26], 9, fill=NAVY) for j in range(3)]; d.line([(cx - 34, cy + 72), (cx - 40, cy - 60), (cx - 14, cy - 24), (cx + 10, cy - 60), (cx + 36, cy - 26), (cx + 34, cy + 72)], fill=RED, width=9, joint='curve')
    d.rectangle([0, 800, w, h], fill=NAVY); text(d, (w / 2, 866), 'ALL OF YESTERDAY', fit('ALL OF YESTERDAY', 'Inter Display:black', 90, w * .86, 3), CREAM, 3); text(d, (w / 2, 956), 'before it is tomorrow', fit('before it is tomorrow', 'Caladea:italic', 80, w * .84), OCH); return brushed(im, 2)
def ice():
    w, h = 2300, 424; im = Image.new('RGB', (w, h), CREAM); d = ImageDraw.Draw(im); d.rectangle([0, 0, w, 26], fill=NAVY); d.rectangle([0, h - 27, w, h], fill=NAVY); text(d, (w / 2, 164), 'HARBOUR ICE & COAL', fit('HARBOUR ICE & COAL', 'Inter Display:black', 250, w * .93, 10), NAVY, 10); text(d, (w / 2, 318), 'UP THE STAIRS BEFORE YOU ARE', fit('UP THE STAIRS BEFORE YOU ARE', 'Inter:bold', 100, w * .80, 16), RED, 16); return brushed(im, 3)
def rooms():
    w, h = 1700, 308; im = Image.new('RGB', (w, h), (62, 84, 66)); d = ImageDraw.Draw(im); d.rectangle([14, 14, w - 15, h - 15], outline=CREAM, width=7); text(d, (w / 2, 112), 'CROWN HOTEL', fit('CROWN HOTEL', 'Caladea:bold', 180, w * .84, 20), CREAM, 20); text(d, (w / 2, 236), 'ROOMS BY THE NIGHT OR THE LIFE', fit('ROOMS BY THE NIGHT OR THE LIFE', 'Inter:bold', 72, w * .82, 8), OCH, 8); return brushed(im, 4)
def plate(s, w, h, bg=(24, 40, 78), fg=(240, 236, 224)):   # enamel, its rim chipped at the screws
    im = Image.new('RGB', (w, h), bg); d = ImageDraw.Draw(im); d.rounded_rectangle([9, 9, w - 10, h - 10], 16, outline=fg, width=6); text(d, (w / 2, h / 2 + 1), s, fit(s, 'Inter Display:extrabold', int(h * .56), w * .84, 6), fg, 6); r = np.random.default_rng(len(s))
    for x, y in ((26, 26), (w - 27, 26), (26, h - 27), (w - 27, h - 27)): k = r.uniform(7, 13); d.ellipse([x - k, y - k * .8, x + k * 1.2, y + k], fill=(66, 38, 26)); d.ellipse([x - 5, y - 5, x + 5, y + 5], fill=(120, 116, 108))
    return im
if __name__ == '__main__':
    B = json.load(open(H + '/tex/pics2.json')); old = Image.open(H + '/tex/pics2.png').convert('RGB'); assert old.size == (W, H0), ('already done? run pics3.py first', old.size); im = Image.new('RGB', (W, H1), (90, 88, 82)); im.paste(old, (0, 0)); C = {k: [a, (b * H0 + H1 - H0) / H1, c, (d * H0 + H1 - H0) / H1] for k, (a, b, c, d) in B.items()}
    for n, q, x, y in (('w_cocoa', cocoa(), 2, 2), ('w_paper', paper(), 868, 2), ('w_ice', ice(), 1734, 2), ('w_rooms', rooms(), 1734, 432), ('n_crown', plate('CROWN STREET', 620, 128), 3440, 432), ('n_lane', plate('LANTERN LANE', 620, 128), 3440, 566), ('n_coal', plate('MIND THE CAT', 420, 120, (232, 222, 196), (34, 34, 40)), 1734, 746)):
        y += H0; e = q.resize((q.width + 4, q.height + 4)); e.paste(q, (2, 2)); im.paste(e, (x - 2, y - 2)); C[n] = [(x + .5) / W, 1 - (y + q.height - .5) / H1, (x + q.width - .5) / W, 1 - (y + .5) / H1]
    im.save(H + '/tex/pics2.png'); json.dump(C, open(H + '/tex/pics2.json', 'w')); print(im.size, len(C))
    if os.environ.get('SEND'): im.save(APP + 'street-pics.webp', quality=88, method=6); print('sent', os.path.getsize(APP + 'street-pics.webp') / 1e6)
