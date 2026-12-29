"""from the field to a surface: surface nets on a grid that is only worked out near the skin (numpy)"""
import numpy as np

def field_grid(f, lo, hi, h, C=4):
    n = [int(np.ceil((hi[i] - lo[i]) / h / C)) * C + 1 for i in range(3)]; ax = [lo[i] + h * np.arange(n[i]) for i in range(3)]
    c = [a[::C] for a in ax]; X, Y, Z = np.meshgrid(*c, indexing='ij'); G = f(X.ravel(), Y.ravel(), Z.ravel()).reshape(X.shape)
    near = np.abs(G) < h * C * 2.2 + .02; b = np.zeros([k - 1 for k in G.shape], bool)
    for i in (0, 1):
        for j in (0, 1):
            for k in (0, 1): b |= near[i:G.shape[0] - 1 + i, j:G.shape[1] - 1 + j, k:G.shape[2] - 1 + k]
    F = np.repeat(np.repeat(np.repeat(G, C, 0), C, 1), C, 2)[:n[0], :n[1], :n[2]].copy(); m = np.repeat(np.repeat(np.repeat(b, C, 0), C, 1), C, 2); M = np.zeros(F.shape, bool); M[:m.shape[0], :m.shape[1], :m.shape[2]] |= m
    M[1:] |= M[:-1].copy(); M[:, 1:] |= M[:, :-1].copy(); M[:, :, 1:] |= M[:, :, :-1].copy(); I = np.argwhere(M); out = np.empty(len(I))
    for s in range(0, len(I), 400000): q = I[s:s + 400000]; out[s:s + 400000] = f(ax[0][q[:, 0]], ax[1][q[:, 1]], ax[2][q[:, 2]])
    F[M] = out; return F

def nets(f, lo, hi, h):
    F = field_grid(f, lo, hi, h); S = F < 0; a, b, c = [k - 1 for k in F.shape]; cnt = np.zeros((a, b, c), np.int8)
    co = [(i, j, k) for k in (0, 1) for j in (0, 1) for i in (0, 1)]
    for i, j, k in co: cnt += S[i:a + i, j:b + j, k:c + k]
    I = np.argwhere((cnt > 0) & (cnt < 8)); V = np.stack([F[I[:, 0] + i, I[:, 1] + j, I[:, 2] + k] for i, j, k in co], 1); P = np.zeros((len(I), 3)); m = np.zeros(len(I)); co = np.array(co)
    for p in range(8):
        for q in range(p + 1, 8):
            if np.abs(co[p] - co[q]).sum() != 1: continue
            s = (V[:, p] < 0) != (V[:, q] < 0); t = np.where(s, V[:, p] / np.where(s, V[:, p] - V[:, q], 1), 0)[:, None]; P += np.where(s[:, None], co[p] + (co[q] - co[p]) * t, 0); m += s
    P = np.array(lo) + (I + P / m[:, None]) * h; ID = np.full((a, b, c), -1, np.int32); ID[I[:, 0], I[:, 1], I[:, 2]] = np.arange(len(I)); T = []
    for ax in range(3):
        u, v = [(1, 2), (2, 0), (0, 1)][ax]; sl0 = [slice(None)] * 3; sl1 = [slice(None)] * 3; sl0[ax] = slice(0, -1); sl1[ax] = slice(1, None); d = S[tuple(sl0)] != S[tuple(sl1)]; Q = np.argwhere(d); Q = Q[(Q[:, u] > 0) & (Q[:, v] > 0) & (Q[:, u] < ID.shape[u]) & (Q[:, v] < ID.shape[v]) & (Q[:, ax] < ID.shape[ax])]
        def g(du, dv): R = Q.copy(); R[:, u] -= du; R[:, v] -= dv; return ID[R[:, 0], R[:, 1], R[:, 2]]
        w = np.stack([g(1, 1), g(0, 1), g(0, 0), g(1, 0)], 1); ins = S[Q[:, 0], Q[:, 1], Q[:, 2]]; w[~ins] = w[~ins][:, ::-1]; w = w[(w >= 0).all(1)]; T.append(w)
    return P, np.concatenate(T)

def grad(f, P, e=.0015):
    G = np.stack([f(P[:, 0] + (e if i == 0 else 0), P[:, 1] + (e if i == 1 else 0), P[:, 2] + (e if i == 2 else 0)) - f(P[:, 0] - (e if i == 0 else 0), P[:, 1] - (e if i == 1 else 0), P[:, 2] - (e if i == 2 else 0)) for i in range(3)], 1) / (2 * e); return G

def onto(f, P, steps=3, most=.02):
    P = P.copy()
    for _ in range(steps): g = grad(f, P); l = np.maximum((g * g).sum(1), .05); d = f(P[:, 0], P[:, 1], P[:, 2]); s = g * (d / l)[:, None]; n = np.linalg.norm(s, axis=1); s *= np.minimum(1, most / np.maximum(n, 1e-9))[:, None]; P -= s
    return P
