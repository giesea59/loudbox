# pics.py: the one sheet of pictures of the new streets (town/roam/crown-pics.webp, 4096 x 2048): shop signs, rooms behind shop windows, rooms upstairs, upright signs, boards, plates.
# Taken from the street race's own files (games/race-*.webp, all made up and made by us), the plates are drawn here. Writes city/pics.json: where each one lies (u0, v0, u1, v1, v upwards) and its middle colour (linear), which the light tracer needs.
#   python share/roam/city/pics.py
import json, os
from PIL import Image, ImageDraw, ImageFont
import numpy as np
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../'); G = R + 'games/'; W, H = 4096, 3072
sheet = Image.new('RGB', (W, H), (0, 0, 0)); out = {}
def put(name, im, x, y, w, h):
    im = im.convert('RGB').resize((w, h), Image.LANCZOS); sheet.paste(im, (x, y)); a = (np.asarray(im).astype(float) / 255) ** 2.2; e = .75
    out[name] = {'at': [(x + e) / W, 1 - (y + h - e) / H, (x + w - e) / W, 1 - (y + e) / H], 'c': [round(float(v), 4) for v in a.reshape(-1, 3).mean(0)]}
S = Image.open(G + 'race-signs.webp').convert('RGB')
SHOPS = [i for i in range(48) if i not in (0, 9, 14, 17, 21, 23, 29, 35)]   # the lane and the walkable street have those already
for k, i in enumerate(SHOPS): put(f's{i}', S.crop((i % 4 * 512, i // 4 * 128, i % 4 * 512 + 512, i // 4 * 128 + 128)), k % 8 * 512, k // 8 * 128, 512, 128)
ROOMS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 24, 26, 27]
for k, i in enumerate(ROOMS): put(f'r{i}', Image.open(G + f'race-x-room-{i}.webp'), k % 8 * 512, 640 + k // 8 * 213, 512, 213)
HOMES = Image.open(G + 'race-x-homes.webp')
for i in range(16): put(f'h{i}', HOMES.crop((i % 4 * 512, i // 4 * 512, i % 4 * 512 + 512, i // 4 * 512 + 512)), i * 256, 1279, 256, 256)
UP = [0, 1, 2, 4, 5, 8, 11, 13, 16, 18, 20, 22]
for k, i in enumerate(UP): x = round(i % 12 * 2048 / 12); put(f'v{i}', S.crop((x, 1536 + i // 12 * 512, x + 170, 2048 + i // 12 * 512)), k * 170, 1536, 170, 512)
for k, i in enumerate([0, 1, 2, 5, 7, 9]): put(f'a{i}', S.crop((i % 4 * 512, 3072 + i // 4 * 256, i % 4 * 512 + 512, 3328 + i // 4 * 256)), 2048 + k % 4 * 512, 1536 + k // 4 * 256, 512, 256)
# drawn curtains and blinds with a lamp behind them, thirty-two of them, none like the other: folds, the glow of the lamp, now and then a gap or a pot on the sill
rng = np.random.default_rng(5); yy, xx = np.mgrid[0:256, 0:128]; X = (xx + .5) / 128; Y = 1 - (yy + .5) / 256
for i in range(32):
    n = rng.integers(7, 15); ph = np.interp(X[0], np.linspace(0, 1, n), np.cumsum(rng.uniform(.7, 1.5, n)) * 6.283 * .62); sway = .35 * np.sin(Y * 2.2 + rng.uniform(0, 6)); f = .5 + .5 * np.sin(ph[None, :] + sway); cx, cy = rng.uniform(.2, .8), rng.uniform(.35, .62); hot = np.exp(-(((X - cx) / .42) ** 2 + ((Y - cy) / .34) ** 2)); warm = np.array([[1, .60, .27], [1, .68, .38], [1, .52, .20], [.80, .84, 1], [1, .74, .46]][int(rng.choice(5, p=[.34, .28, .16, .07, .15]))]); dye = rng.uniform(.55, 1, 3) ** .8
    if i % 4 == 3: f = .80 + .2 * (np.abs(((Y * rng.integers(26, 40)) % 1) - .5) * 2)      # a blind
    a = (.16 + .95 * hot) * (.52 + .48 * f ** 1.4)
    if i % 4 != 3: g = rng.uniform(.4, .6); w = rng.uniform(.0, .05) if i % 3 else 0; gap = np.clip(1 - np.abs(X - g - .02 * np.sin(Y * 5)) / max(w, 1e-4), 0, 1) * (w > .012); a = a * (1 - gap * .8)
    a *= .55 + .45 * np.clip(Y * 9, 0, 1) * np.clip((1 - Y) * 14, 0, 1)
    if i % 5 == 1: px = rng.uniform(.25, .75); pot = (np.abs(X - px) < .09 - .02 * (Y > .06)) & (Y < .10); leaf = sum(np.exp(-(((X - px - .10 * np.sin(k * 1.9)) / .035) ** 2 + ((Y - .15 - .05 * np.cos(k * 2.3)) / .035) ** 2)) for k in range(6)) > .45; a = np.where(pot | leaf, a * .14, a)
    im = np.clip(a[..., None] * warm ** 1.5 * dye, 0, 1) ** (1 / 2.2); put(f'c{i}', Image.fromarray((im * 255).astype(np.uint8)), i * 128, 2048, 128, 256)
# plates: what is written at the corners
def font(n, s):
    for f in n:
        try: return ImageFont.truetype(f, s)
        except OSError: pass
    return ImageFont.load_default()
F = ['bahnschrift.ttf', 'arialbd.ttf']; im = Image.new('RGB', (1024, 256), (0, 0, 0)); d = ImageDraw.Draw(im); P = {}
for k, t in enumerate(['CROWN ST', 'RAILWAY ST', 'STATION ST', 'MILL ST', 'HARBOUR', 'TO THE TOWER']):
    x, y = k % 2 * 256, k // 2 * 64; d.rectangle((x, y, x + 255, y + 63), fill=(16, 66, 52)); d.rectangle((x + 4, y + 4, x + 251, y + 59), outline=(226, 224, 210), width=3); s = 44; f = font(F, s)
    while d.textlength(t, font=f) > 226: s -= 1; f = font(F, s)
    d.text((x + 128, y + 32), t, font=f, fill=(232, 230, 216), anchor='mm'); P[f'p{k}'] = (x, y, 256, 64)
d.polygon([(576 + 60 * np.cos(a), 64 + 60 * np.sin(a)) for a in np.arange(8) * np.pi / 4 + np.pi / 8], fill=(168, 20, 18)); d.text((576, 64), 'STOP', font=font(F, 40), fill=(238, 234, 226), anchor='mm'); P.pop('stop', 0)
d.rectangle((640, 0, 767, 127), fill=(226, 222, 208)); d.rectangle((646, 6, 761, 121), outline=(150, 22, 20), width=5); d.text((704, 40), 'NO', font=font(F, 40), fill=(150, 22, 20), anchor='mm'); d.text((704, 84), 'PARKING', font=font(F, 25), fill=(150, 22, 20), anchor='mm'); P.pop('nopark', 0)
d.rectangle((768, 0, 1023, 127), fill=(214, 120, 12)); d.text((896, 40), 'ROAD', font=font(F, 50), fill=(20, 16, 10), anchor='mm'); d.text((896, 88), 'WORKS', font=font(F, 50), fill=(20, 16, 10), anchor='mm'); P['works'] = (768, 0, 256, 128)   # (only a barrier that is no longer there asks for it: the names of four newer streets stand in its place and in that of two plates nobody used)
for k, t in enumerate(['LINDEN ST', 'MARKET ST', 'CHAPEL ST', 'THE MARKET']):
    x, y = 512 + k // 2 * 256, k % 2 * 64; d.rectangle((x, y, x + 255, y + 63), fill=(16, 66, 52) if k < 3 else (12, 24, 20)); d.rectangle((x + 4, y + 4, x + 251, y + 59), outline=(226, 224, 210), width=3); s = 44; f = font(F if k < 3 else ['constanb.ttf'], s)
    while d.textlength(t, font=f) > 226: s -= 1; f = font(F if k < 3 else ['constanb.ttf'], s)
    d.text((x + 128, y + 32), t, font=f, fill=(232, 230, 216) if k < 3 else (246, 224, 160), anchor='mm'); P[f'p{8 + k}'] = (x, y, 256, 64)
d.rectangle((512, 128, 1023, 255), fill=(18, 60, 46)); d.text((768, 172), 'RAILWAY ARCHES', font=font(F, 50), fill=(228, 206, 150), anchor='mm'); d.text((768, 220), 'workshops and stores', font=font(F, 28), fill=(228, 206, 150), anchor='mm'); P['arches'] = (512, 128, 512, 128)
d.rectangle((0, 192, 511, 255), fill=(12, 12, 13)); d.text((256, 224), 'NEWS  PAPERS  COMICS', font=font(F, 40), fill=(255, 214, 120), anchor='mm'); P['news'] = (0, 192, 512, 64)
sheet.paste(im, (3072, 1792))
for n, (x, y, w, h) in P.items(): put(n, im.crop((x, y, x + w, y + h)), 3072 + x, 1792 + y, w, h)
# more shops, for the streets behind the first ones: name, a smaller line, its letters, paint, color of the letters, whether they are tubes of light
MORE = [('Anvil & Daughter', 'locks and keys', 'georgiab.ttf', (24, 28, 34), (226, 190, 110), 0), ('NINE LIVES', 'cat hotel', 'bahnschrift.ttf', (236, 226, 204), (150, 60, 40), 0), ('Parsley & Rye', 'sandwiches', 'segoeprb.ttf', (226, 232, 206), (44, 84, 44), 0), ('STATIC', 'radios, all of them', 'ariblk.ttf', (8, 8, 10), (90, 230, 255), 1),
  ('Gull Street Fish', 'fried until ten', 'georgiab.ttf', (30, 92, 122), (246, 240, 220), 0), ('THE SPARE ROOM', 'furniture, once loved', 'constanb.ttf', (92, 58, 34), (240, 220, 176), 0), ('Bobbin', 'sewing machines', 'segoescb.ttf', (232, 204, 206), (124, 24, 52), 0), ('HOLLOW TREE', 'guitars', 'impact.ttf', (12, 10, 8), (255, 150, 60), 1),
  ('Marrow & Bone', 'butcher', 'palab.ttf', (128, 20, 20), (244, 232, 214), 0), ('PAPER BOAT', 'cards and ink', 'candarab.ttf', (206, 222, 232), (24, 60, 96), 0), ('Juniper', 'gin by the glass', 'georgiaz.ttf', (8, 14, 10), (140, 255, 170), 1), ('TWO WHEELS', 'mended today', 'bahnschrift.ttf', (238, 180, 24), (20, 20, 22), 0),
  ('Old Harbor Rope', 'and everything it ties', 'constanb.ttf', (222, 208, 176), (44, 40, 34), 0), ('ECLIPSE', 'eyeglasses', 'candarab.ttf', (14, 14, 18), (255, 240, 200), 1), ('Tomato Moon', 'pizza', 'segoeprb.ttf', (190, 32, 20), (255, 236, 200), 0), ('WILLOW', 'yarn and buttons', 'georgiab.ttf', (62, 96, 76), (236, 232, 206), 0),
  ('Sixth & Seventh', 'secondhand suits', 'palab.ttf', (30, 26, 44), (226, 206, 160), 0), ('BRASS BAND CO.', 'horns bought and sold', 'trebucbd.ttf', (72, 44, 14), (255, 206, 96), 0), ('Penny Lamp', 'shades and bulbs', 'segoescb.ttf', (250, 226, 160), (110, 62, 20), 0), ('LUNCH', 'counter and six stools', 'ariblk.ttf', (12, 8, 8), (255, 84, 70), 1),
  ('Mustard Seed', 'groceries', 'georgiab.ttf', (212, 156, 28), (40, 30, 14), 0), ('NORTHBOUND', 'coats and boots', 'bahnschrift.ttf', (34, 56, 80), (232, 236, 238), 0), ('Clementine', 'juice', 'segoeprb.ttf', (244, 128, 32), (255, 248, 228), 0), ('THE QUIET EAR', 'records, softly', 'constanb.ttf', (10, 10, 14), (200, 160, 255), 1),
  ('Feather & Down', 'pillows', 'candarab.ttf', (224, 224, 232), (70, 74, 110), 0), ('IRON KETTLE', 'pots and pans', 'impact.ttf', (46, 46, 48), (236, 226, 206), 0), ('Sugar Street', 'sweets by weight', 'segoescb.ttf', (246, 190, 206), (150, 26, 72), 0), ('GRAYSTONE', 'prints and frames', 'trebucbd.ttf', (222, 220, 212), (50, 50, 54), 0),
  ('Dumpling Hour', 'every hour', 'georgiab.ttf', (146, 24, 28), (255, 214, 120), 0), ('SALT', 'supper until late', 'candarab.ttf', (8, 12, 18), (240, 250, 255), 1), ('Pocketknife', 'and other small tools', 'palab.ttf', (28, 60, 48), (230, 214, 170), 0), ('THE GREEN DOOR', 'plants', 'constanb.ttf', (18, 62, 36), (220, 240, 200), 0),
  ('Wick & Wax', 'candles', 'georgiaz.ttf', (66, 28, 58), (250, 220, 190), 0), ('FAST FRANK', 'hot dogs', 'ariblk.ttf', (250, 208, 40), (180, 24, 20), 0), ('Thimble', 'alterations', 'segoescb.ttf', (38, 72, 104), (246, 236, 214), 0), ('NIGHT SCHOOL', 'pianos and patience', 'bahnschrift.ttf', (10, 10, 12), (255, 220, 120), 1),
  ('Bramble Jam', 'jars and jars', 'segoeprb.ttf', (92, 26, 70), (250, 232, 220), 0), ('CAST & CREW', 'costumes', 'impact.ttf', (228, 224, 214), (30, 30, 34), 0), ('Early Bird', 'breakfast all night', 'georgiab.ttf', (246, 214, 120), (120, 44, 20), 0), ('LONG PLAY', 'turntables', 'trebucbd.ttf', (10, 8, 14), (255, 110, 190), 1)]
def face_(n, s):
    try: return ImageFont.truetype(n, s)
    except OSError: return ImageFont.truetype('arialbd.ttf', s)
for k, (name, line, f, back, ink, tube) in enumerate(MORE):
    im = Image.new('RGB', (1024, 256), back); d = ImageDraw.Draw(im); s = 150
    while d.textlength(name, font=face_(f, s)) > 900: s -= 2
    y = 106 if line else 128
    if tube:
        from PIL import ImageFilter, ImageChops
        g = Image.new('RGB', im.size); ImageDraw.Draw(g).text((512, y), name, font=face_(f, s), fill=ink, anchor='mm'); w = g.filter(ImageFilter.GaussianBlur(16)); im = ImageChops.add(im, ImageChops.add(w, g.filter(ImageFilter.GaussianBlur(6)))); d = ImageDraw.Draw(im); d.text((512, y), name, font=face_(f, s), fill=tuple(int(v * .35 + 165) for v in ink), anchor='mm')
    else:
        d.text((512, y), name, font=face_(f, s), fill=ink, anchor='mm')
        if k % 3 == 0: d.rectangle((14, 14, 1009, 241), outline=ink, width=4)
        # sun and rain have been at the paint
        a = np.asarray(im).astype(float); r = np.random.default_rng(k); n_ = np.asarray(Image.fromarray((r.random((9, 33)) * 255).astype(np.uint8)).resize((1024, 256), Image.BICUBIC)).astype(float) / 255; im = Image.fromarray(np.clip(a * (.95 + .08 * n_[..., None]), 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im)
    d.text((512, 212), line, font=face_('trebucbd.ttf', 40), fill=tuple(int(v * .8) for v in ink), anchor='mm'); put(f's{100 + k}', im, k % 8 * 512, 2304 + k // 8 * 128, 512, 128)
# the last strip: the railway station, the river, windows of houses far away
def strip(name, im, x, y=2944): put(name, im, x, y, *im.size)
def letters(w, h, back, rows):
    im = Image.new('RGB', (w * 2, h * 2), back); d = ImageDraw.Draw(im)
    for t, x, y, f, s, ink, an in rows: d.text((x * 2, y * 2), t, font=face_(f, s * 2), fill=ink, anchor=an)
    return im.resize((w, h), Image.LANCZOS)
im = letters(1024, 128, (12, 40, 34), [('VESPER STATION', 512, 66, 'constanb.ttf', 104, (244, 226, 176), 'mm')]); ImageDraw.Draw(im).rectangle((6, 6, 1017, 121), outline=(196, 164, 92), width=3); strip('station', im, 0)
im = Image.new('RGB', (512, 512), (14, 18, 16)); d = ImageDraw.Draw(im); d.ellipse((12, 12, 499, 499), fill=(250, 236, 200))
for k in range(60): a = k * np.pi / 30; r0 = 200 if k % 5 == 0 else 222; d.line([(256 + r0 * np.sin(a), 256 - r0 * np.cos(a)), (256 + 236 * np.sin(a), 256 - 236 * np.cos(a))], fill=(24, 22, 20), width=16 if k % 5 == 0 else 5)
for a, r, w in [(np.pi * 2 * (10 + 38 / 60) / 12, 130, 20), (np.pi * 2 * 38 / 60, 196, 13)]: d.line([(256 - 34 * np.sin(a), 256 + 34 * np.cos(a)), (256 + r * np.sin(a), 256 - r * np.cos(a))], fill=(18, 16, 16), width=w)
d.ellipse((238, 238, 274, 274), fill=(18, 16, 16)); strip('clock', im.resize((128, 128), Image.LANCZOS), 1024)
A = (255, 176, 60); strip('times', letters(384, 128, (8, 8, 9), [(t, x, 17 + i * 23, 'consolab.ttf', 19, A if i else (236, 232, 220), an) for i, r in enumerate([('DEPARTURES', '', ''), ('22.40', 'HARBOUR', '2'), ('22.55', 'OSTERA', '1'), ('23.10', 'THE HILLS', '3'), ('23.32', 'BITTER CREEK', '1')]) for t, x, an in [(r[0], 12, 'lm'), (r[1], 104, 'lm'), (r[2], 366, 'rm')]]), 1152)
strip('tickets', letters(256, 64, (20, 54, 44), [('TICKETS', 128, 34, 'constanb.ttf', 44, (246, 224, 160), 'mm')]), 1536); strip('trains', letters(256, 64, (20, 54, 44), [('TO THE TRAINS', 128, 34, 'bahnschrift.ttf', 32, (240, 234, 214), 'mm')]), 1536, 3008)
for k, t in enumerate(['RIVER ROW', 'LANTERN PL']): im = letters(256, 64, (16, 66, 52), [(t, 128, 32, 'bahnschrift.ttf', 38 if k else 44, (232, 230, 216), 'mm')]); ImageDraw.Draw(im).rectangle((4, 4, 251, 59), outline=(226, 224, 210), width=3); strip(f'p{6 + k}', im, 1792, 2944 + 64 * k)
im = letters(512, 128, (26, 34, 52), [('RIVER ROW LANDING', 256, 50, 'constanb.ttf', 46, (240, 232, 206), 'mm'), ('no wake   no diving   mind the step', 256, 98, 'trebucbd.ttf', 21, (188, 196, 206), 'mm')]); ImageDraw.Draw(im).rectangle((5, 5, 506, 122), outline=(150, 160, 176), width=2); strip('landing', im, 2048)
strip('boat0', letters(256, 64, (22, 40, 34), [('MARIGOLD', 128, 33, 'georgiab.ttf', 40, (242, 214, 130), 'mm')]), 2560); strip('boat1', letters(256, 64, (70, 18, 18), [('LATE EDITION', 128, 33, 'georgiab.ttf', 32, (238, 226, 206), 'mm')]), 2560, 3008)
# fronts seen across the water: a wall in the dark, its windows, some of them lit. Each window its own colour, some with a blind half down
for k in range(5):
    r = np.random.default_rng(50 + k); cols, rows_ = [(10, 7), (8, 6), (13, 9), (9, 5), (7, 8)][k]; w, h = 1024, 512; im = Image.new('RGB', (w, h), [(16, 13, 13), (15, 15, 17), (13, 14, 18), (19, 15, 12), (14, 13, 15)][k]); d = ImageDraw.Draw(im); cw, ch = w / cols, h / rows_
    for i in range(cols):
        for j in range(rows_):
            x, y = (i + .5) * cw, (j + .5) * ch; ww, hh = cw * [.24, .27, .34, .22, .3][k], ch * [.34, .33, .27, .36, .3][k]; lit = r.random() < [.42, .36, .30, .44, .33][k]; c = np.array([(255, 186, 104), (255, 206, 142), (255, 160, 80), (196, 214, 255), (255, 222, 170)][r.integers(0, 5)]) * r.uniform(.35, .95) if lit else np.array([(20, 22, 30), (26, 27, 34), (14, 16, 24)][r.integers(0, 3)])
            d.rectangle((x - ww - 3, y - hh - 3, x + ww + 3, y + hh + 5), fill=(30, 27, 25)); d.rectangle((x - ww, y - hh, x + ww, y + hh), fill=tuple(int(v) for v in c))
            if lit and r.random() < .5: q = r.uniform(.2, .6); d.rectangle((x - ww, y - hh, x + ww, y - hh + 2 * hh * q), fill=tuple(int(v * .55) for v in c))
            d.rectangle((x - 2, y - hh, x + 1, y + hh), fill=(24, 22, 21)); d.rectangle((x - ww, y - 2, x + ww, y + 1), fill=(24, 22, 21))
    strip(f'far{k}', im.resize((256, 128), Image.LANCZOS), 2816 + 256 * k)
sheet.save(R + 'town/roam/crown-pics.webp', quality=86, method=6); json.dump(out, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pics.json'), 'w')); print(len(out), os.path.getsize(R + 'town/roam/crown-pics.webp'))
