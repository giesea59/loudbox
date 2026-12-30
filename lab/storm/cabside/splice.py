"""python splice.py <out of front.py> <the crop's out> <base|parts> u0,u1,v0,v1: a piece rendered again (CROP=u0,u1,v0,v1 front.py) goes into the whole picture"""
import sys, json, numpy as np
a, b, k, w = sys.argv[1:5]; u0, u1, v0, v1 = map(float, w.split(',')); W = json.load(open(a + '.json'))['win'][k]; A, B = np.load(f'{a}-{k}.npy'), np.load(f'{b}-{k}.npy'); d = A.shape[1] / (W[1] - W[0]); x, y = round((u0 - W[0]) * d), round((v0 - W[2]) * d); h, w = B.shape[:2]; print(A.shape, B.shape, x, y); A[y:y + h, x:x + w] = B; np.save(f'{a}-{k}.npy', A)
