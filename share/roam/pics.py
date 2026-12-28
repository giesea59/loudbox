"""Everything printed or painted by hand in the lane, on one sheet: pics.png (4096 x 4096) and pics.json (name: x0 y0 x1 y1 in shares, y up)."""
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
import numpy as np, json, math, glob, subprocess, os, sys
H = os.path.dirname(os.path.abspath(__file__)); S = 4096; sheet = Image.new('RGB', (S, S), (90, 88, 84)); cells = {}; rng = np.random.default_rng(11); cur = [0, 0, 0]
def font(name, px):
    f = subprocess.run(['fc-match', '-f', '%{file}|%{index}', name], capture_output=True, text=True).stdout.split('|'); return ImageFont.truetype(f[0], px, index=int(f[1]) if f[1].isdigit() and int(f[1]) < 50 else 0)
def put(name, im):
    w, h = im.size; 
    if cur[0] + w > S: cur[0] = 0; cur[1] += cur[2]; cur[2] = 0
    x, y = cur[0], cur[1]; assert y + h <= S, name; sheet.paste(im.convert('RGB'), (x, y)); cur[0] += w; cur[2] = max(cur[2], h); e = 1.5; cells[name] = [(x + e) / S, 1 - (y + h - e) / S, (x + w - e) / S, 1 - (y + e) / S]
