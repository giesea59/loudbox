# The people of the Arena: Microsoft's Rocketbox avatars (MIT licence, rooms/arena-people-LICENSE.txt), made light enough to stand there by the hundred, and the movements recorded for them.
# folk.py ROCKETBOX_CLONE CMU_CLONE OUT_DIR [parts: mesh tex clips]   x right, y the way they face, z up, metres. Runs in Blender's Python (bpy), with numpy and pillow
import sys, json, os, re, pickle, numpy as np, bpy
from mathutils import Matrix
RB, CMU, OUT = [a.rstrip('/') + '/' for a in sys.argv[1:4]]; WHAT = sys.argv[4:] or ['mesh', 'tex', 'clips']
WHO = ['Adults/Female_Adult_01', 'Adults/Female_Adult_03', 'Adults/Female_Adult_05', 'Adults/Female_Adult_07', 'Adults/Female_Adult_08', 'Adults/Female_Adult_12', 'Adults/Female_Adult_13', 'Adults/Female_Adult_17', 'Adults/Female_Party_02', 'Professions/Sports_Female_02',
       'Adults/Male_Adult_01', 'Adults/Male_Adult_04', 'Adults/Male_Adult_06', 'Adults/Male_Adult_07', 'Adults/Male_Adult_09', 'Adults/Male_Adult_10', 'Adults/Male_Adult_12', 'Adults/Male_Adult_16', 'Adults/Male_Adult_17', 'Adults/Male_Adult_18']
B = ['hips', 'spine', 'ribs', 'chest', 'neck', 'head'] + [n + s for s in 'LR' for n in ('clav', 'arm', 'fore', 'hand', 'fing', 'tip', 'thumb')] + [n + s for s in 'LR' for n in ('thigh', 'shin', 'foot', 'toe')]; BI = {b: i for i, b in enumerate(B)}
SRC = dict(hips='Pelvis', spine='Spine', ribs='Spine1', chest='Spine2', neck='Neck', head='Head')
for s in 'LR': SRC.update({k + s: f'{s} ' + v for k, v in dict(clav='Clavicle', arm='UpperArm', fore='Forearm', hand='Hand', fing='Finger2', tip='Finger21', thumb='Finger0', thigh='Thigh', shin='Calf', foot='Foot', toe='Toe0').items()})
PAR = {'spine': 'hips', 'ribs': 'spine', 'chest': 'ribs', 'neck': 'chest', 'head': 'neck'}
for s in 'LR': PAR.update({'clav' + s: 'chest', 'arm' + s: 'clav' + s, 'fore' + s: 'arm' + s, 'hand' + s: 'fore' + s, 'fing' + s: 'hand' + s, 'tip' + s: 'fing' + s, 'thumb' + s: 'hand' + s, 'thigh' + s: 'hips', 'shin' + s: 'thigh' + s, 'foot' + s: 'shin' + s, 'toe' + s: 'foot' + s})
def to(b):
    b = b.replace('Bip01 ', ''); m = re.match(r'([LR]) (.*)', b)
    if m and re.match(r'(Clavicle|UpperArm|Forearm|Hand|Finger|Thigh|Calf|Foot|Toe)', m[2]):
        s, n = m[1], m[2]
        if n.startswith('Finger'): d = n[6:]; return ('thumb' if d[0] == '0' else 'fing' if len(d) == 1 else 'tip') + s
        return {'Clavicle': 'clav', 'UpperArm': 'arm', 'Forearm': 'fore', 'Hand': 'hand', 'Thigh': 'thigh', 'Calf': 'shin', 'Foot': 'foot', 'Toe0': 'toe'}.get(n, 'toe') + s
    return {'Pelvis': 'hips', 'Spine': 'spine', 'Spine1': 'ribs', 'Spine2': 'chest', 'Neck': 'neck'}.get(b, 'head')
Z = np.diag([-1., -1, 1])   # they look toward -y in their files, here toward +y
def imp(f): bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.preferences.addon_enable(module='io_scene_fbx'); bpy.ops.import_scene.fbx(filepath=f, use_custom_normals=True); return next(o for o in bpy.data.objects if o.type == 'ARMATURE')
def heads(A): return {b.name: Z @ np.array((A.matrix_world @ b.head_local)[:]) for b in A.data.bones}
def rest(A): return {b.name: Z @ np.array((A.matrix_world @ b.matrix_local).to_3x3().normalized()) for b in A.data.bones}
def normals(v, t): n = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); o = np.zeros_like(v); [np.add.at(o, t[:, i], n) for i in range(3)]; return o / (np.linalg.norm(o, axis=1)[:, None] + 1e-12)
def turn(d): c, s = np.cos(np.radians(d)), np.sin(np.radians(d)); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
FACE = (.06, .02, .012)   # how far a point of the face goes at most, in metres: mouth open, eyes shut, mouth wide
def face(P, G, H, low):   # what the bones of the face do to every point: the jaw drops, the lids close over the eye, the corners of the mouth go out
    h = lambda b: H['Bip01 ' + b] - np.array([0, 0, low]); g = lambda *n: sum((G.get('Bip01 ' + k, 0) for k in n), np.zeros(len(P))); by = lambda w, c, d: w[:, None] * ((P - c) @ turn(d).T + c - P)
    jaw = by(np.clip(g('MJaw', 'MTongue', 'MBottomLip', 'LMouthBottom', 'RMouthBottom') + .45 * g('LMouthCorner', 'RMouthCorner'), 0, 1), h('MJaw'), -17); lid = sum(by(g(s + 'EyeBlinkTop'), h(s + 'Eye'), -LID[0]) + by(g(s + 'EyeBlinkBottom'), h(s + 'Eye'), LID[1]) for s in 'LR')
    wide = np.zeros_like(P); [wide.__iadd__(g(s + 'MouthCorner')[:, None] * np.array([np.sign(h(s + 'MouthCorner')[0]) * .0065, -.002, .0025])) for s in 'LR']; return [jaw, lid, wide]
