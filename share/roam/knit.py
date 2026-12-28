"""knit(A, F, pos, wh): where faces of one rounded thing meet, their light meets too; else every little face shows as a patch of its own. A: the maps of light, changed in place"""
import numpy as np
def knit(A, F, pos, wh, MATS):
    I = [i for i in pos if not isinstance(i, tuple) and len(F[i][0]) == 4]; P = np.stack([F[i][0] for i in I]); N = np.stack([np.asarray(F[i][1], float) if len(F[i][1]) == 4 else np.repeat(np.asarray(F[i][1], float)[:1], 4, 0) for i in I]); m = np.array([F[i][4] for i in I])
    key = np.concatenate([np.round(P * 4000).astype(np.int64).reshape(-1, 3), np.round(N * 12).astype(np.int64).reshape(-1, 3), np.repeat(m, 4)[:, None]], 1); _, inv, cnt = np.unique(key, axis=0, return_inverse=True, return_counts=True); inv = inv.ravel(); xy = np.array([pos[i] for i in I]); w = np.array([wh[i] for i in I]); X = np.stack([xy[:, 0], xy[:, 0] + w[:, 0] - 1, xy[:, 0] + w[:, 0] - 1, xy[:, 0]], 1).ravel(); Y = np.stack([xy[:, 1], xy[:, 1], xy[:, 1] + w[:, 1] - 1, xy[:, 1] + w[:, 1] - 1], 1).ravel(); shared = (cnt[inv] > 1).reshape(-1, 4).any(1); print('knit', len(I), 'faces', int(shared.sum()), 'meet others', flush=True)
    groups = {}; [groups.setdefault((int(a), int(b)), []).append(j) for j, (a, b) in enumerate(w) if shared[j]]
    for a in A:
        c = a[Y, X].astype(np.float64); lg = np.log(np.maximum(c, 0) + 1e-3); s = np.zeros((len(cnt), 3)); np.add.at(s, inv, lg); d = (s[inv] / cnt[inv][:, None] - lg).reshape(-1, 4, 3)
        for (gw, gh), J in groups.items():
            J = np.array(J); u, v = np.meshgrid(np.arange(gw) / max(gw - 1, 1), np.arange(gh) / max(gh - 1, 1)); B = np.stack([(1 - u) * (1 - v), u * (1 - v), u * v, (1 - u) * v], -1).reshape(-1, 4)
            for c0 in range(0, len(J), 20000):
                j = J[c0:c0 + 20000]; f = np.exp(np.einsum('tc,jck->jtk', B, d[j])); xx = xy[j, 0][:, None] + np.tile(np.arange(gw), gh)[None]; yy = xy[j, 1][:, None] + np.repeat(np.arange(gh), gw)[None]; a[yy, xx] = np.maximum((a[yy, xx] + 1e-3) * f - 1e-3, 0)
