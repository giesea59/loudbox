import sys; sys.path.insert(0,'/home/user/lab/pd'); import mlexr,numpy as np
o=mlexr.read('/home/user/lab/pd/pool/bedsky.exr'); print({k:(float(v.min()),float(np.median(v)),float(v.max())) for k,v in o.items()})
g=lambda s:[v for k,v in o.items() if k.endswith(s)][0]
np.save('/home/user/lab/pd/pool/bedsky.npy',np.stack([g('Combined.R'),g('Combined.G'),g('Combined.B'),g('Combined.A')],2)); np.save('/home/user/lab/pd/pool/bedz.npy',g('.Z') if any(k.endswith('.Z') for k in o) else g('.V'))