LID = (38, 7)
def about(ax, a): ax = ax / np.linalg.norm(ax); K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
def swing(a, b): a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); c = np.cross(a, b); return about(c, np.arctan2(np.linalg.norm(c), a @ b)) if np.linalg.norm(c) > 1e-6 else np.eye(3)
HOLD = (.030, .0235, .0129)   # the microphone in the right hand: so far back from the first joints of the fingers, so far out of the palm, so thick (rooms/arena-people.js: GRIP)
def grip(P, G, H, low):   # the right hand closed round it: every finger bends joint by joint until it lies on it, the thumb comes round from the other side
    h = lambda b: H['Bip01 R ' + b] - np.array([0, 0, low]); g = lambda b: G.get('Bip01 R ' + b, np.zeros(len(P))); wr = h('Hand'); ha = h('Finger2') - wr; hx = ha / np.linalg.norm(ha); th = h('Finger0') - wr; hz = th - hx * (th @ hx); hz /= np.linalg.norm(hz); hy = np.cross(hz, hx); C = wr + ha - hx * HOLD[0] + hy * HOLD[1]; flat = lambda v: v - hz * (v @ hz); Q = np.zeros_like(P); W = np.zeros(len(P)); say = []
    def add(b, R, p0, p1): w = g(b)[:, None]; Q.__iadd__(w * ((P - p0) @ R.T + p1)); W.__iadd__(w[:, 0])
    for f in '1234':
        R = np.eye(3); at = h('Finger' + f); names = ['Finger' + f + e for e in ('', '1', '2')]; tip = P[g(names[2]) > .6]; end = h(names[2]) + (lambda v: v / np.linalg.norm(v) * (((tip - h(names[2])) @ (v / np.linalg.norm(v))).max() - .006 if len(tip) else .02))(h(names[2]) - h(names[1])); pts = [h(n) for n in names] + [end]; thick = [.0100, .0090, .0080]
        for k, n in enumerate(names):
            v = R @ (pts[k + 1] - pts[k]); best = None
            for a in np.radians(np.arange(0, 118, 1.)):   # (from straight on to bent: the first angle at which its end lies on the microphone)
                q = about(np.cross(hx, hy), a) @ v; d = np.linalg.norm(flat(at + q - C)) - HOLD[2] - thick[k]; e = abs(d) + (1 if np.linalg.norm(flat(at + q * .5 - C)) < HOLD[2] + thick[k] * .55 else 0) + a * .0012
                if best is None or e < best[0]: best = (e, a)
            R = about(np.cross(hx, hy), best[1]) @ R; add(n, R, pts[k], at); at = at + R @ (pts[k + 1] - pts[k]); say.append(round(float(np.degrees(best[1]))))
    t0, t1, t2 = h('Finger0'), h('Finger01'), h('Finger02'); tp = P[g('Finger02') > .6]; dv = (t2 - t1) / np.linalg.norm(t2 - t1); t3 = t2 + dv * (((tp - t2) @ dv).max() - .008 if len(tp) else .022); r = HOLD[2] + .0105; R = np.eye(3); at = t0
    for n, a, b, goal in (('Finger0', t0, t1, C - hx * r * .95 + hy * r * .25 + hz * .030), ('Finger01', t1, t2, C + hy * r * 1.02 + hx * .002 + hz * .034), ('Finger02', t2, t3, C + hx * r * .92 + hy * r * .75 + hz * .034)): R = swing(R @ (b - a), goal - at) @ R; add(n, R, a, at); at = at + R @ (b - a)
    return P * (1 - W)[:, None] + Q, W, say
