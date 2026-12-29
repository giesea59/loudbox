"""python clear.py: where does a wire pass in front of the picture house's name or its marquee, seen from anywhere one can stand?"""
import sys,os,math; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); os.environ['STREET']='1'; import numpy as np, street, homes
c,span,over,gar=street.paths(); L={'contact':c}
def fine(P,n=60,sag=0): return np.concatenate([[np.array(a)*(1-t)+np.array(b)*t-[0,0,sag*4*t*(1-t)] for t in np.linspace(0,1,n)] for a,b in zip(P,P[1:])])
C={'contact':fine(c,200)}; C.update({f'span{i}':fine(P) for i,P in enumerate(span)}); C.update({f'over{i}':fine([a,b],60,s) for i,(a,b,s) in enumerate(over)}); C.update({f'garland{i}':np.array([(xa+(xb-xa)*t,street.YS+(street.YNF-street.YS)*t,z-s*(1-(2*t-1)**2)) for t in np.linspace(0,1,80)]) for i,(xa,xb,z,s) in enumerate(gar)})
def hits(e,P,x,y0,y1,z0,z1):
    P=P[(P[:,0]<e[0]-.3)&(P[:,0]>x)]; 
    if not len(P): return None
    k=(e[0]-x)/(e[0]-P[:,0]); y=e[1]+(P[:,1]-e[1])*k; z=e[2]+(P[:,2]-e[2])*k; m=(y>y0)&(y<y1)&(z>z0)&(z<z1); return (round(z[m].min(),1),round(z[m].max(),1)) if m.any() else None
N=['band','cat2','west','one']; spots=[(.35,-16.17,1.72),(.35,-16.17,1.72),(9,-17.9,1.65),(4.5,-17.4,1.7),(-24.6,-14.3,1.7),(-20.8,-11.4,1.7),(-17.7,-17.2,1.7),(0,-10.2,1.65)]
for e in spots: print(e,{(k,w):h for k,P in C.items() for w,b in (('name',(-26.44,-14.86,-14.14,5.0,11.95)),('marquee',(-24.85,-17.42,-11.58,3.56,4.8))) if (h:=hits(e,P,*b))})
tot=0; cnt={}
for x in np.arange(-24,26.5,1.):
    for y in np.arange(-19.5,-9.7,.5):
        tot+=1
        for k,P in C.items():
            for w,b in (('name',(-26.44,-14.86,-14.14,5.0,11.95)),('marquee',(-24.85,-17.42,-11.58,3.56,4.8))):
                h=hits((x,y,1.65),P,*b)
                if h: cnt.setdefault((k,w),[]).append((round(x,1),round(y,1),h))
print(tot); [print(k,len(v),v[::max(1,len(v)//9)]) for k,v in cnt.items()]
