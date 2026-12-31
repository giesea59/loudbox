"""Everything printed, painted or chalked in the bar, on one sheet: tex/bar-pics.png (4096 x 4096) and tex/bar-pics.json (name: x0 y0 x1 y1 in shares, y up). All names are made up."""
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
import numpy as np, json, math, os, sys, glob
H = os.path.dirname(os.path.abspath(__file__)); S = 4096; sheet = Image.new('RGB', (S, S), (70, 62, 54)); cells = {}; cur = [0, 0, 0]
from fonts import font
BE, SL, LO, KA, YA, SK, DA, CA = 'Bebas Neue:bold', 'Roboto Slab:bold', 'Lobster Two:bold', 'Kaushan Script', 'Yanone Kaffeesatz:bold', 'Cabin Sketch:bold', 'Dancing Script:bold', 'Caladea:bold'
def put(name, im):
    w, h = im.size
    if cur[0] + w > S: cur[0] = 0; cur[1] += cur[2]; cur[2] = 0
    x, y = cur[0], cur[1]; assert y + h <= S, (name, y + h); sheet.paste(im.convert('RGB'), (x, y)); cur[0] += w; cur[2] = max(cur[2], h); e = 1.5; cells[name] = [(x + e) / S, 1 - (y + h - e) / S, (x + w - e) / S, 1 - (y + e) / S]