def one(i):
    n = WHO[i]; A = imp(RB + f'Assets/Avatars/{n}/Export/{n.split("/")[-1]}.fbx'); M = max((o for o in bpy.data.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices)); H = heads(A); Rr = rest(A); R0 = np.array([Rr['Bip01 ' + SRC[b]] for b in B]); J = np.array([H['Bip01 ' + SRC[b]] for b in B]); low = min((M.matrix_world @ v.co).z for v in M.data.vertices); A.data.pose_position = 'REST'; res = []
    mats = [0 if 'body' in m.name.lower() else 1 if 'head' in m.name.lower() else 2 for m in M.data.materials]; tot = len(M.data.loop_triangles) or sum(len(p.vertices) - 2 for p in M.data.polygons)
    for m in list(M.modifiers): M.modifiers.remove(m)
    kp = M.vertex_groups.new(name='keep_'); pm = {}
    for p in M.data.polygons:
        for v in p.vertices: pm[v] = max(pm.get(v, 0), mats[p.material_index])
    for v, m in pm.items(): kp.add([v], [1., .72, .60][m], 'REPLACE')
    hand = {g.index for g in M.vertex_groups if re.search(r'(Hand|Finger)', g.name)}; leg = {g.index for g in M.vertex_groups if re.search(r'(Thigh|Calf|Foot|Toe)', g.name)}; mz = np.array(M.matrix_world)
    for v in M.data.vertices:   # hands are small, but everybody looks at them: they are the last to lose anything; then the heads
        if sum(g.weight for g in v.groups if g.group in hand) > .5: kp.add([v.index], .16, 'REPLACE')
    for want in (99999, -1, 2900, 1400, 800):
        if want == -1:   # the crowd's legs are never seen: from here on bodies end at the thigh
            import bmesh
            bm = bmesh.new(); bm.from_mesh(M.data); dl = bm.verts.layers.deform.verify(); gone = [f for f in bm.faces if all(sum(w for g, w in v[dl].items() if g in leg) > .5 and (mz[2, :3] @ np.array(v.co[:]) + mz[2, 3] - low) < .74 for v in f.verts)]; bmesh.ops.delete(bm, geom=gone, context='FACES'); bm.to_mesh(M.data); bm.free(); M.data.update(); tot = sum(len(p.vertices) - 2 for p in M.data.polygons)

        md = M.modifiers.new('d', 'DECIMATE'); md.ratio = 1 if want < 0 else min(1, want / tot); md.use_collapse_triangulate = True; md.vertex_group = 'keep_'; md.vertex_group_factor = 4; o = M.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = o.to_mesh(); me.calc_loop_triangles(); Mw = np.array(M.matrix_world); gi = {g.index: g.name for g in M.vertex_groups}
        uv = np.empty(len(me.loops) * 2); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); W = np.zeros((len(me.vertices), len(B)))
        for v in me.vertices:
            for g in v.groups:
                if gi[g.group] in H: W[v.index, BI[to(gi[g.group])]] += g.weight
        G = {}
        for v in me.vertices:
            for g in v.groups:
                if re.search('Jaw|Tongue|Lip|Mouth|Blink|R Finger', gi[g.group]): G.setdefault(gi[g.group], np.zeros(len(me.vertices)))[v.index] = g.weight
        W[W.sum(1) < 1e-5, 0] = 1; W /= W.sum(1)[:, None]; P = np.array([v.co[:] for v in me.vertices]) @ Mw[:3, :3].T + Mw[:3, 3]; P = P @ Z.T; P[:, 2] -= low; N_ = np.array([v.normal[:] for v in me.vertices]) @ np.linalg.inv(Mw[:3, :3]); N_ = N_ @ Z.T; N_ /= np.linalg.norm(N_, axis=1)[:, None] + 1e-9
        key, vs, ts = {}, [], []
        for t in me.loop_triangles:
            mt = mats[t.material_index]
            for l in t.loops:
                q = me.loops[l].vertex_index; k = (q, mt, round(uv[l][0], 4), round(uv[l][1], 4))
                if k not in key: key[k] = len(vs); vs.append(k)
                ts.append(key[k])
        ix = np.array([k[0] for k in vs]); U = np.array([[k[2], k[3]] for k in vs]); fc = face(P, G, H, low) if len(res) < 2 else None; gp = None
        if not res:
            Pg, wf, say = grip(P, G, H, low); print(n, 'grip', say, flush=True); Wg = W.copy(); fing = [BI[b + 'R'] for b in ('fing', 'tip', 'thumb')]; Wg[:, BI['handR']] += Wg[:, fing].sum(1); Wg[:, fing] = 0; tv = np.array([t.vertices[:] for t in me.loop_triangles]); Ng = normals(Pg, tv); Nk = normals(P, tv); near = (wf > .02) | (Wg[:, BI['handR']] > .5); Ng = np.where(near[:, None], np.where(((Nk * N_).sum(1) < 0)[:, None], -Ng, Ng), N_); gp = (Pg[ix], Ng[ix], Wg[ix])
        res.append(dict(grip=gp, face=[q[ix] for q in fc] if fc else None, p=P[ix], n=N_[ix], w=W[ix], m=np.array([k[1] for k in vs]), uv=np.stack([U[:, 0] % 1.0001, 1 - U[:, 1] % 1.0001], 1), t=np.array(ts).reshape(-1, 3))); o.to_mesh_clear(); M.modifiers.remove(md)
    J[:, 2] -= low; return n, J, res, float(res[0]['p'][:, 2].max()), R0
def skin_of(im, ref, lo=.10, hi=.22):   # how little a colour is that person's skin
    s = im.sum(-1, keepdims=True) + 1e-3; c = im / s; r = ref / ref.sum(); d = np.sqrt((((c - r) * np.array([1.6, 1, 1.6])) ** 2).sum(-1)); l = im.mean(-1) / ref.mean(); return np.clip((d - lo * .35) / (hi * .35), 0, 1) * 1. + (np.clip((.42 - l) / .12, 0, 1)) * (1 - np.clip((d - lo * .35) / (hi * .35), 0, 1))
