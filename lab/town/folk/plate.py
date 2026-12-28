"""plate.py <view> <where the big files are> : takes the painted people out of a near view. The empty picture (the same view with nobody in it) is laid in only where somebody stood; everything else stays to the pixel.
   needs in that folder: <view>.png (the picture with the people), <view>-empty.jpeg, <view>-ring.png if the picture with the people looked different when the empty one was made. Writes <view>-clean.png, <view>-gone.png (where)"""
import sys, os, numpy as np
from PIL import Image
sys.path.insert(0, os.environ.get('TOWN_LAB', '.')); from mend import blur, poly, grow
view, D = sys.argv[1], sys.argv[2] + '/'; W, H = 2688, 1512
load = lambda f: np.asarray(Image.open(f).convert('RGB').resize((W, H), Image.LANCZOS)).astype(np.float32) / 255
c = 1.0435; S = lambda ps: [[x * c, y * c] for x, y in ps]
AREA = {   # roughly round everybody (in pixels of a 2576 wide copy); whole: things that go in as one piece, whatever the difference
 'near-fair': dict(area=[[[955, 640], [975, 590], [1020, 480], [1060, 470], [1080, 520], [1072, 600], [1040, 660], [990, 680], [960, 670]], [[745, 385], [810, 355], [900, 370], [890, 400], [760, 425]], [[1096, 335], [1262, 335], [1275, 420], [1262, 470], [1250, 590], [1180, 640], [1180, 745], [1050, 745], [1050, 610], [1098, 560], [1115, 440], [1096, 400]], [[1195, 610], [1240, 610], [1240, 735], [1195, 735]], [[960, 725], [1130, 725], [1130, 905], [960, 905]],
   [[1355, 395], [1400, 395], [1400, 455], [1355, 455]], [[1425, 480], [1500, 480], [1512, 505], [1655, 512], [1655, 474], [1850, 474], [1850, 505], [2125, 505], [2125, 600], [2205, 585], [2205, 700], [1630, 700], [1615, 830], [1545, 850], [1520, 770], [1525, 720], [1480, 700], [1460, 640], [1490, 600], [1440, 580]], [[2160, 515], [2260, 515], [2345, 560], [2345, 680], [2270, 660], [2200, 620], [2160, 600]], [[2085, 670], [2290, 670], [2300, 830], [2085, 830]],
   [[655, 880], [885, 880], [890, 1120], [655, 1120]], [[1205, 875], [1300, 875], [1290, 1130], [1205, 1130]], [[605, 1105], [890, 1105], [905, 1375], [605, 1375]], [[1480, 1325], [1600, 1325], [1600, 1449], [1480, 1449]], [[1085, 390], [1140, 390], [1140, 450], [1085, 450]], [[700, 850], [870, 825], [870, 895], [700, 900]]],
   whole=[[[688, 800], [768, 770], [812, 775], [856, 762], [856, 838], [812, 850], [702, 872], [694, 864]], [[718, 742], [806, 722], [812, 800], [718, 815]]],
   glass=[[[1344, 722], [1502, 722], [1524, 780], [1350, 780]]],
   never=[[[1186, 640], [1204, 640], [1204, 760], [1180, 760]], [[1340, 716], [1506, 716], [1530, 781], [1530, 1070], [1340, 1070]]]),
 'near-downtown': dict(area=[[[1290, 780], [1512, 780], [1512, 900], [1535, 1070], [1285, 1070], [1300, 900]], [[1550, 1120], [1750, 1120], [1755, 1290], [1790, 1449], [1555, 1449], [1550, 1290]], [[588, 1115], [735, 1115], [750, 1380], [588, 1380]], [[1812, 1130], [1968, 1130], [1985, 1420], [1812, 1420]], [[1008, 783], [1031, 783], [1031, 835], [1008, 835]]]),
 'near-oldtown': dict(area=[[[262, 1078], [336, 1078], [340, 1235], [262, 1235]], [[650, 995], [785, 995], [790, 1160], [650, 1160]], [[826, 860], [1028, 838], [1028, 990], [826, 990]], [[1212, 760], [1298, 760], [1298, 880], [1212, 880]], [[1700, 692], [1884, 692], [1884, 808], [1700, 808]], [[1220, 1165], [1290, 1165], [1290, 1235], [1220, 1235]]], whole=[[[1716, 704], [1868, 704], [1868, 800], [1716, 800]]], never=[[[818, 800], [884, 790], [884, 880], [818, 900]]]),
}[view]
P = load(D + view + '.png'); Q = load(D + view + '-empty.jpeg'); R = load(D + view + '-ring.png') if os.path.exists(D + view + '-ring.png') else P
area = np.clip(blur(np.maximum.reduce([poly(S(p), W, H) for p in AREA['area']]), 4), 0, 1); whole = np.maximum.reduce([poly(S(p), W, H, soft=2) for p in AREA['whole']]) if AREA.get('whole') else 0 * area; never = np.maximum.reduce([poly(S(p), W, H, soft=2) for p in AREA['never']]) if AREA.get('never') else 0 * area
# the empty one gets the light of the picture (it is a hair brighter here and darker there)
d = np.abs(blur(R, 1.5) - blur(Q, 1.5)).max(2); same = (d < .05).astype(np.float32) * (1 - grow(d > .10, 8)); k = blur(same, 40)[..., None] + 1e-3; Q = np.clip(Q + np.clip(blur((R - Q) * same[..., None], 40) / k, -.03, .03), 0, 1)
hit = d > .055; core = blur(hit.astype(np.float32), 2.2) > .45; core &= area > .5
lab = grow(core, 9); fill = ~grow(~lab, 5); m = blur((fill).astype(np.float32), 2.2) * area   # round every person a little more: their shade on the ground goes with them
soft = blur((blur(d, 5) > .035).astype(np.float32), 5) * area * (blur(fill.astype(np.float32), 22) > .04); m = np.maximum(m, soft); glass = np.maximum.reduce([poly(S(p), W, H, soft=1.5) for p in AREA['glass']]) if AREA.get('glass') else 0 * area; m = np.clip(np.maximum.reduce([m * (1 - never), whole, glass * np.clip(blur((d > .03).astype(np.float32), 4) * 3, 0, 1)]), 0, 1)
out = P * (1 - m[..., None]) + Q * m[..., None]; sv = lambda a, f: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f); sv(out, D + view + '-clean.png'); sv(m, D + view + '-gone.png'); print('taken', round(float(m.mean()) * 100, 2), '% of the picture')
