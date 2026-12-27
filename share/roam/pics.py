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
put('white', Image.new('RGB', (32, 32), (255, 255, 255))); sheet.save(H + '/tex/pics.png'); json.dump(cells, open(H + '/tex/pics.json', 'w')); print(cur)