def tex(i, N=512):
    from PIL import Image, ImageFilter
    d = RB + f'Assets/Avatars/{WHO[i]}/Textures/'; F = {k: next((d + f for f in sorted(os.listdir(d)) if re.search(k + r'_color\.', f)), None) for k in ('body', 'head', 'opacity')}; out = []; rd = lambda f, mode: np.asarray(Image.open(f).convert(mode).resize((N, N), Image.LANCZOS)).astype(np.float32) / 255; hd = rd(F['head'], 'RGB'); y0 = hd[int(N * .30):int(N * .62), int(N * .30):int(N * .70)].reshape(-1, 3); l = y0.mean(1); ref = np.median(y0[(l > np.percentile(l, 45)) & (l < np.percentile(l, 92))], 0)
    for k in ('body', 'head'):
        a = rd(F[k], 'RGB'); m = skin_of(a, ref)
        if k == 'head':   # fair hair and skin are too much alike to tell one from the other: then all of the head is lit alike
            top = np.concatenate([a[:int(N * .28), :int(N * .22)].reshape(-1, 3), a[:int(N * .28), int(N * .78):].reshape(-1, 3)]); fair = float(np.median(top.mean(1))) > .36; m = np.full_like(m, .5) if fair else np.asarray(Image.fromarray((m * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(5))).astype(np.float32) / 255
        out.append(np.dstack([a, m]))
    o = rd(F['opacity'], 'RGBA') if F['opacity'] else np.zeros((N, N, 4), np.float32); a = o[..., 3:4]; c = (o[..., :3] * a).reshape(-1, 3).sum(0) / (a.sum() + 1e-6); k = np.clip((a - .15) / .35, 0, 1); o[..., :3] = o[..., :3] * k + c * (1 - k); out.append(o); return [np.round(np.clip(q, 0, 1) * 255).astype('uint8') for q in out], [round(float(v) ** 2.2, 4) for v in ref] + [int(fair)]
def sharp(i, me):   # the photographs as they were taken: never made smaller, only what no part of the body uses is left out. hair: its colour, and under it how solid it is
    from PIL import Image, ImageDraw, ImageFilter
    d = RB + f'Assets/Avatars/{WHO[i]}/Textures/'; F = {k: next((d + f for f in sorted(os.listdir(d)) if re.search(k + r'_color\.', f)), None) for k in ('body', 'head', 'opacity')}; n = 0
    for j, k in enumerate(('body', 'head', 'opacity')):
        if not F[k]: continue
        im = Image.open(F[k]); W, H = im.size; m = Image.new('L', (W, H)); dr = ImageDraw.Draw(m)
        for q, t in [(q, t) for q in me for t in q['t']]:   # (near and far bodies: both must find their skin)
            if q['m'][t[0]] == j: dr.polygon([(q['uv'][v][0] * W, q['uv'][v][1] * H) for v in t], fill=255)
        use = np.asarray(m.filter(ImageFilter.BoxBlur(20))) > 0; a = np.asarray(im.convert('RGB' if j < 2 else 'RGBA')).copy(); c = a[use][:, :3].mean(0) if use.any() else np.zeros(3)
        if j == 2: al = a[..., 3].astype(np.float32) / 255; w = (al[..., None] * use[..., None]); c = (a[..., :3] * w).sum((0, 1)) / (w.sum() + 1e-6); kk = np.clip((al - .12) / .3, 0, 1)[..., None]; a = np.vstack([a[..., :3] * kk + c * (1 - kk), np.repeat((al * use * 255)[..., None], 3, 2)]).astype('uint8')
        else: a[~use] = c
        Image.fromarray(a).save(OUT + f'arena-photo-{i}{"bho"[j]}.webp', quality=(74, 76, 74)[j], method=4); n += os.path.getsize(OUT + f'arena-photo-{i}{"bho"[j]}.webp')
    return round(n / 1024)
# ---- movements: how every bone is turned against its rest, 12.5 times a second; a dance knows how fast it goes
RATE = 12.5
CLIPS = [('dance', 14.4, 'f_dancing_affective f_dancing_aggressive f_dancing_cool f_dancing_neutral f_dancing_silly m_dancing_aggressive m_dancing_cool m_dancing_neutral m_dancing_silly'), ('cheer', 11.2, 'f_cheer_01 f_cheer_02 f_cheer_03 f_cheer_04 f_cheer_05 m_cheer_01 m_cheer_03 m_cheer_04 m_cheer_05'), ('clap', 8, 'f_claphands_01 f_claphands_02 m_claphands_01 m_claphands_02'), ('wave', 8, 'f_wave_01 f_wave_02 m_wave_01 m_wave_02'), ('film', 9.6, 'f_take_picture m_take_picture'), ('text', 9.6, 'f_cell_phone_textmessage m_cell_phone_textmessage'), ('drink', 9.6, 'f_drink_drinking m_drink_drinking'), ('talk', 9.6, 'f_gestic_laugh_loud m_gestic_laugh_loud f_gestic_talk_excited_01 m_gestic_talk_excited_01 f_gestic_listen_excited_01 m_gestic_listen_excited_01'), ('idle', 11.2, 'f_idle_breathe_01 f_idle_neutral_01 f_idle_neutral_03 f_idle_look_around_01 f_idle_move_leg_01 m_idle_breathe_01 m_idle_neutral_01 m_idle_neutral_03 m_idle_look_around_01'),
         ('croon', 9.6, 'f_gestic_talk_sad_01 f_gestic_talk_relaxed_01 f_gestic_talk_relaxed_02 f_gestic_talk_neutral_02 f_gestic_talk_neutral_03 m_gestic_talk_sad_01 m_gestic_talk_relaxed_01 m_gestic_talk_relaxed_02 m_gestic_talk_neutral_02 m_gestic_talk_neutral_03'), ('sweep', 5.6, 'f_gestic_presentation_left_01 f_gestic_presentation_right_01 m_gestic_presentation_left_01 m_gestic_presentation_right_01')]   # croon, sweep: how a singer moves in a quiet song
def quat(m):   # rows of 3 x 3 -> x y z w
    q = np.array(Matrix(m).to_quaternion()); return np.array([q[1], q[2], q[3], q[0]])
CANON = {}   # how the bones lie at rest in one woman and one man: the movements are kept against that, and are the same for all
def clip(a):
    kind, sec, n = a; Jc, Rc = CANON[n[0]]; A = imp(RB + f'Assets/Animations/all_animations_max_motextr_static/{n}.max.fbx'); sc = bpy.context.scene; f0, f1 = map(int, A.animation_data.action.frame_range); fps = sc.render.fps; hz = Jc[0][2]; Q, X, bob, feet = [], [], [], []; t = float(f0)
    full = np.arange(f0, f1 + .01, fps / RATE); want = int(sec * RATE); k0 = 0
    for t in full:
        sc.frame_set(int(t), subframe=float(t % 1)); w = A.matrix_world; q = []
        for j, b in enumerate(B): p = A.pose.bones['Bip01 ' + SRC[b]]; q.append(quat((Z @ np.array((w @ p.matrix).to_3x3().normalized())) @ Rc[j].T))
        Q.append(q); X.append((Z @ np.array((w @ A.pose.bones['Bip01 Pelvis'].head)[:])) / hz); feet.append([(Z @ np.array((w @ A.pose.bones[f'Bip01 {s} Foot'].head)[:])) for s in 'LR'])
    Q, X, feet = np.array(Q), np.array(X), np.array(feet)
    if len(Q) > want:   # the liveliest stretch of it
        mv = np.abs(np.diff(Q, axis=0)).sum((1, 2)); c = np.convolve(mv, np.ones(want - 1), 'valid'); k0 = int(np.argmax(c)) if kind in ('dance', 'cheer', 'film', 'clap', 'wave', 'croon', 'sweep') else 0; k0 = min(k0, len(Q) - want); Q, X, feet = Q[k0:k0 + want], X[k0:k0 + want], feet[k0:k0 + want]
    c = feet.mean((0, 1)); X[:, :2] -= c[:2] / hz
    for i in range(1, len(Q)): s = np.sign((Q[i] * Q[i - 1]).sum(-1)); Q[i] *= np.where(s == 0, 1, s)[:, None]
    beat = 0
    if kind == 'dance': z = X[:, 2] - np.convolve(X[:, 2], np.ones(15) / 15, 'same'); z = z[8:-8]; ac = np.array([(z[:-k] * z[k:]).mean() for k in range(3, 20)]) / (z.var() + 1e-9); beat = round((3 + int(np.argmax(ac))) / RATE, 3)
    sl = np.linalg.norm(np.diff(feet, axis=0), axis=-1).max(); return dict(name=n, kind=kind, sex=n[0], q=Q, x=X, beat=beat), f'{n} {len(Q)} frames, beat {beat}, fastest foot {sl * RATE:.2f} m/s'
def drums():   # CMU motion capture, subject 79 or 80 at the drums: where the hands are, seen from the hips, and how the back and head lean
    f = next(os.path.join(r, n) for r, _, L in os.walk(CMU) for n in L if n == '79_18.bvh'); L = open(f).read().split('\n'); names, par, off, ch, st = [], [], [], [], []; i = 0
    while 'MOTION' not in L[i]:
        p = L[i].split()
        if p and p[0] in ('ROOT', 'JOINT', 'End'): names.append(p[1] if p[0] != 'End' else 'end'); par.append(st[-1] if st else -1); st.append(len(names) - 1); ch.append([])
        elif p and p[0] == 'OFFSET': off.append([float(x) for x in p[1:4]])
        elif p and p[0] == 'CHANNELS': ch[-1] = p[2:]
        elif p and p[0] == '}': st.pop()
        i += 1
    n = int(L[i + 1].split()[1]); dt = float(L[i + 2].split()[2]); D = np.array([[float(x) for x in l.split()] for l in L[i + 3:i + 3 + n] if l.strip()]); rot = {'X': lambda a: Matrix.Rotation(a, 3, 'X'), 'Y': lambda a: Matrix.Rotation(a, 3, 'Y'), 'Z': lambda a: Matrix.Rotation(a, 3, 'Z')}; out = []
    for fr in D[::max(1, round(1 / RATE / 2 / dt))]:
        k = 0; G, P = [], []
        for j in range(len(names)):
            r = Matrix.Identity(3); o = np.array(off[j])
            for c in ch[j]:
                if c.endswith('position'): o = o * 1.; o['XYZ'.index(c[0])] += fr[k]
                else: r = r @ rot[c[0]](np.radians(fr[k]))
                k += 1
            if par[j] < 0: G.append(np.array(r)); P.append(o)
            else: G.append(G[par[j]] @ np.array(r)); P.append(P[par[j]] + G[par[j]] @ o)
        out.append((np.array(P), G))
    ix = {a: names.index(a) for a in ('Hips', 'LeftHand', 'RightHand', 'LeftArm', 'RightArm', 'Head', 'Neck')}; P = np.array([o[0] for o in out]); up = np.array([0, 1., 0]); lr = (P[:, ix['LeftArm']] - P[:, ix['RightArm']]).mean(0); lr -= up * (lr @ up); lr /= np.linalg.norm(lr); fw = np.cross(lr, up); arm = np.linalg.norm(P[0, ix['LeftArm']] - P[0, ix['RightArm']]); k = .36 / arm; M = np.stack([-lr, fw, up]) * k; g = lambda a, b: (P[:, ix[a]] - P[:, ix[b]]) @ M.T
    mid = (P[:, ix['LeftArm']] + P[:, ix['RightArm']]) / 2; q = np.hstack([(P[:, ix['LeftHand']] - mid) @ M.T, (P[:, ix['RightHand']] - mid) @ M.T, (mid - P[:, ix['Hips']]) @ M.T, (P[:, ix['Head']] - mid) @ M.T]); mv = np.abs(np.diff(q[:, :6], axis=0)).sum(1); w = 250; k0 = int(np.argmax(np.convolve(mv, np.ones(w), 'valid'))) if len(q) > w + 1 else 0; q = q[k0:k0 + w]; print('drums', len(q), 'hands', q[:, :6].mean(0).round(2), q[:, :6].std(0).round(2), 'back', q[:, 6:9].mean(0).round(2)); return q
rs = np.random.RandomState(4); SKIN, HAIR, SHIRT, PANTS, SHOE, EYE, TRIM = range(7)
blob = bytearray(); META = dict(bones=B, par=[BI[PAR[b]] if b in PAR else -1 for b in B], folk=[], things=[], clips=[], rate=RATE)
def pad():
    while len(blob) % 4: blob.append(0)
def put(p, n, w, m, uv, t, face=None):
    ix = np.argsort(-w, 1)[:, :4]; w4 = np.take_along_axis(w, ix, 1); w4 /= w4.sum(1)[:, None]; w8 = np.round(w4 * 255).astype(int); w8[:, 0] += 255 - w8.sum(1); a = np.zeros(len(p), dtype=[('p', '<i2', 3), ('m', 'u1'), ('x', 'u1'), ('n', 'i1', 3), ('y', 'u1'), ('uv', '<u2', 2), ('b', 'u1', 4), ('w', 'u1', 4)]); a['p'] = np.round(p * 12000).clip(-32767, 32767); a['m'] = m; a['n'] = np.round(n * 127); a['uv'] = np.round(np.clip(uv, 0, 1) * 65535); a['b'] = ix; a['w'] = w8
    pad(); vo = len(blob); blob.extend(a.tobytes()); pad(); io = len(blob); blob.extend(t.astype('<u2').tobytes()); r = dict(v=vo, nv=len(p), i=io, ni=t.size)
    if face: pad(); r['f'] = len(blob); blob.extend(np.concatenate([np.pad(np.round(np.clip(q / k, -1, 1) * 127), ((0, 0), (0, 1))) for q, k in zip(face, FACE)], 1).astype('i1').tobytes())
    return r
# ---- what the band holds: x along the neck (away from the body), y out of its face, z up; a guitar, a bass, a microphone on its stand
MET, BODY_, DARK, NECK = EYE, SHIRT, SHOE, PANTS
def boxm(x0, x1, y0, y1, z0, z1, mat): P = np.array([[x, y, z] for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)], float); q = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]; P2 = np.array([P[i] for f in q for i in f]); t = np.array([[k * 4, k * 4 + 1, k * 4 + 2] for k in range(6)] + [[k * 4, k * 4 + 2, k * 4 + 3] for k in range(6)]); return P2, t, mat
def slab(out, d, mat, bev=.008):
    o = np.array(out, float)
    if len(o) > 12:
        for _ in range(2): nx = np.roll(o, -1, 0); o = np.stack([o * .75 + nx * .25, o * .25 + nx * .75], 1).reshape(-1, 2)
    n = len(o); c = o.mean(0); inn = c + (o - c) * (1 - bev / np.abs(o - c).max() * 1.6); L = [(inn, d / 2), (o, d / 2 - bev), (o, -d / 2 + bev), (inn, -d / 2)]; P = np.vstack([np.stack([q[:, 0], np.full(n, y), q[:, 1]], 1) for q, y in L] + [[[c[0], d / 2, c[1]], [c[0], -d / 2, c[1]]]]); t = []
    for k in range(3): t += [[k * n + i, k * n + (i + 1) % n, (k + 1) * n + i] for i in range(n)] + [[k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i] for i in range(n)]
    t += [[4 * n, (i + 1) % n, i] for i in range(n)] + [[4 * n + 1, 3 * n + i, 3 * n + (i + 1) % n] for i in range(n)]; t = np.array(t); N_ = normals(P, t); t = t if (N_[:n, 1]).mean() > 0 else t[:, ::-1]; return P, t, mat
