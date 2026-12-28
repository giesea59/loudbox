import gzip,struct,json,numpy as np
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
class Lane:
    def __init__(s,f): s.f=f; s.b=bytearray(gzip.open(f).read()); s.n=struct.unpack('<I',s.b[4:8])[0]; s.h=json.loads(bytes(s.b[8:8+s.n])); s.o=8+s.n
    def part(s,k):
        q=next(p for p in s.h['parts'] if p['k']==k); r=np.frombuffer(s.b,np.dtype([('p','<u2',3),('m','u1',2),('n','i1',4),('u','<f2',2),('l','<u2',2),('c','u1',4)]),q['vn'],s.o+q['v']); lo,hi=np.array(q['lo']),np.array(q['hi']); return q,r,lo+r['p']/65535.*(hi-lo),np.frombuffer(s.b,'<u4',q['n'],s.o+q['i']).reshape(-1,3)
    def comps(s,k,lo,hi):
        q,r,P,F=s.part(k); c=P[F]; ok=((c>=lo)&(c<=hi)).all((1,2)); f=np.where(ok)[0]; G=F[f]; u,inv=np.unique(np.round(P[G.ravel()],3),axis=0,return_inverse=True); inv=inv.ravel().reshape(-1,3); e=np.r_[inv[:,:2],inv[:,1:]]; _,l=connected_components(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(len(u),)*2),False); lab=l[inv[:,0]]; M=s.h['mats']; out=[]
        for j in np.unique(lab): t=G[lab==j]; v=P[t.ravel()]; out.append(dict(f=f[lab==j],lo=v.min(0).round(3),hi=v.max(0).round(3),n=len(t),mat=M[r['m'][t[0,0],0]],col=(r['c'][t.ravel()][:,:3].mean(0)/255).round(2)))
        return out
    def drop(s,k,f):
        q,_,_,F=s.part(k); F=F.copy(); F[f]=0; s.b[s.o+q['i']:s.o+q['i']+q['n']*4]=F.astype('<u4').tobytes()
    def save(s,f=None): open(f or s.f,'wb').write(gzip.compress(bytes(s.b),9))
