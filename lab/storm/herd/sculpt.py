"""step 1: the cow as one fine surface: python sculpt.py -> work/fine.npz (P, Q)"""
import os, numpy as np, body, mesh
os.makedirs('work', exist_ok=True); B = body.build('cow'); f = lambda x, y, z: np.minimum(B.f(x, y, z), B.eyeball(np.abs(x), y, z))
P, Q = mesh.nets(f, (-.42, -1.02, -.02), (.42, 1.54, 1.56), .0046); P = mesh.onto(f, P, 1, .004); np.savez('work/fine.npz', P=P.astype(np.float32), Q=Q); print(len(P))
