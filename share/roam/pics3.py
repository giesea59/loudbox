"""What is printed and painted in Crown Street, second edition: pics2.png (4096 x 2048) and pics2.json. The shop signs of pics2.py stay as they were painted (they come out of the shipped street-pics.webp);
   new in the free room under them: the cinema's three marquee boards, its films large enough to read, the tram's boards, map, notices and numbers, book covers, a globe, house numbers."""
import os, json, math, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from fonts import font
H = os.path.dirname(os.path.abspath(__file__)); APP = os.environ.get('LOUDBOX', '../../') + 'town/roam/'
def nz(w, h, k, amp, seed=0): r = np.random.default_rng(seed); a = Image.fromarray((r.random((max(2, h // k), max(2, w // k))) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC); return (np.asarray(a, np.float32) / 255 - .5) * 2 * amp
def age(im, seed, dirt=.18, scratch=.0, fade=.06):
    a = np.asarray(im.convert('RGB'), np.float32) / 255; h, w = a.shape[:2]; k = 1 + nz(w, h, 90, dirt * .5, seed) + nz(w, h, 17, dirt * .3, seed + 1) + nz(w, h, 2, .04, seed + 2); a = a * k[..., None]; a = a * (1 - fade) + fade * .55
    if scratch: m = np.clip((nz(w, h, 9, 1, seed + 3) + nz(w, h, 3, .8, seed + 4) - (1.45 - scratch)) * 6, 0, 1)[..., None]; a = a * (1 - m) + m * np.array([.30, .22, .15])
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
def text(d, xy, s, f, fill, track=0, anchor='mm'):
    w = sum(f.getlength(c) + track for c in s) - track; x = xy[0] - (w / 2 if anchor[0] == 'm' else w if anchor[0] == 'r' else 0)
    for c in s: d.text((x, xy[1]), c, font=f, fill=fill, anchor='l' + anchor[1]); x += f.getlength(c) + track
def fit(s, name, px, wide, track=0):   # as large as it may be
    f = font(name, px)
    while sum(f.getlength(c) + track for c in s) - track > wide and px > 8: px -= 1; f = font(name, px)
    return f
# ---------------------------------------------------------------- what was there
old = Image.open(H + '/tex/pics2-old.png').convert('RGB') if os.path.exists(H + '/tex/pics2-old.png') else Image.open(APP + 'street-pics.webp').convert('RGB'); sheet = Image.new('RGB', (4096, 2048), (90, 88, 84)); sheet.paste(old.crop((0, 0, 4096, 1258)), (0, 0)); cells = {}; cur = [0, 0, 0]
for n, w, h in [(f'f_{k}', 1360, 200) for k in ('thread', 'oven', 'books', 'noodle', 'fern', 'iron')] + [(f'o{i}', 300, 440) for i in range(4)] + [('marquee', 1000, 230), ('dest', 360, 100), ('stop', 200, 260), ('map_', 420, 200), ('tel', 150, 60), ('s9', 250, 250), ('p_swap', 250, 250), ('p_cat', 250, 250), ('white', 32, 32)]:
    w += 4; h += 4
    if cur[0] + w > 4096: cur[0] = 0; cur[1] += cur[2]; cur[2] = 0
    x, y = cur[0], cur[1]; cur[0] += w; cur[2] = max(cur[2], h); cells[n] = [(x + 2.5) / 4096, 1 - (y + h - 2.5) / 2048, (x + w - 2.5) / 4096, 1 - (y + 2.5) / 2048]
sheet.paste((90, 88, 84), (294, 852, 4096, 1258)); [cells.pop(k) for k in ('o0', 'o1', 'o2', 'o3', 'map_', 'marquee', 'dest')]; sheet.paste((90, 88, 84), (0, 408, 1216 + 1004 + 364, 852)); sheet.paste((90, 88, 84), (1216 + 1004 + 364 + 204, 408, 1216 + 1004 + 364 + 204 + 424, 852))
FREE = [[0, 1262, 1938, 786], [1938, 1262, 2158, 786], [294, 856, 3800, 402], [0, 410, 2580, 440], [2792, 410, 420, 440], [3216, 480, 146, 370], [3368, 670, 500, 180], [3876, 410, 218, 440]]
def put(name, im, big=1):
    """into the free place it fills best"""
    if big > 1: im = im.resize((im.width // big, im.height // big), Image.LANCZOS)
    im = im.convert('RGB'); w, h = im.width + 4, im.height + 4; F = [f for f in FREE if f[2] >= w and f[3] >= h]; assert F, ('no room for', name, w, h); f = min(F, key=lambda f: min(f[2] - w, f[3] - h)); FREE.remove(f); x, y, a, b = f; c = a - w > b - h   # cut the long way
    FREE.extend(q for q in ([x + w, y, a - w, b if c else h], [x, y + h, w if c else a, b - h]) if min(q[2:]) > 30)
    q = im.resize((w, h)); q.paste(im, (2, 2)); sheet.paste(q, (x, y)); cells[name] = [(x + 2.5) / 4096, 1 - (y + h - 2.5) / 2048, (x + w - 2.5) / 4096, 1 - (y + 2.5) / 2048]
# ---------------------------------------------------------------- four films
S = 2; W0, H0 = 480 * S, 704 * S; K = W0 / 300.
def P(*q): return [v * K for v in q]
def sky(h0, h1, stops):   # a sky that changes from above to below
    y = np.linspace(0, 1, H0)[:, None]; a = np.stack([np.interp(y[:, 0], [s[0] for s in stops], [s[1][c] for s in stops]) for c in range(3)], 1)[:, None].repeat(W0, 1); return Image.fromarray(a.astype(np.uint8))
def soft(im, xy, r, col, k): g = Image.new('L', im.size, 0); ImageDraw.Draw(g).ellipse([(xy[0] - r) * K, (xy[1] - r) * K, (xy[0] + r) * K, (xy[1] + r) * K], fill=int(255 * k)); g = g.filter(ImageFilter.GaussianBlur(r * K * .45)); im.paste(Image.new('RGB', im.size, col), (0, 0), g)
def film(i):
    r = np.random.default_rng(40 + i); C = lambda s, f, px, y, c, t=0: text(d, (W0 / 2, y * K), s, fit(s, f, int(px * K), W0 * .90, t * K), c, t * K)
    if i == 0:
        im = sky(0, 1, [(0, (22, 28, 62)), (.45, (74, 48, 86)), (.70, (196, 96, 70)), (1, (232, 150, 88))]); soft(im, (150, 178), 84, (255, 214, 150), .55); d = ImageDraw.Draw(im); [d.ellipse(P(x - q, y - q, x + q, y + q), fill=(236, 226, 206)) for x, y, q in zip(r.uniform(6, 294, 60), r.uniform(110, 250, 60), r.uniform(.4, 1.1, 60))]; d.ellipse(P(92, 120, 208, 236), fill=(250, 222, 164)); [d.ellipse(P(x - q, y - q, x + q, y + q), fill=(238, 204, 142)) for x, y, q in ((128, 160, 13), (166, 196, 18), (172, 150, 8), (120, 200, 7))]
        for z, col, amp, y0 in ((0, (64, 40, 70), 40, 292), (1, (38, 26, 50), 30, 322), (2, (14, 13, 22), 18, 356)): xs = np.linspace(0, 300, 60); d.polygon([*P(0, 440)] + [v for x in xs for v in P(x, y0 - amp * (math.sin(x * .021 + z * 2.1) * .6 + math.sin(x * .053 + z) * .4))] + [*P(300, 440)], fill=col)
        d.line(P(0, 330, 300, 318), fill=(12, 12, 18), width=int(1.4 * K)); d.rounded_rectangle(P(100, 306, 204, 348), 6 * K, fill=(16, 15, 24)); d.rounded_rectangle(P(106, 299, 198, 312), 5 * K, fill=(16, 15, 24)); d.line(P(150, 300, 164, 284, 150, 272, 176, 272), fill=(16, 15, 24), width=int(1.6 * K)); d.line(P(0, 272, 300, 272), fill=(16, 15, 24), width=int(1 * K))
        [d.rectangle(P(108 + j * 13.2, 313, 118 + j * 13.2, 328), fill=(255, 208, 118)) for j in range(7)]; d.rectangle(P(100, 334, 204, 336.4), fill=(196, 60, 44)); [d.ellipse(P(x - 6, 342, x + 6, 354), fill=(10, 10, 16)) for x in (122, 136, 168, 182)]; [d.ellipse(P(136 + j * 13.2, 315.5, 140 + j * 13.2, 319.5), fill=(40, 24, 24)) or d.rectangle(P(135 + j * 13.2, 320, 141 + j * 13.2, 328), fill=(40, 24, 24)) for j in (0, 3)]
        C('THE LAST', 'Inter Display:black', 41, 40, (250, 238, 214)); C('TRAM HOME', 'Inter Display:black', 41, 80, (250, 238, 214)); C('it does not stop where it says', 'Caladea:italic', 19, 388, (246, 226, 200)); C('A LONG WAY ROUND PICTURE', 'Inter:bold', 9.5, 418, (206, 160, 140), 2)
    elif i == 1:
        im = Image.new('RGB', (W0, H0), (190, 42, 32)); d = ImageDraw.Draw(im); [d.polygon(P(150, 236) + P(150 + 420 * math.cos(a), 236 + 420 * math.sin(a)) + P(150 + 420 * math.cos(a + .131), 236 + 420 * math.sin(a + .131)), fill=(224, 84, 48)) for a in np.arange(0, 6.28, .2618)]
        d.polygon(P(142, 300, 158, 300, 172, 440, 128, 440), fill=(26, 18, 18)); [d.line(P(150, 330 + j * 16, 150 + s * (46 + j * 9), 296 + j * 22), fill=(26, 18, 18), width=int(4 * K)) for j in range(4) for s in (-1, 1)]; d.ellipse(P(78, 146, 222, 306), fill=(26, 18, 20)); d.ellipse(P(144, 126, 156, 156), fill=(26, 18, 20)); d.polygon(P(154, 138, 190, 118, 198, 136), fill=(40, 96, 54))
        for x in (122, 178): d.ellipse(P(x - 23, 188, x + 23, 236), fill=(250, 242, 222)); d.ellipse(P(x - 9, 204, x + 9, 224), fill=(26, 18, 20)); d.ellipse(P(x - 5, 207, x, 212), fill=(250, 242, 222))
        d.arc(P(118, 236, 182, 280), 20, 160, fill=(250, 242, 222), width=int(3 * K)); C('MIDNIGHT', 'Inter Display:black', 50, 46, (252, 238, 204)); C('AT THE ORCHARD', 'Inter:bold', 23, 88, (252, 238, 204), 1); d.rectangle(P(0, 384, 300, 440), fill=(26, 18, 20)); C('DO NOT PICK THE LAST ONE', 'Inter:bold', 16, 405, (252, 238, 204), 1); C('ALL WEEK   DOORS AT ELEVEN', 'Inter:bold', 9.5, 425, (224, 120, 80), 1.6)
    elif i == 2:
        im = Image.new('RGB', (W0, H0), (226, 212, 178)); d = ImageDraw.Draw(im); [d.ellipse(P(150 - q, 262 - q * .40, 150 + q, 262 + q * .40), outline=(28, 92, 104), width=int((2.2 + q * .016) * K)) for q in np.arange(24, 250, 15.5)]; d.polygon(P(150, 232, 460, 130, 460, 196), fill=(244, 226, 160)); d.polygon(P(150, 232, -160, 130, -160, 196), fill=(244, 226, 160)); d.polygon(P(126, 276, 174, 276, 162, 178, 138, 178), fill=(188, 58, 40)); [d.polygon(P(126 + j * 6.2 * .5 + 0, 276 - j * 33 + 0, 174 - j * 3.1, 276 - j * 33, 174 - j * 3.1 - 1.6, 260 - j * 33, 126 + j * 3.1 + 1.6, 260 - j * 33), fill=(240, 230, 206)) for j in range(3)]
        d.rectangle(P(134, 170, 166, 179), fill=(30, 34, 40)); d.rectangle(P(140, 150, 160, 170), fill=(252, 220, 128)); d.polygon(P(134, 151, 166, 151, 150, 134), fill=(30, 34, 40)); d.ellipse(P(108, 268, 192, 292), fill=(44, 52, 56)); d.polygon(P(58, 306, 96, 306, 88, 318, 66, 318), fill=(30, 34, 40)); d.polygon(P(76, 304, 76, 276, 94, 300), fill=(240, 232, 212)); C('A SMALL', 'Caladea:bold', 44, 42, (24, 58, 70)); C('LIGHTHOUSE', 'Caladea:bold', 44, 86, (24, 58, 70)); C('a love story with fog', 'Caladea:italic', 23, 380, (70, 54, 40)); C('IN SEA GREEN AND RED', 'Inter:bold', 9.5, 412, (28, 92, 104), 2)
    else:
        im = sky(0, 1, [(0, (14, 18, 30)), (.6, (34, 36, 62)), (1, (74, 46, 62))]); d = ImageDraw.Draw(im); 
        for z, col, n, a, b in ((0, (40, 46, 72), 13, 130, 220), (1, (26, 31, 50), 10, 90, 170), (2, (14, 17, 28), 7, 50, 110)):
            x = -6
            while x < 300:
                w = r.uniform(300 / n * .8, 300 / n * 1.35); y = 372 - r.uniform(a, b); d.rectangle(P(x, y, x + w, 372), fill=col)
                if r.random() < .4: d.line(P(x + w * .5, y, x + w * .5, y - r.uniform(8, 24)), fill=col, width=int(1.4 * K))
                [d.rectangle(P(x + 4 + u * 7, y + 6 + v * 10, x + 7.6 + u * 7, y + 11.4 + v * 10), fill=[(255, 206, 104), (246, 172, 82), (255, 232, 170)][int(r.integers(3))]) for u in range(int((w - 7) // 7)) for v in range(int((372 - y - 10) // 10)) if r.random() < (.16, .34, .55)[z]]; x += w + r.uniform(0, 2)
        d.rectangle(P(0, 370, 300, 440), fill=(10, 11, 17)); d.ellipse(P(214, 108, 246, 140), fill=(246, 236, 210)); d.ellipse(P(205, 103, 237, 135), fill=(20, 24, 40)); C('EVERYONE', 'Inter Display:black', 46, 46, (246, 206, 92)); C('IS AWAKE', 'Inter Display:black', 46, 91, (246, 206, 92)); C('A CITY. ONE NIGHT. NO SUGAR.', 'Inter:bold', 15, 398, (212, 206, 194), .5); C('WITH EVERYBODY AS THEMSELVES', 'Inter:bold', 9.5, 420, (150, 140, 134), 1.4)
    put(f'm{i}', age(im, 70 + i, .08, .06, .02), S)
for i in range(4): film(i)
# ---------------------------------------------------------------- the cinema's boards: letters hung on rails, by hand
def marquee(name, w, rows, seed, px=62, h=270):
    im = Image.new('RGB', (w * 2, h * 2), (240, 233, 212)); d = ImageDraw.Draw(im); n = len(rows); r = np.random.default_rng(seed); a = np.asarray(im, np.float32).copy(); x = np.arange(w * 2) / (w * 2); y = np.arange(h * 2)[:, None] / (h * 2); a *= (.93 + .07 * np.cos(x * 2 * math.pi * round(w / 300)) - .05 * np.abs(y - .5) * 2)[..., None]; im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im)
    for k in range(1, round(w / 300)): d.line([w * 2 * k / round(w / 300), 0, w * 2 * k / round(w / 300), h * 2], fill=(212, 203, 180), width=3)
    for i, (s, c, big) in enumerate(rows):
        y0 = h * 2 * (i + .5) / n; [d.line([0, y0 + q * h * .84 / n, w * 2, y0 + q * h * .84 / n], fill=(160, 150, 128), width=5) for q in (-1, 1)]; [d.line([0, y0 + q * h * .84 / n + 5, w * 2, y0 + q * h * .84 / n + 5], fill=(250, 246, 232), width=2) for q in (-1, 1)]; f = fit(s, 'Inter Display:black', int(px * 2 * big), w * 2 * .94, 14); W_ = sum(f.getlength(q) + 14 for q in s) - 14; x_ = w - W_ / 2
        for q in s: b = Image.new('L', (int(f.getlength(q)) + 40, int(h * 2 / n)), 0); ImageDraw.Draw(b).text((20, h / n), q, font=f, fill=255, anchor='lm'); b = b.rotate(r.normal(0, .55), Image.BICUBIC); p = (int(x_ - 20 + r.normal(0, 1.5)), int(y0 - h / n + r.normal(0, 1.5))); im.paste((176, 166, 142), (p[0] + 5, p[1] + 6), b); im.paste(c, p, b); x_ += f.getlength(q) + 14
    put(name, age(im, seed, .07, .05, .02), 2)
BK, RD = (24, 21, 24), (168, 24, 22)
marquee('marq_f', 1856, [('THE LAST TRAM HOME', BK, 1.12), ('TONIGHT 9.15   LATE SHOW 11.30', RD, .96), ('POPCORN IS NOT DINNER BUT IT TRIES', BK, .86)], 12)
marquee('marq_l', 700, [('MIDNIGHT', RD, 1.08), ('AT THE ORCHARD', BK, .80), ('SATURDAY 11.45', BK, .74)], 21); marquee('marq_r', 700, [('A SMALL', BK, .88), ('LIGHTHOUSE', BK, 1.0), ('SUNDAY AT FIVE', RD, .76)], 31)
def board(name, w, h, rows, bg, seed=1, edge=None, dirt=.12, scratch=.0, two=2):
    """a sign: rows (text, font, size in shares of its height, y in shares, colour, tracking)"""
    im = Image.new('RGB', (w * two, h * two), bg); d = ImageDraw.Draw(im)
    if edge: d.rounded_rectangle([h * .05 * two, h * .05 * two, (w - h * .05) * two, (h - h * .05) * two], h * .08 * two, outline=edge, width=max(2, int(h * .022 * two)))
    for s, f, px, y, c, t in rows: text(d, (w * two / 2, h * two * y), s, fit(s, f, int(h * two * px), w * two * .90, t * two), c, t * two)
    put(name, age(im, seed, dirt, scratch, .02), two)
AM = (255, 196, 92)
for k, s in (('d_harbour', 'HARBOUR'), ('d_orpheum', 'ORPHEUM')):
    im = Image.new('RGB', (1120, 260), (13, 13, 15)); d = ImageDraw.Draw(im); d.rounded_rectangle([26, 26, 246, 234], 18, fill=AM); text(d, (136, 130), '9', font('Inter Display:black', 196), (13, 13, 15)); text(d, (690, 130), s, fit(s, 'Inter Display:extrabold', 150, 800, 10), AM, 10); d.line([0, 131, 1120, 131], fill=(8, 8, 9), width=3); put(k, age(im, 3, .10, .02, .01), 2)
# the line, stop by stop
STOPS = ['Orpheum', 'Lantern Lane', 'Crown Street', 'Railway Bridge', 'Old Town', 'Fish Market', 'The Baths', 'Harbour']
def line(name, w, h, here=None, side=False):
    im = Image.new('RGB', (w * 2, h * 2), (238, 233, 218)); d = ImageDraw.Draw(im); w *= 2; h *= 2
    if side: d.rectangle([0, 0, w, h], outline=(120, 30, 30), width=8); y = h * .70; x0, x1 = w * .06, w * .955; f = font('Inter:bold', int(h * .20))
    else: d.rectangle([14, 14, w - 15, h - 15], outline=(26, 26, 30), width=5); d.rectangle([14, 14, w - 15, h * .27], fill=(150, 26, 30)); text(d, (w * .5, h * .145), 'LINE 9', font('Inter Display:black', int(h * .16)), (244, 236, 220), 6); y = h * .70; x0, x1 = w * .075, w * .84; f = font('Inter:bold', int(h * .066))
    d.line([x0, y, x1, y], fill=(160, 28, 32), width=int(h * (.10 if side else .045)))
    for i, s in enumerate(STOPS):
        x = x0 + (x1 - x0) * i / 7; q = h * (.085 if side else .040); d.ellipse([x - q, y - q, x + q, y + q], fill=(250, 246, 234) if i != here else (250, 200, 60), outline=(26, 26, 30), width=int(q * .42))
        if side: text(d, (x, h * .30), s, f, (26, 26, 30))
        else: t = Image.new('L', (int(f.getlength(s)) + 12, int(h * .11)), 0); ImageDraw.Draw(t).text((4, h * .055), s, font=f, fill=255, anchor='lm'); t = t.rotate(38, Image.BICUBIC, expand=True); im.paste((26, 26, 30), (int(x - h * .01), int(y - q - t.height + h * .012)), t)
    if here is not None and not side: x = x0 + (x1 - x0) * here / 7; text(d, (x, y + h * .115), 'you are here', font('Caladea:italic', int(h * .085)), (150, 26, 30)); text(d, (w * .72, y + h * .185), 'first 5.10    last when it is empty', font('Caladea:italic', int(h * .07)), (80, 66, 54))
    put(name, age(im, 8, .14, .03), 2)
line('map', 840, 400, 2); line('strip', 1180, 96, None, True)
# over the windows of the tram
def ad(i, bg, rows, draw=None, w=330, h=166):
    im = Image.new('RGB', (w * 2, h * 2), bg); d = ImageDraw.Draw(im)
    if draw: draw(d)
    for s, f, px, x, y, c, t, an in rows: text(d, (x * w * 2, y * h * 2), s, font(f, int(px * h * 2)), c, t * 2, an)
    put(f'ad{i}', age(im, 200 + i, .10, .04, .04), 2)
ad(0, (212, 150, 56), [('NIGHT OVEN', 'Inter Display:black', .19, .65, .30, (52, 26, 14), 1, 'mm'), ('warm since three', 'Caladea:italic', .15, .65, .60, (52, 26, 14), 0, 'mm'), ('CROWN STREET', 'Inter:bold', .08, .65, .82, (110, 56, 24), 3, 'mm')], lambda d: [d.ellipse([30, 90 + j * 2, 176, 250], fill=(128 + j * 3, 64 + j * 2, 22)) for j in range(0, 14, 7)] and [d.line([66 + j * 28, 112, 52 + j * 28, 150], fill=(238, 196, 120), width=9) for j in range(4)])
ad(1, (28, 62, 70), [('THE BATHS', 'Inter Display:black', .24, .5, .28, (236, 228, 204), 1, 'mm'), ('hot water, cold plunge, no hurry', 'Caladea:italic', .14, .5, .56, (236, 228, 204), 0, 'mm'), ('LINE 9, SEVENTH STOP', 'Inter:bold', .08, .5, .86, (230, 160, 96), 3, 'mm')], lambda d: [d.arc([j * 66 - 33, 216, j * 66 + 33, 252], 0, 180, fill=(84, 146, 152), width=5) for j in range(12)])
ad(2, (236, 228, 208), [('ARE YOU', 'Inter Display:black', .19, .36, .24, (160, 30, 32), 0, 'mm'), ('LISTENING?', 'Inter Display:black', .19, .36, .46, (160, 30, 32), 0, 'mm'), ('Cora, all night long', 'Caladea:italic', .14, .36, .74, (34, 34, 40), 0, 'mm')], lambda d: [d.rounded_rectangle([452, 74, 620, 262], 30, fill=(34, 34, 40)), d.ellipse([478, 116, 594, 232], fill=(214, 160, 70)), d.ellipse([514, 152, 558, 196], fill=(34, 34, 40)), d.line([536, 74, 598, 18], fill=(34, 34, 40), width=6)])
ad(3, (134, 34, 40), [('Two Bowls', 'Caladea:bold:italic', .30, .62, .32, (246, 216, 156), 0, 'mm'), ('ONE FOR NOW, ONE FOR LATER', 'Inter:bold', .078, .62, .66, (246, 216, 156), 1, 'mm')], lambda d: [d.pieslice([34, 60, 206, 262], 0, 180, fill=(238, 228, 206)), d.rectangle([26, 156, 214, 168], fill=(246, 216, 156)), d.line([70, 160, 40, 40], fill=(240, 200, 130), width=6), d.line([88, 160, 74, 36], fill=(240, 200, 130), width=6)])
ad(4, (40, 44, 66), [('LOST SOMETHING?', 'Inter Display:black', .165, .5, .26, (240, 232, 212), 1, 'mm'), ('41 umbrellas, 12 gloves, all left', 'Caladea:italic', .13, .5, .54, (240, 232, 212), 0, 'mm'), ('ASK AT THE HARBOUR DEPOT', 'Inter:bold', .08, .5, .82, (240, 190, 96), 2, 'mm')])
ad(5, (30, 78, 52), [('Fern & Daughters', 'Caladea:bold:italic', .22, .5, .34, (238, 230, 206), 0, 'mm'), ('say it before the last stop', 'Caladea:italic', .14, .5, .68, (238, 230, 206), 0, 'mm')])
board('n_driver', 460, 62, [('PLEASE DO NOT TALK TO THE DRIVER. HE ANSWERS', 'Inter:bold', .40, .5, (238, 226, 190), 1)], (30, 24, 20), 5); board('n_stand', 220, 70, [('44 SEATED', 'Inter:bold', .30, .30, (238, 226, 190), 1), ('22 STANDING', 'Inter:bold', .30, .70, (238, 226, 190), 1)], (30, 24, 20), 6)
GO = (222, 180, 96); GR = (17, 60, 40); board('num', 200, 90, [('214', 'Caladea:bold', .86, .50, GO, 3)], GR, 9, dirt=.05); board('num_in', 120, 64, [('214', 'Inter Display:black', .80, .50, (236, 226, 196), 2)], (24, 20, 18), 9, dirt=.05); board('fleet', 1000, 84, [('VESPER TRAMWAYS', 'Caladea:bold', .80, .50, GO, 14)], GR, 10, dirt=.05)
# in the foyer
board('tickets', 420, 92, [('TICKETS', 'Inter Display:black', .72, .50, (255, 214, 130), 8)], (66, 14, 14), 14, (214, 160, 80)); board('soon', 220, 130, [('BACK IN', 'Inter Display:black', .24, .26, (30, 26, 26), 1), ('5 MINUTES', 'Inter Display:black', .24, .52, (160, 28, 28), 1), ('(the ending is good)', 'Caladea:italic', .15, .80, (80, 66, 56), 0)], (238, 230, 208), 15)
board('prices', 300, 340, [('TONIGHT', 'Inter Display:black', .09, .15, (250, 210, 120), 3), ('STALLS', 'Inter:bold', .075, .25, (240, 230, 208), 1), ('2.40', 'Inter Display:black', .10, .35, (250, 210, 120), 1), ('CIRCLE', 'Inter:bold', .075, .49, (240, 230, 208), 1), ('3.10', 'Inter Display:black', .10, .59, (250, 210, 120), 1), ('CHILDREN ASLEEP', 'Inter:bold', .062, .74, (240, 230, 208), 1), ('FREE', 'Inter Display:black', .10, .85, (250, 210, 120), 1)], (34, 16, 16), 16, (214, 160, 80))
board('popcorn', 420, 96, [('POPCORN', 'Inter Display:black', .78, .50, (250, 232, 196), 8)], (170, 30, 26), 17); board('screen', 420, 80, [('AUDITORIUM', 'Inter Display:extrabold', .62, .50, (255, 214, 130), 6)], (46, 12, 12), 18)
# numbers by the doors
for k, s in enumerate(('11', '13', '15', '17', '19', '8', '6', '4')): im = Image.new('RGB', (150, 116), (24, 40, 78)); d = ImageDraw.Draw(im); d.rounded_rectangle([8, 8, 141, 107], 10, outline=(236, 232, 220), width=5); text(d, (75, 58), s, font('Caladea:bold', 82), (240, 236, 224)); put(f'h{k}', age(im, 60 + k, .10, .10), 2)
# ---------------------------------------------------------------- books one can read the covers of
B = [('THE WRONG', 'UMBRELLA', 'I. Marsh'), ('SALT', '', 'Ada Quill'), ('A Year of', 'Tuesdays', 'P. Holm'), ('NIGHT', 'FERRY', 'J. Osterby'), ('The Quiet', 'Trumpet', 'Lena Roe'), ('HOW TO', 'WAIT', 'O. Brandt'), ('Eleven', 'Bridges', 'M. Vale'), ('THE CAT', 'OBJECTS', 'S. Winter'), ('Fog,', 'and After', 'E. Lund'), ('LAST TRAM', '', 'R. Hale'), ('Small', 'Weather', 'N. Aster'), ('THE MAP', 'WAS WRONG', 'T. Kerr'), ('Bread', '', 'G. Stone'), ('ROOFTOPS', '', 'C. Ives'), ('Letters', 'to a Stove', 'B. Finch'), ('MOTH', '', 'D. Gray')]
PAL = [((196, 52, 40), (246, 226, 186), (34, 28, 34)), ((36, 92, 104), (240, 226, 196), (226, 120, 60)), ((232, 200, 120), (60, 40, 40), (186, 60, 44)), ((22, 28, 50), (236, 214, 150), (150, 70, 60)), ((60, 96, 70), (240, 232, 206), (226, 176, 80)), ((236, 226, 204), (32, 34, 40), (196, 52, 40)), ((94, 60, 96), (244, 220, 180), (232, 150, 90)), ((222, 128, 52), (40, 26, 24), (250, 232, 190))]
for i, (a, b, c) in enumerate(B):
    r = np.random.default_rng(700 + i); w, h = 150 * 2, 216 * 2; bg, fg, x3 = PAL[(i * 3 + i // 8) % 8]; im = Image.new('RGB', (w, h), bg); d = ImageDraw.Draw(im); k = i % 8; cy = h * .58
    if k == 0: d.pieslice([w * .18, cy - 70, w * .82, cy + 120], 180, 360, fill=x3); d.line([w * .5, cy + 25, w * .5, cy + 110], fill=fg, width=7); d.arc([w * .5 - 26, cy + 92, w * .5, cy + 126], 0, 180, fill=fg, width=7); [d.line([w * .5, cy - 70, w * (.18 + .16 * j), cy + 25], fill=bg, width=3) for j in range(5)]
    elif k == 1: [d.line([(x, cy - 40 + j * 22 + 11 * math.sin(x * .045 + j * 1.2)) for x in range(24, w - 22, 6)], fill=[fg, x3][j % 2], width=6) for j in range(7)]
    elif k == 2: [d.rectangle([44 + (j % 4) * 56, cy - 60 + (j // 4) * 52, 44 + (j % 4) * 56 + 42, cy - 60 + (j // 4) * 52 + 38], fill=x3 if j in (1, 5, 9) else fg) for j in range(12)]
    elif k == 3: d.ellipse([w * .5 - 62, cy - 84, w * .5 + 62, cy + 40], fill=fg); d.polygon([(0, cy + 60), (w * .3, cy - 10), (w * .55, cy + 50), (w * .8, cy + 4), (w, cy + 60), (w, h), (0, h)], fill=x3)
    elif k == 4: [d.arc([w * .5 - 24 * j - 16, cy - 24 * j - 16, w * .5 + 24 * j + 16, cy + 24 * j + 16], 200, 340, fill=fg, width=8) for j in range(1, 5)]; d.ellipse([w * .5 - 14, cy - 14, w * .5 + 14, cy + 14], fill=x3)
    elif k == 5: d.line([w * .5, cy - 80, w * .5, cy], fill=fg, width=8); d.line([w * .5, cy, w * .5 + 50, cy + 26], fill=x3, width=8); d.ellipse([w * .5 - 96, cy - 96, w * .5 + 96, cy + 96], outline=fg, width=8)
    elif k == 6: [d.arc([20 + j * 68 - 10, cy - 30, 20 + j * 68 + 68, cy + 70], 180, 360, fill=fg, width=9) for j in range(4)]; d.rectangle([10, cy + 18, w - 10, cy + 30], fill=x3)
    else: d.polygon([(w * .28, cy + 90), (w * .30, cy - 20), (w * .24, cy - 70), (w * .40, cy - 40), (w * .60, cy - 40), (w * .76, cy - 70), (w * .70, cy - 20), (w * .72, cy + 90)], fill=fg); [d.ellipse([w * q - 9, cy - 22, w * q + 9, cy + 2], fill=x3) for q in (.42, .58)]
    f = 'Caladea:bold' if a != a.upper() else 'Inter Display:black'; F = fit(max(a, b, key=len), f, 46, w * .86); text(d, (w / 2, 40), a, F, fg); text(d, (w / 2, 86), b, F, fg) if b else None; text(d, (w / 2, h - 22), c, font('Caladea:italic', 26), fg); put(f'b{i}', age(im, 300 + i, .10, .03, .03), 2)
# the world, on a ball: a sea, land that is nobody's
w, h = 520, 260; r = np.random.default_rng(5); la = np.linspace(math.pi / 2, -math.pi / 2, h)[:, None]; lo = np.linspace(-math.pi, math.pi, w)[None]; X = np.stack([np.cos(la) * np.cos(lo), np.cos(la) * np.sin(lo), np.sin(la) + 0 * lo], -1); q = np.zeros((h, w))
for j in range(70): v = r.normal(size=3); v /= np.linalg.norm(v); f = 1.6 + j * .22; q += np.sin(X @ v * f * 2 + r.uniform(0, 6.28)) / (1 + j * .12)
q = q / q.std(); land = np.clip((q - .35) * 9, 0, 1)[..., None]; high = np.clip((q - 1.1) * 1.6, 0, 1)[..., None]; a = np.array([52, 104, 120]) * (1 - land) + land * (np.array([198, 172, 108]) * (1 - high) + high * np.array([142, 96, 60])); rim = np.clip(1 - np.abs(q - .35) * 14, 0, 1)[..., None]; a = a * (1 - rim * .5) + rim * .5 * np.array([70, 50, 36]); a = np.where((np.abs(la) > 1.32)[..., None], np.array([232, 226, 210]), a); im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im); [d.line([x, 0, x, h], fill=(96, 84, 70), width=1) for x in range(0, w, w // 12)]; [d.line([0, y, w, y], fill=(96, 84, 70) if y != h // 2 else (170, 50, 40), width=1) for y in range(h // 6, h, h // 6)]; put('globe', age(im, 5, .08))
# what hangs in both: out of the lane's sheet
P1 = Image.open(APP + 'pics.webp').convert('RGB'); C1 = json.load(open(H + '/tex/pics.json'))
def lane_(k, name=None, w=None):
    q = C1[k]; im = P1.crop((round(q[0] * 4096), round((1 - q[3]) * 4096), round(q[2] * 4096), round((1 - q[1]) * 4096)))
    if k[0] == 'c' and k[1:].isdigit():   # these clocks have hands: ten to two
        im = im.resize((720, 720), Image.LANCZOS); d = ImageDraw.Draw(im)
        for an, l, wd in ((1.86 / 12 * 2 * math.pi, 170, 22), (52 / 60 * 2 * math.pi, 262, 14)): x, y = math.sin(an), -math.cos(an); d.polygon([(360 - x * 40 + y * wd / 2, 360 - y * 40 - x * wd / 2), (360 + x * l + y * wd / 5, 360 + y * l - x * wd / 5), (360 + x * l - y * wd / 5, 360 + y * l + x * wd / 5), (360 - x * 40 - y * wd / 2, 360 - y * 40 + x * wd / 2)], fill=(24, 22, 24))
        d.ellipse([342, 342, 378, 378], fill=(24, 22, 24))
    put(name or k, im if not w else im.resize((w, round(w * im.height / im.width)), Image.LANCZOS))
[lane_(k, w=200) for k in ('g0', 'g2', 'g3', 'g4')]; [lane_(k, w=128) for k in ('s5', 's13', 's14', 's17', 's21', 's23', 's28', 's33', 's36', 's37', 's38', 's42', 's47', 's50', 's55', 's57', 's60')]; [lane_(k, w=170) for k in ('p_trains', 'p_dance', 'p_room', 'p_nopark', 'p_drummer', 'news')]; [lane_(k, w=180) for k in ('c4', 'c1')]; lane_('open', w=190); lane_('n_cat', w=140); lane_('n_back', w=170)
sheet.save(H + '/tex/pics2.png'); json.dump(cells, open(H + '/tex/pics2.json', 'w')); print(len(cells), 'pictures; free', sum(f[2] * f[3] for f in FREE) / 1e6)
if __name__ == '__main__' and os.environ.get('SEND'): sheet.save(APP + 'street-pics.webp', quality=88, method=6); print('sent', os.path.getsize(APP + 'street-pics.webp') / 1e6)