def nz(w, h, k, amp, seed=0): r = np.random.default_rng(seed); a = Image.fromarray((r.random((max(2, h // k + 2), max(2, w // k + 2))) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC); return (np.asarray(a, np.float32) / 255 - .5) * 2 * amp
def age(im, seed, dirt=.18, scratch=0., fade=.06, yellow=.0, fold=0):
    a = np.asarray(im.convert('RGB'), np.float32) / 255; h, w = a.shape[:2]; k = 1 + nz(w, h, 90, dirt * .5, seed) + nz(w, h, 17, dirt * .3, seed + 1) + nz(w, h, 2, .05, seed + 2); a = a * k[..., None]; a = a * (1 - fade) + fade * .55; a = a * (1 - yellow * np.array([0, .12, .42]))
    y, x = np.mgrid[0:h, 0:w]; e = np.minimum(np.minimum(x, w - x), np.minimum(y, h - y)) / min(w, h); a = a * (1 - .22 * np.exp(-e * 26))[..., None]
    for i in range(fold): q = w * (i + 1) / (fold + 1) + nz(1, h, 40, 3, seed + i)[:, 0][:, None]; a = a * (1 + .35 * np.exp(-((x - q) / 1.6) ** 2) - .22 * np.exp(-((x - q - 4) / 3) ** 2))[..., None]
    if scratch: m = np.clip((nz(w, h, 9, 1, seed + 3) + nz(w, h, 3, .8, seed + 4) - (1.45 - scratch)) * 6, 0, 1)[..., None]; a = a * (1 - m) + m * np.array([.62, .55, .44])
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
def text(d, xy, s, f, fill, track=0, anchor='mm', stroke=0, sf=None):
    if not track: d.text(xy, s, font=f, fill=fill, anchor=anchor, stroke_width=stroke, stroke_fill=sf); return
    w = sum(f.getlength(c) + track for c in s) - track; x = xy[0] - w / 2
    for c in s: d.text((x, xy[1]), c, font=f, fill=fill, anchor='lm', stroke_width=stroke, stroke_fill=sf); x += f.getlength(c) + track
def fit(s, f, w, top):   # the largest that is no wider than w
    p = top
    while p > 8 and font(f, p).getlength(s) > w: p -= 2
    return font(f, p)
def half(im, cell=7, ink=(20, 16, 14), paper=(228, 212, 176), ang=.6):   # printed in dots
    g = np.asarray(im.convert('L'), np.float32) / 255; h, w = g.shape; y, x = np.mgrid[0:h, 0:w]; c, s = math.cos(ang), math.sin(ang); u, v = (x * c + y * s) / cell * math.pi, (-x * s + y * c) / cell * math.pi; t = (np.cos(u) * np.cos(v) * .5 + .5); m = np.clip((g - t) * 5 + .5, 0, 1)[..., None]; return Image.fromarray((np.array(ink) * (1 - m) + np.array(paper) * m).astype(np.uint8))
FACE = {os.path.basename(f)[:-4]: f for f in glob.glob(H + '/tex/faces/*.png')}   # portraits, taken of the people who come here (bar_faces.py)
def face(n, w, h):
    if n in FACE: im = Image.open(FACE[n]).convert('L'); k = max(w / im.width, h / im.height); im = im.resize((int(im.width * k + 1), int(im.height * k + 1)), Image.LANCZOS); o = (im.width - w) // 2; return im.crop((o, 0, o + w, h))
    im = Image.new('L', (w, h), 60); d = ImageDraw.Draw(im); d.ellipse([w * .3, h * .15, w * .7, h * .6], fill=190); d.ellipse([w * .08, h * .6, w * .92, h * 1.4], fill=170); return im.filter(ImageFilter.GaussianBlur(w / 60))
# ---- the board over the front, gold leaf on black
def fascia():
    w, h = 3400, 300; im = Image.new('RGB', (w, h), (15, 17, 16)); d = ImageDraw.Draw(im); f = font(SL, 178); s = 'THE LAST ROUND'
    for o, c in (((9, 9), (60, 22, 14)), ((0, 0), (212, 164, 78))): text(d, (w / 2 + o[0], h * .48 + o[1]), s, f, c, 34)
    [d.rectangle([14 + q, 14 + q, w - 15 - q, h - 15 - q], outline=(190, 146, 74), width=5) for q in (0,)]; d.rectangle([26, 26, w - 27, h - 27], outline=(120, 92, 48), width=2); put('fascia', age(im, 5, .24, .22, .03))
fascia()
# ---- posters: pool, darts, chili
def bill(name, what, na, nb, sub, day, place, col=(186, 34, 26), paper=(224, 203, 160), seed=0, w=560, h=820):
    im = Image.new('RGB', (w, h), paper); d = ImageDraw.Draw(im); ink = (22, 18, 18); d.rectangle([0, 0, w, 92], fill=col); text(d, (w / 2, 50), day, fit(day, BE, w - 40, 84), paper, 0); text(d, (w / 2, 118), sub, fit(sub, YA, w - 50, 34), ink); fh = 330; cx, cy = w / 2, 146 + fh / 2; what(d, cx, cy, col, paper, ink)
    y = 146 + fh + 8; d.rectangle([0, y, w, y + 200], fill=ink); text(d, (w / 2, y + 54), na, fit(na, BE, w - 44, 104), (236, 186, 60)); text(d, (w / 2, y + 146), nb, fit(nb, BE, w - 44, 104), paper); y += 214
    text(d, (w / 2, y + 28), place, fit(place, SL, w - 60, 38), col); text(d, (w / 2, y + 70), 'DOORS AT SEVEN  ·  NO COVER', font(YA, 28), ink); text(d, (w / 2, y + 102), 'THE LOSER BUYS. THE WINNER ALSO BUYS', font(YA, 25), ink); put(name, age(im, seed, .3, .32, .05, .5, 1))
def rack(d, x, y, col, paper, ink):   # nine balls in their diamond, a cue behind them
    d.line([(x - 250, y + 150), (x + 250, y - 150)], fill=(150, 104, 56), width=13); d.line([(x + 214, y - 128.4), (x + 250, y - 150)], fill=ink, width=13); C = [(214, 160, 30), (30, 62, 130), (178, 34, 28), (74, 38, 100), (214, 160, 30), (24, 92, 52), (110, 28, 30), (22, 20, 20), (206, 96, 26)]; r = 41; n = 0
    for row, k in enumerate((1, 2, 3, 2, 1)):
        for i in range(k):
            bx, by = x + (i - (k - 1) / 2) * r * 2.06, y + (row - 2) * r * 1.62; num = [1, 2, 3, 4, 9, 5, 6, 7, 8][n]; c = C[4] if num == 9 else C[[1, 2, 3, 4, 5, 6, 7, 8].index(num) if num < 9 else 0]; d.ellipse([bx - r, by - r, bx + r, by + r], fill=(236, 226, 202) if num == 9 else c, outline=paper, width=4)
            if num == 9: d.rectangle([bx - r * .86, by - r * .5, bx + r * .86, by + r * .5], fill=c)
            d.ellipse([bx - 15, by - 15, bx + 15, by + 15], fill=(240, 232, 210)); text(d, (bx, by + 2), str(num), font(BE, 27), ink); n += 1
def oche(d, x, y, col, paper, ink):   # the board, and one that went home
    R = 152
    for k, r in enumerate((R, R * .86, R * .80, R * .53, R * .47)):
        for i in range(20): a = i * 18 - 99; odd = i % 2; f = (ink, paper)[odd] if k in (1, 3) else (((150, 32, 26), (26, 92, 60))[odd] if k in (0, 2, 4) and k != 4 else (ink, paper)[odd]); f = {0: ink, 1: ((150, 32, 26), (26, 92, 60))[odd], 2: (ink, (206, 188, 148))[odd], 3: ((150, 32, 26), (26, 92, 60))[odd], 4: (ink, (206, 188, 148))[odd]}[k]; d.pieslice([x - r, y - r, x + r, y + r], a, a + 18, fill=f)
    d.ellipse([x - 20, y - 20, x + 20, y + 20], fill=(26, 92, 60)); d.ellipse([x - 9, y - 9, x + 9, y + 9], fill=(170, 36, 28)); d.line([(x + 3, y - 2), (x + 96, y - 62)], fill=(206, 170, 84), width=9); d.line([(x + 90, y - 58), (x + 150, y - 97)], fill=ink, width=5); d.polygon([(x + 140, y - 92), (x + 196, y - 148), (x + 212, y - 118), (x + 156, y - 84)], fill=col)
def bowl(d, x, y, col, paper, ink):   # chili: a bowl, a spoon, what rises from it
    for k in (-1, 0, 1):
        P = [(x + k * 62 + 20 * math.sin(t * .55 + k), y - 20 - t * 12) for t in range(12)]; d.line(P, fill=(190, 160, 118), width=11, joint='curve')
    d.line([(x + 40, y + 10), (x + 206, y - 118)], fill=(120, 104, 84), width=15); d.ellipse([x + 186, y - 146, x + 232, y - 104], fill=(120, 104, 84)); d.pieslice([x - 180, y - 130, x + 180, y + 152], 0, 180, fill=col); d.ellipse([x - 180, y - 22, x + 180, y + 44], fill=ink); d.ellipse([x - 164, y - 14, x + 164, y + 36], fill=(140, 40, 18)); d.rectangle([x - 64, y + 142, x + 64, y + 160], fill=ink)
    for i in range(16): a = i * 2.399; q = 13 * math.sqrt(i + .5); bx, by = x + q * 2.6 * math.cos(a), y + 11 + q * .36 * math.sin(a); d.ellipse([bx - 13, by - 6, bx + 13, by + 6], fill=((92, 22, 14), (206, 150, 60), (54, 90, 34))[i % 3])
bill('bill1', rack, 'NINE BALL', 'SAL PAYS THIS TIME', 'RACE TO SEVEN. HOUSE CUES ARE NOT TO LEAVE THE HOUSE', 'FRIDAY 9 P.M.', 'THE LAST ROUND', seed=11); bill('bill2', oche, 'DARTS NIGHT', 'TEAMS OF TWO', 'NOBODY HAS BEEN HURT SINCE MARCH', 'WEDNESDAYS', 'THE LAST ROUND', (24, 70, 104), (220, 206, 172), 23); bill('bill3', bowl, 'CHILI NIGHT', "MARGE'S RECIPE", 'BRING YOUR OWN SPOON AND A FRIEND WHO DRIVES', 'SATURDAY', 'THE BACK KITCHEN', (150, 88, 20), (226, 212, 178), 37)
def bill4():   # music
    w, h = 520, 760; im = Image.new('RGB', (w, h), (18, 34, 52)); d = ImageDraw.Draw(im)
    for i in range(26): a = i / 26 * 2 * math.pi; d.polygon([(w / 2, 300), (w / 2 + 700 * math.cos(a), 300 + 700 * math.sin(a)), (w / 2 + 700 * math.cos(a + .12), 300 + 700 * math.sin(a + .12))], fill=(38, 62, 84))
    d.ellipse([w / 2 - 150, 150, w / 2 + 150, 450], fill=(222, 92, 44)); d.ellipse([w / 2 - 118, 182, w / 2 + 118, 418], fill=(20, 18, 20)); [d.ellipse([w / 2 - q, 300 - q, w / 2 + q, 300 + q], outline=(52, 48, 50), width=2) for q in range(48, 116, 9)]; d.ellipse([w / 2 - 38, 262, w / 2 + 38, 338], fill=(232, 196, 110)); text(d, (w / 2, 76), 'The Slow Elevators', fit('The Slow Elevators', LO, w - 40, 80), (238, 222, 186)); text(d, (w / 2, 540), 'EVERY THURSDAY', font(BE, 88), (238, 222, 186)); text(d, (w / 2, 612), 'until somebody complains', font(DA, 44), (232, 196, 110)); text(d, (w / 2, 690), 'NO COVER   ·   NO REQUESTS   ·   ONE HAT', font(YA, 30), (160, 176, 186)); put('bill4', age(im, 41, .25, .2, .05, .2))
bill4()
# ---- photographs in frames
for i, (n, cap) in enumerate((('duke', 'The Duke, opening night'), ('kid', 'Kit, closing time'), ('rosa', 'Rosa, 41 racks straight'), ('hank', 'Hank opened the doors'), ('mae', 'Mae kept them open'), ('eddie', 'Eddie paid once'), ('needles', 'Needles, second Tuesday'), ('sal', 'Sal, still owes us'), ('marge', 'Marge. Do not ask'))):
    w, h = 300, 380; im = Image.new('RGB', (w, h), (232, 224, 204)); g = np.asarray(face(n, w - 36, h - 84), np.float32) / 255; g = np.clip((g - .5) * 1.12 + .5, 0, 1); im.paste(Image.fromarray((np.stack([g ** .92 * .93, g * .85, g ** 1.1 * .70], 2) * 255).astype(np.uint8)), (18, 18)); d = ImageDraw.Draw(im); text(d, (w / 2, h - 34), cap, fit(cap, KA, w - 30, 28), (40, 36, 60)); put(f'ph{i}', age(im, 50 + i, .16, .1, .04, .35))
# ---- labels for bottles
NAMES = [('OLD FERRYMAN', 'STRAIGHT BOURBON', (224, 200, 150), (60, 26, 14)), ('RED LANTERN', 'SPICED RUM', (150, 30, 22), (240, 214, 150)), ('North Pier', 'London Dry Gin', (214, 224, 222), (20, 62, 84)), ('STATION 1140', 'RYE WHISKEY', (26, 26, 28), (214, 168, 80)), ('Violeta', 'tequila reposado', (232, 214, 170), (120, 34, 80)), ('THE BELL', 'BLENDED WHISKY', (236, 226, 200), (150, 30, 24)), ('Foxglove', 'amaro', (62, 26, 58), (230, 190, 120)), ('CINDER', 'smoked mezcal', (40, 40, 42), (230, 120, 50)), ('Tin Comet', 'VODKA', (190, 206, 216), (30, 44, 90)), ('HARBOR 9', 'NAVY RUM', (18, 40, 66), (230, 214, 170)), ('Mrs. Fig', 'fig brandy', (238, 226, 206), (84, 40, 70)), ('Quiet Dog', 'CANADIAN', (120, 78, 36), (242, 226, 188))]
for i, (a, b, bg, fg) in enumerate(NAMES):
    w, h = 340, 220; im = Image.new('RGB', (w, h), bg); d = ImageDraw.Draw(im); d.rectangle([8, 8, w - 9, h - 9], outline=fg, width=3); d.line([30, 64, w - 30, 64], fill=fg, width=2); d.line([30, 156, w - 30, 156], fill=fg, width=2); text(d, (w / 2, 110), a, fit(a, [SL, LO, CA, BE][i % 4], w - 40, 66), fg); text(d, (w / 2, 184), b, fit(b, YA, w - 60, 32), fg, 0); text(d, (w / 2, 38), ['EST. LONG AGO', 'No. 9', 'VESPER', 'BATCH 14'][i % 4], font(YA, 26), fg, 3); put(f'l{i}', age(im, 80 + i, .1, 0, .03, .12))
# ---- signs
def sign(name, lines, bg, fg, w, h, seed, f=BE, scratch=.2, edge=True, **k):
    im = Image.new('RGB', (w, h), bg); d = ImageDraw.Draw(im); n = len(lines); d.rectangle([7, 7, w - 8, h - 8], outline=fg, width=4) if edge else None; tot = sum(s for _, s in lines); y = h * .06
    for t, s in lines: hh = (h * .88) * s / tot; text(d, (w / 2, y + hh / 2), t, fit(t, k.get('fonts', {}).get(t, f), w - 44, int(hh * .98)), fg); y += hh
    put(name, age(im, seed, .22, scratch, .05, k.get('yellow', .1)))
sign('s_tab', [('NO TABS', 3), ('FOR STRANGERS', 1.4), ('OR SAL', 1.4)], (232, 222, 196), (150, 26, 20), 360, 260, 101); sign('s_rules', [('HOUSE RULES', 2), ('LOSER RACKS', 1.2), ('WINNER STAYS', 1.2), ('CALL YOUR EIGHT', 1.2), ('NO COINS ON THE CLOTH', 1), ('WHO BREAKS IT, BOUGHT IT', 1)], (20, 46, 34), (230, 214, 170), 420, 520, 103, YA); sign('s_bell', [('RING THE BELL', 2.2), ('BUY THE ROUND', 1.6)], (150, 26, 20), (240, 218, 160), 420, 190, 105); sign('s_wc1', [('MEN', 1)], (30, 28, 26), (206, 170, 96), 200, 100, 107, SL); sign('s_wc2', [('WOMEN', 1)], (30, 28, 26), (206, 170, 96), 240, 100, 108, SL); sign('s_staff', [('STAFF', 1.4), ('and people who can fix a tap', .8)], (232, 222, 196), (40, 40, 44), 300, 130, 109, YA); sign('s_exit', [('EXIT', 1)], (170, 14, 10), (255, 236, 220), 320, 140, 111, BE, 0, False); sign('s_darts', [('STAND BEHIND THE LINE', 1), ('THE WALL REMEMBERS', 1)], (24, 24, 26), (222, 206, 164), 420, 150, 113, YA)
sign('s_beer1', [('Ferryman’s', 2), ('PALE ALE', 1)], (18, 62, 54), (238, 206, 120), 520, 330, 115, LO, .3); sign('s_beer2', [('RIVERSIDE', 1.3), ('LAGER', 2), ('cold since Tuesday', .8)], (164, 38, 26), (240, 226, 196), 520, 330, 117, SL, .35, fonts={'cold since Tuesday': DA}); sign('s_open', [('YES, WE’RE', 1), ('OPEN', 2)], (150, 24, 20), (242, 234, 216), 340, 230, 119, SL, .1); sign('s_phone', [('PHONE', 1)], (20, 48, 92), (236, 230, 214), 220, 80, 121, BE, .3)
sign('s_plate1', [('VSP 1140', 1)], (30, 60, 44), (226, 220, 196), 320, 160, 123, BE, .3); sign('s_plate2', [('STORM 1', 1)], (206, 190, 150), (130, 30, 24), 320, 160, 125, BE, .35); sign('s_plate3', [('LINE 9', 1)], (190, 150, 60), (30, 28, 26), 320, 160, 127, BE, .35)
# ---- chalk: the price board, tonight's score
def chalk(name, w, h, draw, seed):
    im = Image.new('RGB', (w, h), (0, 0, 0)); draw(ImageDraw.Draw(im), w, h); a = np.asarray(im, np.float32) / 255; g = np.clip(nz(w, h, 2, .6, seed) + nz(w, h, 5, .5, seed + 1) + .72, 0, 1)[..., None]; b = np.array([.055, .065, .060]) * (1 + nz(w, h, 60, .5, seed + 2) + nz(w, h, 14, .25, seed + 3))[..., None] + np.clip(nz(w, h, 120, .05, seed + 4), 0, 1)[..., None]; put(name, Image.fromarray((np.clip(b + a * g * .9, 0, 1) * 255).astype(np.uint8)))
def prices(d, w, h):
    c = (236, 230, 214); text(d, (w / 2, 62), 'What we have', font(KA, 74), (240, 200, 110)); y = 146
    for a, b in (('Ferryman’s pale', '4'), ('Riverside lager', '3'), ('Something dark', '5'), ('Old Ferryman, neat', '6'), ('Whatever Hank mixes', '7'), ('Coffee', '1'), ('Coffee, if you drive', '0'), ('Peanuts', 'help yourself')): d.text((44, y), a, font=font(YA, 48), fill=c, anchor='lm'); d.text((w - 44, y), b, font=font(YA, 48), fill=(240, 200, 110), anchor='rm'); y += 57
    d.line([44, 108, w - 44, 104], fill=c, width=4)
chalk('ck_menu', 620, 620, prices, 201)
def score(d, w, h):
    c = (236, 230, 214); text(d, (w / 4, 40), 'HOME', font(SK, 44), c); text(d, (w * 3 / 4, 40), 'AWAY', font(SK, 44), c); d.line([w / 2, 20, w / 2 + 3, h - 20], fill=c, width=5); d.line([20, 76, w - 20, 74], fill=c, width=5)
    for k, L in enumerate((('301', '241', '180', '99'), ('301', '260', '215', '134'))):
        for i, t in enumerate(L): x, y = w * (.25 + .5 * k), 116 + i * 62; text(d, (x, y), t, font(SK, 54), c); d.line([x - 52, y + 4, x + 52, y - 6], fill=c, width=4) if i < len(L) - 1 else None
chalk('ck_score', 420, 380, score, 211)
# ---- the dart board's face, seen straight on
def dartboard():
    w = 760; k = w / 2 / .2255; im = Image.new('RGB', (w, w), (16, 15, 15)); d = ImageDraw.Draw(im); c = w / 2; N = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5]; C = lambda r, f: d.ellipse([c - r * k, c - r * k, c + r * k, c + r * k], fill=f)
    for r, two in ((.170, ((150, 28, 24), (24, 92, 52))), (.162, ((26, 24, 23), (214, 196, 156))), (.107, ((150, 28, 24), (24, 92, 52))), (.099, ((26, 24, 23), (214, 196, 156)))): [d.pieslice([c - r * k, c - r * k, c + r * k, c + r * k], -99 + 18 * i, -81 + 18 * i, fill=two[i % 2]) for i in range(20)]
    C(.0159, (24, 92, 52)); C(.00635, (150, 28, 24)); [text(d, (c + math.sin(i * math.pi / 10) * .196 * k, c - math.cos(i * math.pi / 10) * .196 * k), str(n), font(CA, 62), (224, 218, 204)) for i, n in enumerate(N)]; a = np.asarray(im, np.float32) / 255; r_ = np.random.default_rng(3); y, x = np.mgrid[0:w, 0:w]; rr = np.hypot(x - c, y - c) / k; a = a * (1 + nz(w, w, 2, .16, 5) + nz(w, w, 6, .10, 6))[..., None]; m = np.zeros((w, w))
    for i in range(1500): q, t = abs(r_.normal(.09, .045)), r_.normal(math.pi / 2, .9) if r_.random() < .35 else r_.uniform(0, 6.28); u, v = int(c + math.cos(t) * q * k), int(c - math.sin(t) * q * k); m[max(0, v - 1):v + 1, max(0, u - 1):u + 1] = 1 if q < .172 else 0
    a = a * (1 - .6 * m[..., None]); put('dart', Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)))
dartboard()
# ---- the jukebox's strips, coasters, bills, a map, a paper, cards, the rug
def strips():
    w, h = 512, 512; im = Image.new('RGB', (w, h), (232, 222, 196)); d = ImageDraw.Draw(im); r = np.random.default_rng(9)
    for i in range(16):
        for j in range(2): x, y = j * 256, i * 32; c = [(176, 34, 28), (30, 70, 110), (40, 100, 60), (180, 120, 30)][int(r.integers(4))]; d.rectangle([x + 3, y + 3, x + 252, y + 29], outline=c, width=2); d.line([x + 3, y + 16, x + 252, y + 16], fill=c, width=1); [d.line([x + 40 + q * 14, y + z, x + 40 + q * 14 + int(r.integers(6, 13)), y + z], fill=(44, 40, 44), width=3) for z in (10, 23) for q in range(int(r.integers(6, 13)))]; d.text((x + 10, y + 16), f'{"ABCDEFGH"[i // 2]}{i % 2 * 2 + j + 1}', font=font(BE, 18), fill=c, anchor='lm')
    put('strips', age(im, 301, .1, 0, .02, .2))
strips()
for i, (t, bg, fg) in enumerate((('THE LAST ROUND', (224, 206, 164), (130, 24, 20)), ('Ferryman’s', (18, 62, 54), (238, 206, 120)), ('RIVERSIDE', (164, 38, 26), (240, 226, 196)))): w = 200; im = Image.new('RGB', (w, w), bg); d = ImageDraw.Draw(im); d.ellipse([6, 6, w - 7, w - 7], outline=fg, width=6); d.ellipse([18, 18, w - 19, w - 19], outline=fg, width=2); text(d, (w / 2, w / 2), t, fit(t, [SL, LO, BE][i], w - 52, 60), fg); put(f'co{i}', age(im, 310 + i, .3, .1, .04, .3))
def bill_(): w, h = 320, 136; im = Image.new('RGB', (w, h), (206, 212, 186)); d = ImageDraw.Draw(im); d.rectangle([6, 6, w - 7, h - 7], outline=(56, 84, 62), width=4); d.ellipse([w / 2 - 38, h / 2 - 48, w / 2 + 38, h / 2 + 48], outline=(56, 84, 62), width=3); text(d, (w / 2, h / 2), 'V', font(CA, 70), (56, 84, 62)); [text(d, (x, y), '5', font(SL, 32), (56, 84, 62)) for x in (30, w - 30) for y in (28, h - 28)]; put('cash', age(im, 330, .2, 0, .05))
bill_()
def paper():
    w, h = 420, 560; im = Image.new('RGB', (w, h), (214, 206, 188)); d = ImageDraw.Draw(im); r = np.random.default_rng(2); text(d, (w / 2, 38), 'The Vesper Evening', font(CA, 46), (24, 22, 22)); d.line([14, 66, w - 14, 66], fill=(24, 22, 22), width=3); text(d, (w / 2, 98), 'STORM SEASON COMES EARLY', fit('STORM SEASON COMES EARLY', SL, w - 30, 40), (24, 22, 22)); d.rectangle([16, 128, 262, 300], fill=(120, 116, 108)); d.polygon([(70, 128), (210, 128), (152, 270), (132, 270)], fill=(52, 50, 50)); d.rectangle([16, 268, 262, 300], fill=(70, 66, 60))
    for x0, y0 in ((276, 128), (16, 314), (146, 314), (276, 314)):
        for y in range(y0, h - 18 if y0 > 200 else 300, 9): d.line([x0, y, x0 + int(r.integers(86, 122)), y], fill=(92, 88, 82), width=3)
    put('paper', age(im, 340, .16, 0, .03, .25, 1))
paper()
def rug():   # worn, woven, two borders and a field of diamonds
    w, h = 900, 620; y, x = np.mgrid[0:h, 0:w]; e = np.minimum(np.minimum(x, w - 1 - x), np.minimum(y, h - 1 - y)); R, N_, G, O = np.array([.36, .050, .040]), np.array([.045, .060, .110]), np.array([.62, .50, .32]), np.array([.55, .20, .06]); a = np.zeros((h, w, 3)) + R; q = lambda m, c: a.__setitem__(m, c); u = (np.abs((x - w / 2) % 88 - 44) + np.abs((y - h / 2) % 88 - 44) * 1.); q(u < 30, N_); q(u < 20, G); q(u < 13, R); q(u < 6, O); D = np.abs(x - w / 2) / 1.55 + np.abs(y - h / 2); q(D < 190, N_); q(D < 178, R); q((D < 150) & (D % 24 < 8), G); q(D < 60, O); q(D < 40, N_)
    b = e < 92; a[b] = N_; t = np.where(np.minimum(x, w - 1 - x) < np.minimum(y, h - 1 - y), y, x); z = np.abs((t % 56) - 28) + np.abs(e - 50) * 1.3; q(b & (z < 24), O); q(b & (z < 15), G); q(b & (z < 7), R); [q((e > p) & (e < p + 7), G) for p in (8, 86)]; a = a * (1 + nz(w, h, 2, .22, 7) + nz(w, h, 40, .18, 8))[..., None]; wear = np.clip(nz(w, h, 70, 1.1, 9) + nz(w, h, 6, .5, 10) - .1, 0, 1)[..., None]; a = a * (1 - .55 * wear) + np.array([.34, .28, .21]) * .55 * wear; put('rug', Image.fromarray((np.clip(a, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)))
rug()
def map_():   # the river towns, with the places somebody has marked
    w, h = 620, 440; im = Image.new('RGB', (w, h), (222, 212, 180)); d = ImageDraw.Draw(im); r = np.random.default_rng(6); [d.line([(x, 0), (x + int(r.integers(-30, 30)), h)], fill=(196, 180, 140), width=2) for x in range(30, w, 62)]; [d.line([(0, y), (w, y + int(r.integers(-20, 20)))], fill=(196, 180, 140), width=2) for y in range(30, h, 56)]; P = [(0, 300), (120, 270), (220, 300), (330, 230), (430, 250), (620, 150)]; d.line(P, fill=(120, 160, 180), width=16, joint='curve'); d.line([(0, 90), (220, 160), (420, 150), (620, 60)], fill=(180, 60, 40), width=5); [(d.ellipse([x - 6, y - 6, x + 6, y + 6], fill=(40, 36, 34)), d.text((x + 10, y - 4), t, font=font(YA, 26), fill=(40, 36, 34), anchor='ls')) for x, y, t in ((220, 160, 'VESPER'), (96, 116, 'Linden'), (430, 150, 'Bluff'), (520, 96, 'Sutter'))]; [d.line(p, fill=(170, 20, 20), width=4) for p in ([(300, 90), (330, 120)], [(330, 90), (300, 120)])]; d.arc([150, 60, 480, 330], 200, 330, fill=(170, 20, 20), width=4); text(d, (400, 380), 'not again', font(KA, 34), (170, 20, 20)); put('map', age(im, 350, .2, .1, .03, .3, 2))
map_()
def deck(): w, h = 180, 252; im = Image.new('RGB', (w, h), (236, 232, 222)); d = ImageDraw.Draw(im); d.rectangle([12, 12, w - 13, h - 13], fill=(140, 24, 22)); [d.line([(x, 12), (x + 240, 252)], fill=(220, 180, 160), width=2) for x in range(-240, 180, 16)]; [d.line([(x, 252), (x + 240, 12)], fill=(220, 180, 160), width=2) for x in range(-240, 180, 16)]; put('card', im)
deck()
for i in range(8): r = np.random.default_rng(400 + i); w = 170; bg = [(20, 20, 22), (190, 40, 30), (230, 190, 60), (30, 90, 120), (230, 226, 214), (40, 110, 60), (110, 40, 110), (220, 110, 40)][i]; fg = (242, 236, 220) if sum(bg) < 380 else (20, 20, 22); im = Image.new('RGB', (w, w), bg); d = ImageDraw.Draw(im); t = ['LOUD', '11:40', 'NO.', 'LINE 9', 'I SAW IT', 'GRAVITY', 'CORA', 'LUCKY'][i]; d.ellipse([10, 10, w - 11, w - 11], outline=fg, width=5) if i % 2 else d.rectangle([10, 10, w - 11, w - 11], outline=fg, width=5); text(d, (w / 2, w / 2), t, fit(t, [BE, SL, KA][i % 3], w - 44, 60), fg); put(f'st{i}', age(im, 410 + i, .2, .35, .04))
json.dump(cells, open(H + '/tex/bar-pics.json', 'w')); sheet.save(H + '/tex/bar-pics.png'); print('used', cur, len(cells))