def rod(a, b, r0, r1, mat, n=10): a, b = np.array(a, float), np.array(b, float); d = (b - a) / np.linalg.norm(b - a); s_ = np.cross(d, [.3, .9, .2]); s_ /= np.linalg.norm(s_); u_ = np.cross(d, s_); P = np.vstack([[p + (s_ * np.cos(q) + u_ * np.sin(q)) * r for q in np.linspace(0, 2 * np.pi, n + 1)[:-1]] for p, r in ((a, r0), (b, r1))] + [[a], [b]]); t = np.array([[i, (i + 1) % n, n + i] for i in range(n)] + [[(i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)] + [[2 * n, (i + 1) % n, i] for i in range(n)] + [[2 * n + 1, n + i, n + (i + 1) % n] for i in range(n)]); return P, t, mat
def thing(L): ps = []; [ps.append((P, t, np.eye(len(B))[np.zeros(len(P), int)], np.full(len(P), m), normals(P, t))) for P, t, m in L]; return ps
strat = [(-.215, -.02), (-.20, .085), (-.14, .135), (-.06, .118), (.0, .092), (.07, .112), (.13, .165), (.175, .175), (.168, .125), (.125, .060), (.135, .020), (.125, -.030), (.150, -.085), (.158, -.130), (.12, -.145), (.06, -.112), (.0, -.100), (-.07, -.130), (-.15, -.155), (-.20, -.110)]
def axe(neck, k, ns=6): return thing([slab([(-.02 * k + (x + .02) * 1.045 * k, z * 1.055 * k) for x, z in strat], .034, DARK, .004)] + [boxm(-.088 * k, neck + .02, .0415, .0428, -.019 + i * .038 / (ns - 1) - .0008 * (6 / ns), -.019 + i * .038 / (ns - 1) + .0008 * (6 / ns), MET) for i in range(ns)] + [boxm(.10 * k + (neck - .10 * k) * (1 - 2 ** (-i / 9)) * 1.6, .10 * k + (neck - .10 * k) * (1 - 2 ** (-i / 9)) * 1.6 + .003, .0398, .0408, -.026, .026, MET) for i in range(1, 12)] + [slab([(x * k, z * k) for x, z in strat], .042, BODY_), slab([(-.10 * k, -.085 * k), (-.02 * k, -.06 * k), (.10 * k, -.045 * k), (.13 * k, .035 * k), (.02 * k, .062 * k), (-.06 * k, .02 * k)], .047, TRIM, .002), boxm(.09 * k, neck, .018, .040, -.026, .026, NECK), slab([(neck, -.028), (neck + .05, -.045), (neck + .20, -.030), (neck + .20, .012), (neck + .04, .048), (neck, .028)], .018, NECK, .002), boxm(-.02, .0, .020, .030, -.04, .04, DARK), boxm(.05, .07, .020, .030, -.04, .04, DARK), boxm(-.10, -.075, .020, .034, -.042, .042, MET)] + [rod((neck + .05 + i * .025, 0, .02 - (i % 2) * .0), (neck + .05 + i * .025, 0, .055 - i * .006), .006, .006, MET, 5) for i in range(4)])
ban = lambda: thing([rod((0, 0, 0), (0, 0, .02), .15, .14, DARK, 16), rod((0, 0, .02), (0, 0, 1.38), .011, .009, MET, 8), rod((0, 0, 1.38), (0, -.05, 1.44), .012, .014, DARK, 8)]); mic = lambda: thing([rod((0, 0, -.125), (0, 0, .018), .0105, .0145, DARK, 14), rod((0, 0, .018), (0, 0, .034), .0145, .0215, DARK, 14), rod((0, 0, .046), (0, 0, .051), .0262, .0262, SHOE, 16)] + [rod((0, 0, .058 + .025 * np.sin(a)), (0, 0, .058 + .025 * np.sin(b)), .025 * np.cos(a), .025 * np.cos(b), MET, 16) for a, b in zip(np.radians([-65, -40, -18, 4, 26, 48, 68]), np.radians([-40, -18, 4, 26, 48, 68, 86]))]); stick = lambda: thing([rod((0, 0, -.12), (0, 0, .29), .0075, .005, NECK, 6)])

def strap():   # from the guitar's tail round the right side and the back over the left shoulder to its neck; seen from the chest
    c = np.array([(.22, .15, -.30), (.225, .03, -.24), (.19, -.10, -.15), (.09, -.165, -.02), (-.04, -.165, .11), (-.125, -.105, .20), (-.145, -.01, .235), (-.145, .085, .19), (-.14, .15, .08), (-.14, .20, -.04), (-.13, .215, -.10)]); t = np.linspace(0, len(c) - 1, 34); i = np.clip(t.astype(int), 0, len(c) - 2); k = (t - i)[:, None]; g = lambda j: c[np.clip(j, 0, len(c) - 1)]; P = .5 * (2 * g(i) + (g(i + 1) - g(i - 1)) * k + (2 * g(i - 1) - 5 * g(i) + 4 * g(i + 1) - g(i + 2)) * k ** 2 + (3 * g(i) - g(i - 1) - 3 * g(i + 1) + g(i + 2)) * k ** 3)
    d = np.gradient(P, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]; o = P * [1, 1, .4]; o /= np.linalg.norm(o, axis=1)[:, None]; s = np.cross(d, o); s /= np.linalg.norm(s, axis=1)[:, None]; V = np.vstack([P - s * .024, P + s * .024]); n = len(P); T = np.array([q for j in range(n - 1) for q in ((j, j + 1, n + j), (j + 1, n + j + 1, n + j))]); return thing([(V, T, SHIRT), (V - np.vstack([o, o]) * .003, T[:, ::-1], SHIRT)])
THINGS = lambda: dict(strap=strap(), guitar=axe(.47, 1.), bass=axe(.62, 1.05, 4), stand=ban(), mic=mic(), stick=stick(), phone=thing([boxm(-.039, .039, -.005, .005, -.08, .08, DARK), boxm(-.036, .036, -.0066, -.0052, -.077, .077, TRIM)]), walk=thing([boxm(-1, 1, 0, 1, -1, 0, DARK), boxm(-1, 1, -.02, .0, -.16, -.02, TRIM)]))
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); keep = lambda n, f: pickle.load(open(OUT + n, 'rb')) if n[2:-4] not in WHAT and os.path.exists(OUT + n) else (lambda r: (pickle.dump(r, open(OUT + n, 'wb')), r)[1])(f())
    M = keep('k-mesh.pkl', lambda: [one(i) for i in range(len(WHO))]); CANON.update(f=(M[0][1], M[0][4]), m=(M[10][1], M[10][4])); print('rest poses differ by at most', [round(max(float(np.degrees(np.arccos(np.clip((np.trace(m[4][j] @ CANON['f' if i < 10 else 'm'][1][j].T) - 1) / 2, -1, 1)))) for j in range(24)), 1) for i, m in enumerate(M)], 'woman to man', round(max(float(np.degrees(np.arccos(np.clip((np.trace(M[0][4][j] @ M[10][4][j].T) - 1) / 2, -1, 1)))) for j in range(24)), 1)); X = keep('k-tex.pkl', lambda: [tex(i) for i in range(len(WHO))]); C = keep('k-clips.pkl', lambda: []); have = {c['name'] for c, _ in C}; new = [clip((k, s, n)) for k, s, L in CLIPS for n in L.split() if n not in have]; C += new; new and pickle.dump(C, open(OUT + 'k-clips.pkl', 'wb'))   # (one after the other: Blender doesn't like to be forked)
    only = [int(w[1:]) for w in WHAT if re.match(r'^#\d+$', w)]   # (#0 #4 …: only these, so that several can work side by side)
    if 'sharp' in WHAT: print('photos, KB', [sharp(i, M[i][2]) for i in only or range(len(WHO))], flush=True)
    if only: sys.exit()
    from PIL import Image
    for (n, J, L, tall, _r), (_, sk) in zip(M, X): META['folk'].append(dict(name=n.split('/')[1], sex='f' if 'Female' in n else 'm', tall=round(tall, 3), skin=sk[:3], fair=sk[3], photo=[int((L[0]['m'] == j).any() and os.path.exists(OUT + f'arena-photo-{len(META["folk"])}{"bho"[j]}.webp')) for j in range(3)], joints=np.round(J, 4).tolist(), lod=[put(q['p'], q['n'], q['w'], q['m'] + 10, q['uv'], q['t'], q['face']) for q in L]))
    print([(f['name'], f['tall'], [l['ni'] // 3 for l in f['lod']], [l['nv'] for l in f['lod']]) for f in META['folk']])
    for f, (n, J, L, tall, _r) in zip(META['folk'], M):   # the singer's body: the same, with a hand that holds the microphone
        q = L[0]; a, b, c = q['grip']; e = put(a, b, c, q['m'] + 10, q['uv'], q['t'][:0]); f['lod'].append(dict(f['lod'][0], v=e['v']))
    for k, ps in THINGS().items(): v = [np.concatenate([p[j] for p in ps]) for j in (0, 4, 2, 3)]; o = np.cumsum([0] + [len(p[0]) for p in ps]); t = np.vstack([p[1] + a for p, a in zip(ps, o)]); META['things'].append(dict(name=k, lod=[put(*v, np.zeros((len(v[0]), 2)), t)]))
    for c, say in C:
        print(say); q = c['q'] / np.linalg.norm(c['q'], axis=-1)[..., None]; q = np.where(q[..., 3:] < 0, -q, q)[..., :3]; pad(); META['clips'].append(dict(name=c['name'], kind=c['kind'], sex=c['sex'], beat=c['beat'], n=len(q), q=len(blob))); blob.extend(np.round(q * 32767).astype('<i2').tobytes()); pad(); META['clips'][-1]['x'] = len(blob); blob.extend(np.round(c['x'] * 16000).astype('<i2').tobytes())
    d = drums(); pad(); META['drums'] = dict(at=len(blob), n=len(d), rate=RATE * 2); blob.extend(np.round(d * 16000).astype('<i2').tobytes())
    open(OUT + 'arena-people.bin', 'wb').write(blob); json.dump(META, open(OUT + 'arena-people.json', 'w'), separators=(',', ':'))
    # the cloth, faces and hair of all of them on one sheet, small: they are there at once, and the photographs take their place one by one: colours, and beside them in grey what is not skin (or how solid the hair is)
    n = len(X); N = 512; col = np.zeros((n * N, 3 * N, 3), 'uint8'); al = np.zeros((n * N // 2, 3 * N // 2), 'uint8')
    for i, (L, _) in enumerate(X):
        for j, a in enumerate(L): col[i * N:(i + 1) * N, j * N:(j + 1) * N] = a[..., :3]; al[i * N // 2:(i + 1) * N // 2, j * N // 2:(j + 1) * N // 2] = np.asarray(Image.fromarray(a[..., 3]).resize((N // 2, N // 2), Image.BOX))
    for k in (0, 1): Image.fromarray(col[k * (n // 2) * N:(k + 1) * (n // 2) * N]).save(OUT + f'arena-people-{k}.webp', quality=76, method=6)
    Image.fromarray(al).save(OUT + 'arena-people-a.webp', quality=70, method=6); print({f: os.path.getsize(OUT + f) for f in os.listdir(OUT) if not f.endswith('pkl')})
