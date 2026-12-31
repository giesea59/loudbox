"""The people of The Last Round and everything they can do.   python bar_people.py make | moves m | moves f | ao | write
   make: each of them from their Rocketbox avatar (MIT licence), standing still -> out/bar-<name>.pkl      moves: the recorded movements, once for the men and once for the women (they share their bones; only the lengths differ)
   write: town/roam/bar-people.bin (roam-folk.js reads it), bar-moves.bin (night-folk.js: how every bone is turned at every step), the pictures"""
import sys, os, json, struct, gzip, pickle, glob, math, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); OUT = HERE + '/out/'; os.makedirs(OUT, exist_ok=True); T = HERE + '/../../../town/roam/'
WHO = dict(hank='Male_Adult_14', mae='Female_Adult_13', sal='Male_Adult_13', duke='Male_Adult_07', kid='Male_Adult_17', eddie='Male_Adult_16', needles='Male_Adult_18', rosa='Female_Adult_15', marge='Female_Adult_09', cobb='Police_Male_03', reyes='Police_Male_07')
# name of the movement, from the recording, seconds it may last
M = dict(idle0=('idle_breathe_01', 8), idle1=('idle_neutral_01', 8), idle2=('idle_neutral_05', 8), idle3=('idle_waiting_01', 8), look=('idle_look_around_01', 8), scratch=('idle_scratch_head_01', 6), talk0=('gestic_talk_neutral_01', 9), talk1=('gestic_talk_neutral_02', 9), talk2=('gestic_talk_relaxed_01', 9), talk3=('gestic_talk_excited_01', 9), talk4=('gestic_talk_cool', 8), hear0=('gestic_listen_neutral_01', 7), hear1=('gestic_listen_relaxed_01', 7), hear2=('gestic_listen_accept_01', 5), hear3=('gestic_listen_deny_01', 5), hear4=('gestic_listen_angry_01', 6), laugh0=('gestic_laugh_loud', 6), laugh1=('gestic_laugh_low', 5), shrug=('gestic_shrug_01', 4), think=('gestic_thoughtful_01', 7), hold=('drink_idle', 8), drink=('drink_drinking', 8), drunk=('idle_drunk_01', 8),
    sit0=('sit_table_idle_neutral_01', 8), sit1=('sit_table_idle_relaxed_01', 8), sit2=('sit_table_gestic_thoughtful', 7), sit3=('sit_table_idle_look_around', 8), sit4=('sit_table_gestic_shrug_01', 5), high0=('sit_chair_idle_neutral_01', 8), high1=('sit_chair_idle_relaxed_01', 8), high2=('sit_chair_idle_look_around', 8), dance0=('dancing_neutral', 9), dance1=('dancing_cool', 9), dance2=('dancing_silly', 9), dance3=('dancing_aggressive', 9), cheer0=('cheer_01', 5), cheer1=('cheer_03', 5), clap=('claphands_01', 5), angry=('idle_angry_01', 7), nervous=('idle_nervous_01', 7), wave=('wave_01', 4), work=('work_mid', 9), table=('work_table', 9), calm=('moderate_01', 6), notes=('documents_note', 8), crouch=('crouch_idle', 5),
    walk0=('walk_neutral_01', 0), walk1=('walk_slow_01', 0), walk2=('walk_fast_01', 0), walk3=('walk_drunk', 0), walk4=('walk_bruised', 0), run=('run_neutral', 0))
def body():
    import crowd, rig; got = {}; was = rig.load
    def load(f): got['a'] = was(f); return got['a']
    rig.load = load; crowd.rig.load = load
    for n in (sys.argv[2:] or WHO):
        crowd.WHO[n] = dict(n=n, who=WHO[n], clip=[('f_idle_breathe_01' if 'Female' in WHO[n] else 'm_idle_breathe_01', 0, 2.4)], at=(0, 0, 0, 0)); os.makedirs(crowd.LIT, exist_ok=True); r = crowd.make(n); a = got['a']; Z = np.diag([-1., -1, 1]); B = a['B']; K = crowd.KEEP[:-1]; H = np.array([a['H'][B.index(k)] for k in K]) @ Z
        X = r['X']; P = r['P']; r['H'] = H; r['par'] = [next((K.index(B[j]) for j in up(a['par'], B.index(k)) if B[j] in K), -1) for k in K]; r['lid'] = []
        bl = a['K'].get('AU_45_Blink')
        for s in 'RL':   # which way a lid turns to shut
            i = K.index(f'Bip01 {s}EyeBlinkTop'); k = a['W'][:, B.index(f'Bip01 {s}EyeBlinkTop')] > .3; w = np.zeros(3)
            if bl is not None and k.any(): q = a['v'][k] - a['H'][B.index(f'Bip01 {s}EyeBlinkTop')]; dv = bl[k]; z = np.zeros(k.sum()); A = np.concatenate([np.stack([z, q[:, 2], -q[:, 1]], 1), np.stack([-q[:, 2], z, q[:, 0]], 1), np.stack([q[:, 1], -q[:, 0], z], 1)]); w = np.linalg.lstsq(A, dv.T.ravel(), rcond=None)[0]
            r['lid'].append((w @ Z).tolist())
        r['q'] = dict(n=n, who=WHO[n], at=(0, 0, 0, 0), walk='x'); r['speed'] = 1.35; r['Q'] = r['Q'][:2]; r['Xs'] = r['Xs'][:2]; r['L'] = 1.; pickle.dump(r, open(f'{OUT}bar-{n}.pkl', 'wb')); print(n, 'made', len(P), 'high', round(P[:, 2].max(), 2), flush=True)