def nz(w, h, k, amp, seed=0): r = np.random.default_rng(seed); a = Image.fromarray((r.random((max(2, h // k), max(2, w // k))) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC); return (np.asarray(a, np.float32) / 255 - .5) * 2 * amp
def age(im, seed, dirt=.18, scratch=.0, fade=.06):
    a = np.asarray(im.convert('RGB'), np.float32) / 255; h, w = a.shape[:2]; k = 1 + nz(w, h, 90, dirt * .5, seed) + nz(w, h, 17, dirt * .3, seed + 1) + nz(w, h, 2, .04, seed + 2); a = a * k[..., None]; a = a * (1 - fade) + fade * .55
    if scratch: m = np.clip((nz(w, h, 9, 1, seed + 3) + nz(w, h, 3, .8, seed + 4) - (1.45 - scratch)) * 6, 0, 1)[..., None]; a = a * (1 - m) + m * np.array([.30, .22, .15])
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
def text(d, xy, s, f, fill, track=0, anchor='mm'):
    if not track: d.text(xy, s, font=f, fill=fill, anchor=anchor); return
    w = sum(f.getlength(c) + track for c in s) - track; x = xy[0] - w / 2
    for c in s: d.text((x, xy[1]), c, font=f, fill=fill, anchor='lm'); x += f.getlength(c) + track
def fascia(name, title, sub, bg, fg, f1, f2='Carlito', w=2048, h=300, track=6, shade=None, size=.62):
    im = Image.new('RGB', (w, h), bg); d = ImageDraw.Draw(im); F1 = font(f1, int(h * size)); y = h * (.42 if sub else .5)
    if shade: text(d, (w / 2 + 7, y + 7), title, F1, shade, track)
    text(d, (w / 2, y), title, F1, fg, track)
    if sub: text(d, (w / 2, h * .82), sub, font(f2, int(h * .17)), fg, 9)
    d.rectangle([16, 16, w - 17, h - 17], outline=fg, width=4); put(name, age(im, hash(name) % 999, .22, .32))
fascia('f_records', 'LOUD & CLEAR', 'RECORDS   TAPES   REPAIRS', (26, 40, 58), (226, 205, 160), 'Caladea:bold', shade=(8, 12, 20)); fascia('f_clocks', 'half past', 'clocks and watches', (196, 186, 160), (120, 30, 36), 'Bitstream Charter:bold:italic', 'Caladea:italic', shade=(150, 138, 110)); fascia('f_toys', 'TIN COMET TOYS', 'small things that move', (150, 38, 26), (240, 196, 92), 'Inter Display:black', shade=(70, 14, 10)); fascia('f_bar', 'The Low Note', None, (18, 16, 17), (198, 160, 92), 'Caladea:bold:italic', shade=(0, 0, 0), size=.7)
fascia('f_laundry', 'ROCKET LAUNDRY', 'OPEN ALL NIGHT', (206, 214, 214), (176, 36, 40), 'Inter Display:extrabold'); fascia('f_oven', 'NIGHT OVEN', 'BREAD FROM 3 AM', (214, 150, 52), (48, 24, 14), 'Inter Display:black')
def sleeve(i):
    r = np.random.default_rng(100 + i); n = 256; P = [(222, 206, 170), (30, 34, 48), (176, 48, 36), (36, 92, 96), (222, 150, 46), (70, 48, 84), (236, 232, 222), (20, 20, 22), (96, 128, 88), (200, 104, 92), (60, 82, 130)]; a, b, c = [P[k] for k in r.choice(len(P), 3, replace=False)]; im = Image.new('RGB', (n, n), a); d = ImageDraw.Draw(im); k = i % 9
    if k == 0: [d.ellipse([n / 2 - q, n * .56 - q, n / 2 + q, n * .56 + q], outline=b, width=7) for q in range(12, 104, 18)]
    elif k == 1: d.rectangle([0, n * .5, n, n], fill=b); d.ellipse([84, 62, 172, 150], fill=c); [d.line([0, y, n, y], fill=a, width=3) for y in range(140, 256, 14)]
    elif k == 2: [d.polygon([(x, n), (x + 26, n), (n / 2 + (x - 118) * .2, 70)], fill=b if (x // 32) % 2 else c) for x in range(-20, 270, 32)]
    elif k == 3: [d.rectangle([20 + x * 56, 60 + y * 46, 66 + x * 56, 98 + y * 46], fill=[b, c][(x * 3 + y * 5 + i) % 2]) for x in range(4) for y in range(4)]
    elif k == 4: x0 = 128; d.polygon([(x0 - 60, n), (x0 - 48, 150), (x0 - 20, 128), (x0 + 20, 128), (x0 + 48, 150), (x0 + 60, n)], fill=b); d.ellipse([x0 - 32, 60, x0 + 32, 138], fill=b); d.ellipse([x0 + 6, 74, x0 + 14, 82], fill=a)
    elif k == 5: [d.line([(x, 60 + 60 * (1 + math.sin(x * .05 + j * .5)) + j * 10) for x in range(0, 260, 6)], fill=[b, c][j % 2], width=6) for j in range(7)]
    elif k == 6: [d.rectangle([24 + j * 14, 200 - q, 32 + j * 14, 200], fill=b) for j, q in enumerate(r.uniform(14, 120, 15))]
    elif k == 7: d.ellipse([-60, 90, 190, 340], fill=b); d.ellipse([120, 40, 230, 150], fill=c)
    else: [d.polygon([(r.uniform(0, n), r.uniform(50, n)) for _ in range(3)], fill=[b, c][j % 2]) for j in range(6)]
    W = ['NIGHT FERRY', 'SLOW SUNDAY', 'THE ALDERS', 'BLUE HOUR', 'OSTERA', 'GLASS ORCHARD', 'NORTH PIER', 'HUSH', 'MINOR MOON', 'PAPER BOATS', 'SIDE B', 'LAST TRAM', 'VERBENA', 'WIDE AWAKE'][int(r.integers(14))]; f = font(['Inter Display:black', 'Caladea:bold', 'Bitstream Charter:bold', 'Inter:light'][int(r.integers(4))], 30); d.text((14, 12), W, font=f, fill=c if k not in (1, 7) else b); return age(im, i, .12, .0, .05)
for i in range(64): put(f's{i}', sleeve(i))
def clock(i):
    n = 340; r = np.random.default_rng(i); bg = [(236, 230, 212), (244, 242, 236), (28, 30, 34), (214, 196, 156), (52, 84, 82), (226, 218, 200), (160, 40, 34), (240, 238, 228)][i % 8]; fg = (24, 22, 20) if sum(bg) > 380 else (232, 222, 196); im = Image.new('RGB', (n * 2, n * 2), bg); d = ImageDraw.Draw(im); c = n
    for m in range(60): a = m * math.pi / 30; r0 = .90 if m % 5 else .84; d.line([c + math.sin(a) * n * r0, c - math.cos(a) * n * r0, c + math.sin(a) * n * .94, c - math.cos(a) * n * .94], fill=fg, width=3 if m % 5 else 8)
    f = font(['Bitstream Charter', 'Inter Display:bold', 'Caladea:bold', 'DejaVu Serif'][i % 4], 88 if i % 3 else 74); rom = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
    for h in range(12):
        if i % 4 == 3 and h % 3: continue
        a = h * math.pi / 6; t = rom[h] if i % 3 == 0 else str(h or 12); d.text((c + math.sin(a) * n * .70, c - math.cos(a) * n * .70), t, font=f, fill=fg, anchor='mm')
    if i % 2 == 0: d.ellipse([c - n * .97, c - n * .97, c + n * .97, c + n * .97], outline=fg, width=4)
    d.text((c, c + n * .34), ['half past', 'Verbena', 'Alder & Co.', 'Harbor'][i % 4], font=font('Caladea:italic', 34), fill=fg, anchor='mm'); return age(im.resize((n, n), Image.LANCZOS), 50 + i, .10, 0, .03)
for i in range(12): put(f'c{i}', clock(i))
B = Image.open(os.environ.get('LOUDBOX', '../../') + 'games/race-x-bits.webp').convert('RGB')
for n, (x, y) in dict(cat=(0, 6), trains=(1, 6), room=(2, 6), loud=(3, 6), swap=(0, 7), nopark=(1, 7), dance=(2, 7), drummer=(3, 7), tonight=(0, 4), live=(2, 4)).items(): put('p_' + n, B.crop((x * 512, y * 512, x * 512 + 512, y * 512 + 512)).resize((400, 400), Image.LANCZOS))
def toybox(i):
    r = np.random.default_rng(300 + i); P = [(196, 40, 32), (240, 184, 48), (30, 96, 140), (238, 230, 210), (46, 120, 84), (24, 28, 44), (226, 112, 40)]; a, b, c = [P[k] for k in r.choice(7, 3, replace=False)]; im = Image.new('RGB', (340, 220), a); d = ImageDraw.Draw(im); [d.polygon([(170, 110), (170 + 400 * math.cos(t), 110 + 400 * math.sin(t)), (170 + 400 * math.cos(t + .2), 110 + 400 * math.sin(t + .2))], fill=b) for t in np.arange(0, 6.28, .4)] if i % 3 == 0 else d.rectangle([0, 150, 340, 220], fill=b); d.ellipse([110, 60, 230, 180], fill=c)
    if i % 2: d.rectangle([140, 90, 200, 150], fill=a); d.rectangle([150, 100, 163, 113], fill=b); d.rectangle([177, 100, 190, 113], fill=b)
    else: d.polygon([(170, 66), (196, 130), (190, 168), (150, 168), (144, 130)], fill=b)
    text(d, (170, 30), ['ROBO', 'STAR 7', 'COMET', 'EXPRESS', 'MOON CAR', 'ZEPP'][i % 6], font('Inter Display:black', 40), (250, 246, 230) if sum(a) < 420 else (30, 24, 20)); return age(im, 400 + i, .1)
for i in range(12): put(f't{i}', toybox(i))
def label(i): r = np.random.default_rng(600 + i); im = Image.new('RGB', (128, 128), [(232, 222, 196), (30, 28, 26), (150, 32, 28), (214, 180, 110), (40, 70, 56), (238, 236, 228)][i % 6]); d = ImageDraw.Draw(im); f = (40, 30, 24) if i % 6 in (0, 3, 5) else (226, 200, 140); d.rectangle([6, 6, 121, 121], outline=f, width=3); d.text((64, 44), 'ABKMRS'[i % 6], font=font('Caladea:bold', 52), fill=f, anchor='mm'); [d.line([24, y, 104, y], fill=f, width=3) for y in (82, 92, 102)]; return age(im, 700 + i, .12)
for i in range(12): put(f'l{i}', label(i))
im = Image.new('RGB', (512, 512), (12, 12, 13)); d = ImageDraw.Draw(im); [d.ellipse([256 - q, 256 - q, 256 + q, 256 + q], outline=(int(17 + 9 * (q % 7 == 0) + 5 * (q % 3)),) * 3) for q in range(90, 250)]; d.ellipse([168, 168, 344, 344], fill=(196, 62, 40)); d.ellipse([176, 176, 336, 336], outline=(236, 214, 170), width=3); d.text((256, 214), 'SIDE B', font=font('Inter Display:black', 26), fill=(240, 222, 180), anchor='mm'); d.text((256, 300), 'NIGHT FERRY', font=font('Inter:medium', 16), fill=(240, 222, 180), anchor='mm'); d.ellipse([248, 248, 264, 264], fill=(8, 8, 8)); put('disc', im)
im = Image.new('RGB', (512, 256), (236, 214, 160)); d = ImageDraw.Draw(im); [d.line([256 + math.sin(a) * 150, 250 - math.cos(a) * 150, 256 + math.sin(a) * 175, 250 - math.cos(a) * 175], fill=(30, 24, 20) if a < .35 else (190, 30, 24), width=6) for a in np.arange(-.9, .91, .15)]; d.arc([106, 100, 406, 400], 218, 322, fill=(30, 24, 20), width=4); d.text((256, 190), 'VU', font=font('Inter:bold', 44), fill=(30, 24, 20), anchor='mm'); put('vu', im)
put('open', (lambda im, d: (d.text((200, 100), 'come in', font=font('Caladea:bold:italic', 84), fill=(120, 28, 26), anchor='mm'), d.text((200, 170), 'we are up', font=font('Caladea:italic', 38), fill=(60, 50, 40), anchor='mm'), age(im, 5, .15))[-1])(*(lambda i: (i, ImageDraw.Draw(i)))(Image.new('RGB', (400, 220), (232, 224, 204)))))
for n, t, u, bg, fg, f in (('f_books', 'HARROW BOOKS', 'NEW AND SECOND HAND', (34, 58, 50), (226, 206, 160), 'Caladea:bold'), ('f_noodle', 'MIDNIGHT NOODLES', 'SIT DOWN OR TAKE AWAY', (142, 34, 28), (244, 214, 150), 'Inter Display:black'), ('f_thread', 'Button & Thread', 'alterations while you wait', (190, 182, 164), (52, 44, 66), 'Bitstream Charter:bold:italic'), ('f_fern', 'FERN & CO.', 'FLOWERS', (62, 84, 66), (236, 228, 200), 'Bitstream Charter:bold')): fascia(n, t, u, bg, fg, f, 'Carlito', 1024, 150, 3)
# ---- the lane's papers: written by hand, stuck on, thrown away
HAND = dict(A='0,0 .35,1 .7,0;.13,.36 .57,.36', B='0,0 0,1 .4,.95 .5,.75 .4,.55 .04,.5 .5,.45 .6,.25 .45,.02 0,0', C='.62,.84 .4,1 .12,.86 0,.5 .12,.12 .38,0 .64,.14', D='0,0 0,1 .4,.92 .62,.5 .4,.06 0,0', E='.56,1 0,1 0,0 .58,0;0,.52 .46,.52', F='.56,1 0,1 0,0;0,.52 .44,.52', G='.62,.84 .4,1 .12,.86 0,.5 .12,.12 .38,0 .62,.14 .64,.44 .36,.44', H='0,1 0,0;.6,1 .6,0;0,.5 .6,.5', I='.05,1 .05,0', J='.42,1 .42,.2 .28,0 .08,.06 0,.24', K='0,1 0,0;.56,1 .02,.44 .6,0', L='0,1 0,0 .54,0', M='0,0 .06,1 .38,.3 .7,1 .78,0', N='0,0 0,1 .58,0 .6,1', O='.32,1 .06,.82 0,.46 .12,.08 .36,0 .6,.16 .66,.52 .54,.88 .3,1', P='0,0 0,1 .42,.96 .54,.74 .4,.5 .02,.46', Q='.32,1 .06,.82 0,.46 .12,.08 .36,0 .6,.16 .66,.52 .54,.88 .3,1;.4,.24 .72,-.08', R='0,0 0,1 .42,.96 .54,.74 .4,.5 .02,.48 .58,0', S='.54,.86 .3,1 .06,.84 .1,.6 .46,.42 .54,.18 .3,0 0,.12', T='0,1 .66,1;.33,1 .33,0', U='0,1 .02,.2 .2,0 .44,.04 .56,.24 .58,1', V='0,1 .3,0 .62,1', W='0,1 .18,0 .4,.7 .6,0 .8,1', X='0,1 .58,0;.58,1 0,0', Y='0,1 .3,.5 .6,1;.3,.5 .28,0', Z='0,1 .56,1 0,0 .58,0')
HAND.update({'8': '.5,.84 .28,1 .08,.8 .46,.34 .3,0 .06,.22 .5,.78', '6': '.46,.96 .14,.6 .04,.24 .24,0 .5,.2 .36,.46 .08,.32', '0': HAND['O'], '1': '.02,.8 .2,1 .2,0', '2': '.02,.8 .2,1 .46,.9 .44,.6 0,0 .54,0', '5': '.5,1 .08,1 .04,.56 .36,.6 .52,.34 .34,.04 0,.08', '4': '.4,0 .4,1 0,.34 .56,.34', '7': '0,1 .54,1 .18,0', '9': '.5,.7 .3,.5 .06,.66 .14,.94 .42,.98 .5,.7 .38,0', '3': '.04,.92 .3,1 .48,.8 .22,.54 .5,.3 .3,0 0,.1', '.': '.04,.02 .07,0', ',': '.08,.06 .02,-.16', "'": '.06,1 .03,.8', '-': '.05,.45 .4,.47', '!': '.06,1 .05,.3;.05,.04 .06,0', '?': '.02,.8 .2,1 .44,.84 .24,.5 .22,.3;.22,.04 .23,0', ':': '.05,.62 .06,.58;.05,.1 .06,.06'})
def scrawl(im, x, y, s, h, ink, wd, seed, slant=.10):
    """a line of capitals written with a pen, no letter twice the same"""
    r = np.random.default_rng(seed); Z = 3; lay = Image.new('L', (im.size[0] * Z, im.size[1] * Z), 0); d = ImageDraw.Draw(lay); up = 0.
    for c in s:
        if c == ' ': x += h * r.uniform(.42, .58); continue
        k = h * r.uniform(.90, 1.08); up = up * .7 + r.normal(0, h * .022); tl = slant + r.normal(0, .05); w = 0
        for st in HAND[c].split(';'):
            q = [tuple(map(float, a.split(','))) for a in st.split()]; w = max(w, max(a for a, _ in q)); q = [(a + r.normal(0, .025), b + r.normal(0, .025)) for a, b in q]; P = []
            for i in range(len(q) - 1):   # a pen goes round corners
                a0, a1, a2, a3 = q[max(i - 1, 0)], q[i], q[i + 1], q[min(i + 2, len(q) - 1)]
                for t in np.linspace(0, 1, 7)[:-1] if i < len(q) - 2 else np.linspace(0, 1, 7): f = [.5 * (2 * a1[j] + (a2[j] - a0[j]) * t * .6 + (-.6 * (a2[j] - a0[j]) * 2 + 6 * (a2[j] - a1[j]) - .6 * (a3[j] - a1[j])) * t * t + (.6 * (a2[j] - a0[j]) - 4 * (a2[j] - a1[j]) + .6 * (a3[j] - a1[j])) * t ** 3) for j in (0, 1)]; P.append(f)
            P = [((x + (a + b * tl) * k) * Z, (y - b * k + up) * Z) for a, b in P]; d.line(P, fill=255, width=max(1, int(wd * Z)), joint='curve'); [d.ellipse([a - wd * Z / 2, b - wd * Z / 2, a + wd * Z / 2, b + wd * Z / 2], fill=255) for a, b in (P[0], P[-1])]
        x += (w + r.uniform(.17, .27)) * k
    im.paste(Image.new('RGB', im.size, ink), (0, 0), lay.resize(im.size, Image.LANCZOS)); return x
def note(name, w, h, bg, L, seed, ink=(24, 30, 70), wd=4., rule=0, tape=True):
    im = Image.new('RGB', (w, h), bg); d = ImageDraw.Draw(im); [d.line([0, y, w, y], fill=(168, 186, 206), width=1) for y in range(rule, h, rule)] if rule else None
    for i, (x, y, s, k) in enumerate(L): scrawl(im, x, y, s, k, ink, wd * k / 34, seed + i)
    if tape: [d.polygon([(x - 26, 0), (x + 24, 0), (x + 22, 20), (x - 24, 24)], fill=(206, 196, 158)) for x in (34, w - 34)]
    put(name, age(im, seed, .14, 0, .03))
cur[:] = [0, 3550, 0]
def gig(i, w=283, h=400):
    """what bands put up: six of them, none like the other"""
    r = np.random.default_rng(900 + i); im = Image.new('RGB', (w, h)); d = ImageDraw.Draw(im); C = lambda s, f, px, y, c, x=w / 2, t=0: text(d, (x, y), s, font(f, px), c, t)
    if i == 0: d.rectangle([0, 0, w, h], fill=(222, 210, 180)); [d.arc([w / 2 - q, 210 - q, w / 2 + q, 210 + q], 180, 360, fill=(170, 46, 30), width=9) for q in range(18, 132, 17)]; d.rectangle([0, 211, w, 252], fill=(28, 52, 74)); [d.line([0, y, w, y + 3], fill=(70, 110, 128), width=2) for y in range(218, 250, 8)]; C('NIGHT FERRY', 'Inter Display:black', 35, 44, (28, 52, 74)); C('one evening only', 'Caladea:italic', 23, 288, (28, 52, 74)); C('THE LOW NOTE', 'Inter:bold', 17, 340, (170, 46, 30), t=4); C('doors at eight', 'Caladea:italic', 18, 368, (60, 56, 50))
    elif i == 1: d.rectangle([0, 0, w, h], fill=(26, 24, 30)); [d.ellipse([w / 2 - 90 + 22 * math.cos(t), 150 - 90 + 22 * math.sin(t), w / 2 + 90 + 22 * math.cos(t), 150 + 90 + 22 * math.sin(t)], outline=c, width=5) for t, c in ((0, (230, 60, 46)), (2.1, (62, 170, 160)), (4.2, (238, 186, 60)))]; C('GLASS', 'Inter Display:black', 58, 284, (240, 232, 214)); C('ORCHARD', 'Inter Display:light', 47, 334, (240, 232, 214)); C('second set by request', 'Caladea:italic', 18, 374, (160, 150, 140))
    elif i == 2:
        d.rectangle([0, 0, w, h], fill=(214, 140, 44)); [d.rectangle([40 + j * 26, 230 - q, 58 + j * 26, 230], fill=(38, 26, 30)) for j, q in enumerate((40, 96, 150, 60, 176, 120, 84, 30))]; d.rectangle([28, 238, w - 28, 243], fill=(38, 26, 30)); C('SLOW', 'Bitstream Charter:bold', 62, 282, (38, 26, 30)); C('SUNDAY', 'Bitstream Charter:bold', 50, 336, (38, 26, 30)); C('EVERY WEEK UNTIL SPRING', 'Inter:semibold', 13, 376, (38, 26, 30), t=2)
    elif i == 3:   # somebody at a double bass, all shadow
        d.rectangle([0, 0, w, h], fill=(38, 74, 88)); d.ellipse([54, 40, 230, 216], fill=(226, 200, 142)); K = (16, 20, 26); d.ellipse([112, 78, 146, 116], fill=K); d.polygon([(104, 118), (156, 116), (168, 200), (160, 330), (138, 330), (132, 232), (118, 330), (96, 330), (98, 200)], fill=K); d.ellipse([150, 200, 222, 270], fill=K); d.ellipse([142, 248, 232, 336], fill=K); d.line([186, 210, 164, 62], fill=K, width=9); d.line([150, 130, 176, 128], fill=K, width=14); d.line([152, 146, 196, 226], fill=K, width=13); d.rectangle([0, 330, w, h], fill=K); C('T H E   A L D E R S', 'Caladea:bold', 23, 362, (226, 200, 142))
    elif i == 4:   # the moon, five nights of it
        d.rectangle([0, 0, w, h], fill=(150, 176, 158)); K = (30, 34, 52)
        for j in range(5): y = 92 + j * 47; d.ellipse([w / 2 - 21, y - 21, w / 2 + 21, y + 21], fill=(238, 230, 204)); q = (j - 2) * 15; d.ellipse([w / 2 - 21 + q, y - 21, w / 2 + 21 + q, y + 21], fill=(150, 176, 158)) if j != 2 else None
        C('MINOR MOON', 'Inter Display:extrabold', 36, 38, K); C('songs for walking home', 'Caladea:italic', 24, 332, K); C('ALL MONTH', 'Inter:bold', 15, 370, (150, 44, 40), t=5)
    else: d.rectangle([0, 0, w, h], fill=(52, 44, 40)); [d.line([(x, 60 + j * 11 + 26 * math.sin(x * .03 + j * .23) * math.exp(-((x - 150) / 70) ** 2)) for x in range(24, w - 22, 4)], fill=(224, 214, 196), width=2) for j in range(18)]; C('HUSH', 'Inter Display:thin', 78, 306, (224, 214, 196)); C('PLEASE DO NOT CLAP', 'Inter:medium', 13, 366, (170, 156, 140), t=2)
    return age(im, 930 + i, .16, .05, .06)
for i in range(6): put(f'g{i}', gig(i))
im = Image.new('RGB', (290, 400), (198, 192, 178)); d = ImageDraw.Draw(im); text(d, (145, 30), 'The Evening Lamp', font('Caladea:bold', 32), (40, 38, 36)); d.line([12, 52, 278, 52], fill=(60, 58, 54), width=2); r = np.random.default_rng(5); d.rectangle([14, 100, 146, 190], fill=(120, 116, 108)); d.ellipse([40, 112, 90, 188], fill=(70, 68, 64)); text(d, (145, 76), 'RAIN STAYS A WHILE', font('Inter Display:extrabold', 22), (44, 42, 40))
for c in range(4):
    for y in range(200 if c < 2 else 102, 392, 6): d.line([14 + c * 67, y, 14 + c * 67 + (58 if r.random() > .14 else r.uniform(10, 50)), y], fill=(112, 108, 102), width=2)
put('news', age(im, 41, .30, 0, .1))
im = Image.new('RGB', (470, 400), (26, 30, 28)); d = ImageDraw.Draw(im)
for i, (a, b) in enumerate((('OLD FASHIONED', '9'), ('BLACK VELVET', '7'), ('LAST TRAM', '8'), ('CIDER, HOT', '5'), ('COFFEE', '2'), ('WATER', '0'))): c = [(232, 228, 214), (238, 206, 120), (232, 228, 214), (228, 150, 132), (232, 228, 214), (160, 200, 206)][i]; scrawl(im, 26, 132 + i * 46, a, 27, c, 3.1, 60 + i, .06); scrawl(im, 404, 132 + i * 46, b, 27, c, 3.1, 80 + i, .06)
scrawl(im, 118, 72, 'TONIGHT', 44, (238, 206, 120), 5., 59, .04); d.line([110, 84, 356, 80], fill=(238, 206, 120), width=3); put('menu', age(im, 77, .34, 0, .07))
note('n_back', 300, 210, (238, 232, 200), [(26, 76, 'BACK IN 10 MIN', 26), (26, 122, 'RING THE BELL', 28), (26, 168, 'RING IT TWICE', 28)], 21, (30, 34, 90))
note('n_tuner', 290, 220, (240, 238, 230), [(26, 72, 'PIANO TUNER', 28), (26, 118, 'WANTED', 36), (26, 160, 'PAID IN SOUP', 24), (26, 196, 'ASK INSIDE', 22)], 31, (150, 26, 28))
im = Image.new('RGB', (280, 400), (240, 238, 232)); d = ImageDraw.Draw(im); scrawl(im, 40, 66, 'LOST CAT', 33, (24, 24, 28), 4.6, 45); d.rectangle([52, 88, 228, 232], fill=(126, 122, 118)); d.ellipse([92, 118, 188, 226], fill=(58, 56, 58)); d.ellipse([106, 100, 174, 164], fill=(66, 64, 66)); d.polygon([(110, 118), (112, 88), (134, 108)], fill=(66, 64, 66)); d.polygon([(170, 118), (168, 88), (146, 108)], fill=(66, 64, 66)); [d.ellipse([x - 5, 126, x + 5, 136], fill=(214, 200, 90)) for x in (126, 154)]; scrawl(im, 30, 268, 'GREY. PROUD.', 24, (24, 24, 28), 3., 46); scrawl(im, 30, 300, 'ANSWERS TO', 24, (24, 24, 28), 3., 47); scrawl(im, 30, 334, 'NOBODY', 28, (150, 26, 28), 3.6, 48); [d.line([x, 350, x, 400], fill=(150, 148, 144), width=2) for x in range(28, 280, 28)]; d.rectangle([85, 351, 111, 400], fill=(98, 62, 46)); d.rectangle([197, 351, 251, 400], fill=(98, 62, 46)); put('n_cat', age(im, 49, .16, 0, .04))
cur[0] = 0; cur[1] += cur[2]; cur[2] = 0
def sticker(i):
    n = 130; P = [((230, 60, 44), (246, 238, 220)), ((26, 26, 30), (244, 208, 70)), ((246, 240, 226), (30, 80, 120)), ((60, 160, 140), (22, 26, 30)), ((242, 188, 52), (34, 28, 26)), ((240, 236, 228), (200, 44, 40)), ((92, 64, 130), (240, 214, 230)), ((238, 238, 234), (30, 30, 30))]; a, b = P[i % 8]; im = Image.new('RGB', (n, n), a); d = ImageDraw.Draw(im)
    if i % 8 == 0: [d.ellipse([65 - q, 65 - q, 65 + q, 65 + q], outline=b, width=6) for q in (52, 36, 20)]
    elif i % 8 == 1: d.polygon([(78, 10), (34, 72), (62, 72), (50, 120), (98, 52), (68, 52)], fill=b)
    elif i % 8 == 2: text(d, (65, 46), 'SIDE', font('Inter Display:black', 40), b); text(d, (65, 88), 'B', font('Inter Display:black', 50), b)
    elif i % 8 == 3: d.ellipse([20, 20, 110, 110], fill=(236, 226, 190)); [d.ellipse([x - 6, 48, x + 6, 66], fill=b) for x in (50, 80)]; d.arc([40, 44, 90, 92], 20, 160, fill=b, width=6)
    elif i % 8 == 4: text(d, (65, 40), 'loud', font('Caladea:bold:italic', 46), b); text(d, (65, 86), 'est. tonight', font('Inter:semibold', 17), b)
    elif i % 8 == 5: d.polygon([(65, 14), (82, 60), (78, 104), (52, 104), (48, 60)], fill=b); d.polygon([(48, 78), (30, 112), (52, 104)], fill=b); d.polygon([(82, 78), (100, 112), (78, 104)], fill=b)
    elif i % 8 == 6: text(d, (65, 40), 'HUSH', font('Inter Display:black', 38), b); d.rectangle([16, 70, 114, 76], fill=b); text(d, (65, 98), 'HUSH HUSH', font('Inter:bold', 17), b)
    else: d.rectangle([8, 8, 122, 122], outline=b, width=4); scrawl(im, 18, 62, 'HELLO', 23, b, 4, 5 + i); scrawl(im, 20, 104, 'I AM LATE', 13, (200, 44, 40), 2.6, 6 + i)
    return age(im, 800 + i, .3, .22 if i > 7 else .08, .08)
for i in range(16): put(f'k{i}', sticker(i))
note('n_free', 250, 128, (240, 226, 96), [(22, 58, 'FREE. TAKE ONE', 20), (22, 104, 'NOT THE CRATE', 19)], 91, (24, 24, 28), 5, tape=False)
im = Image.new('RGB', (190, 128), (236, 234, 226)); d = ImageDraw.Draw(im); [d.rectangle([12 + x * 4, 78, 12 + x * 4 + int(w_), 118], fill=(24, 24, 24)) for x, w_ in enumerate(np.random.default_rng(3).integers(0, 4, 40)) if w_]; d.text((12, 10), 'LOUD & CLEAR', font=font('Inter:bold', 20), fill=(30, 30, 30)); d.text((12, 38), 'handle like eggs', font=font('Inter', 17), fill=(60, 60, 60)); put('parcel', age(im, 92, .12))
put('white', Image.new('RGB', (32, 32), (255, 255, 255))); sheet.save(H + '/tex/pics.png'); json.dump(cells, open(H + '/tex/pics.json', 'w')); print(cur)