def up(par, i):
    i = par[i]
    while i >= 0: yield i; i = par[i]
def moves(sex):
    """-> out/moves-<sex>.pkl: {name: (turns [steps, bones, 4], where the hips are, relative to how high they stand, steps a second, metres a second)}"""
    import crowd, rig; from scipy.spatial.transform import Rotation as Rot; who = 'Male_Adult_14' if sex == 'm' else 'Female_Adult_13'; d = glob.glob(crowd.R_ + f'Avatars/*/{who}')[0]; a = rig.load(f'{d}/Export/{who}_facial.fbx'); B = a['B']; ix = [B.index(k) for k in crowd.KEEP[:-1]]; Z = np.diag([-1., -1, 1]); out = {}; pel = B.index('Bip01 Pelvis')
    for k, (c, sec) in M.items():
        f = f'{sex}_{c}'
        if not glob.glob(crowd.R_ + f'Animations/*/{f}.max.fbx'): f = f'm_{c}'
        sp = 0.
        if not sec: Q, x0, sp = crowd.stride(a, f); fps = 30
        else: Q, x0 = crowd.join([crowd.clip(a, f, 0, sec, 2)]); fps = 15
        S = crowd.qr(Q); X = crowd.chain(a, S, x0); org = X[:, pel].mean(0) * [1, 1, 0]; p = (X[:, pel] - org) @ Z / a['H'][pel][2]; q = Rot.from_matrix((Z @ S[:, ix] @ Z).reshape(-1, 3, 3)).as_quat().reshape(len(S), len(ix), 4)
        for t in range(1, len(q)): q[t] *= np.where((q[t] * q[t - 1]).sum(1) < 0, -1, 1)[:, None]
        out[k] = (q.astype(np.float32), p.astype(np.float32), fps, float(sp)); print(sex, k, len(q), 'steps', round(len(q) / fps, 1), 's hips', p.mean(0).round(2), round(sp, 2), flush=True)
    pickle.dump(out, open(f'{OUT}moves-{sex}.pkl', 'wb'))
def ao():   # what of the light round them each point of them sees, standing
    import bpy; sys.path.insert(0, HERE + '/..'); from scene import start; start(128, 64, 64); s = bpy.context.scene; W = s.world.node_tree.nodes['Background']; W.inputs[0].default_value = (1, 1, 1, 1); W.inputs[1].default_value = 1.; s.cycles.use_denoising = False; s.cycles.use_adaptive_sampling = False; m = bpy.data.materials.new('w'); m.use_nodes = True
    from scipy.spatial.transform import Rotation as Rot; import crowd; res = {}
    for i, n in enumerate(WHO):
        r = pickle.load(open(f'{OUT}bar-{n}.pkl', 'rb')); me = bpy.data.meshes.new(n); k = ~np.isin(r['X'][r['F'][:, 0]], (crowd.KIND['lens'], crowd.KIND['glass'])); me.from_pydata(r['wv'].tolist(), [], r['F'][k].tolist()); me.materials.append(m); me.normals_split_custom_set_from_vertices(r['wn'].tolist()); o = bpy.data.objects.new(n, me); o.location = (i * 20, 0, 0); s.collection.objects.link(o); a = me.color_attributes.new('B', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = a; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT'}, target='VERTEX_COLORS'); b = np.empty(len(r['wv']) * 4, np.float32); a = me.color_attributes['B']; a.data.foreach_get('color', b); res[n] = np.clip(b.reshape(-1, 4)[:, :3].mean(1, keepdims=True).repeat(3, 1), .05, 1); print(n, res[n].mean(), flush=True); bpy.data.objects.remove(o)
    np.savez(crowd.LIT + 'ao.npz', **res)
def write():
    import crowd; from concurrent.futures import ThreadPoolExecutor as TP; ps = [pickle.load(open(f'{OUT}bar-{n}.pkl', 'rb')) for n in WHO]; crowd.write(ps, T, 'bar-people.bin'); blob = b''; head = dict(bones=[k.replace('Bip01 ', '') for k in crowd.KEEP], who={p['q']['n']: dict(sex='f' if 'Female' in WHO[p['q']['n']] else 'm', H=np.round(p['H'], 5).tolist(), par=p['par'], lid=np.round(p['lid'], 4).tolist()) for p in ps}, moves=dict(m={}, f={}))
    for s in 'mf':
        for k, (q, p, fps, sp) in pickle.load(open(f'{OUT}moves-{s}.pkl', 'rb')).items(): head['moves'][s][k] = dict(at=len(blob) // 2, n=len(q), fps=fps, v=round(sp, 3)); blob += np.concatenate([np.round(p * 16383)[:, None].repeat(1, 1).reshape(len(q), 3), np.round(q * 32767).reshape(len(q), -1)], 1).astype('<i2').tobytes()
    h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); f = T + 'bar-moves.bin'; open(f, 'wb').write(gzip.compress(b'ROAM' + struct.pack('<I', len(h)) + h + blob, 9)); print('moves', len(blob) / 1e6, 'packed', os.path.getsize(f) / 1e6)
    list(TP(4).map(lambda p: crowd.pictures(p, T), ps))
if __name__ == '__main__': dict(make=body, moves=lambda: moves(sys.argv[2]), ao=ao, write=write)[sys.argv[1]]()
