# the mountains round the valley: a made-up range (ridged noise, worn by its own slopes), seen from the trail, once. R: light, G: 0 wood .5 rock 1 snow, B: how much air lies before it, A: is it there
import numpy as np
from PIL import Image
rng=np.random.default_rng(11);N=1500;CELL=16000/N   # 16 km square, eye at the middle of the lower edge... looking along +y
def noise(n,seed):
    r=np.random.default_rng(seed);g=r.random((n+3,int(n)+3));u=np.linspace(0,n,N,endpoint=False);i=u.astype(int);f=u-i;f=f*f*f*(f*(6*f-15)+10);a=g[np.ix_(i,i)];b=g[np.ix_(i,i+1)];c=g[np.ix_(i+1,i)];d=g[np.ix_(i+1,i+1)];fy=f[:,None];fx=f[None,:];return (a*(1-fx)+b*fx)*(1-fy)+(c*(1-fx)+d*fx)*fy
from scipy.ndimage import map_coordinates,gaussian_filter
Y,X=np.mgrid[0:N,0:N].astype(float);wx=(noise(9,1)-.5)*150+(noise(23,2)-.5)*44;wy=(noise(9,3)-.5)*150+(noise(23,4)-.5)*44
h=np.zeros((N,N));amp=1.;w=np.ones((N,N))
for k,(n) in enumerate([5,11,23,47,95,190,380]):
    v=1-np.abs(map_coordinates(noise(n,20+k),[Y+wy,X+wx],order=1,mode='reflect')*2-1);v=v*v*w;w=np.clip(v*1.7,0,1);h+=v*amp;amp*=.47
h/=h.max();x=(X-N/2)*CELL;y=Y*CELL;d=np.hypot(x,y);az=np.arctan2(x,np.maximum(y,1))
val=np.clip((np.abs(x-900*np.sin(y/5200.))-260)/2600,0,1);rise=np.clip((d-900)/5200,0,1)**1.15
H=(h**1.25)*2050*np.maximum(rise*(.35+.65*val),0)+val*rise*260;H=gaussian_filter(H,1.7)
gy,gx=np.gradient(H,CELL);n=np.stack([-gx,-gy,np.ones_like(H)],-1);n/=np.linalg.norm(n,axis=-1,keepdims=True)
S=np.array([.40,.90,.165]);S/=np.linalg.norm(S);S2=np.array([.62,.55,.36]);S2/=np.linalg.norm(S2)   # the painter's sun stands a little to the side, so that a slope against the light still has a shape
li=np.clip(n@S2,0,1);slope=1-n[...,2]
snow=np.clip((H-1050-500*(noise(60,60)-.5))/330,0,1)*np.clip((.60-slope)/.16,0,1);wood=np.clip((880-H+260*(noise(80,61)-.5))/170,0,1)*np.clip((.62-slope)/.2,0,1);alb=.5+.5*snow-.5*wood
WX,HY=4096,384;EL=.30;out=np.zeros((HY,WX,4));A=np.linspace(-np.pi/2*1.05,np.pi/2*1.05,WX);top=np.full(WX,-1.);ca,sa=np.cos(A),np.sin(A)
trees=rng.random((40,WX))
q=700.;k=0
while q<11000:
    px=(sa*q)/CELL+N/2;py=(ca*q)/CELL;ok=(px>1)&(px<N-2)&(py>1)&(py<N-2);px=np.clip(px,0,N-2);py=np.clip(py,0,N-2);co=[py,px];hh=map_coordinates(H,co,order=1);w_=map_coordinates(wood,co,order=1);l=map_coordinates(li,co,order=1);al=map_coordinates(alb,co,order=1)
    tr=w_*np.maximum(0,trees[k%40]-.45)*34*(q<5200);el=np.where(ok,(hh+tr-60)/q,-1);y1=np.clip(((1-el/EL)*HY),0,HY);y0=np.clip(((1-top/EL)*HY),0,HY);vis=el>top
    lo=np.where(vis)[0];air=1-np.exp(-((q/5600.)**1.15));lum=l*(1-.35*w_)*(.9+.25*trees[(k*7)%40])
    if len(lo):
        a=np.floor(y1[lo]).astype(int);b=np.ceil(y0[lo]).astype(int);b=np.minimum(b,HY)
        for r in range(a.min(),b.max()):
            m=(r>=a)&(r<b)
            if m.any():
                c=lo[m];new=out[r,c,3]<.5;c=c[new];out[r,c]=np.stack([lum[c],al[c],np.full(len(c),air),np.ones(len(c))],-1)
    top=np.maximum(top,el);q*=1.0042;k+=1
im=Image.fromarray((np.clip(out,0,1)*255).astype(np.uint8),'RGBA');im.save('/home/claude/loudbox/rooms/hunt-peaks.webp',quality=90,method=5,exact=True)
o=out;sh=(o[...,0:1]*np.array([1.3,.85,.55])+np.array([.2,.22,.3]))*(.25+.75*o[...,1:2]);sh=sh*(1-o[...,2:3])+np.array([.9,.65,.5])*o[...,2:3];sh=np.where(o[...,3:]>.5,sh,np.array([.8,.7,.7]));Image.fromarray((np.clip(sh,0,1)**.8*255).astype(np.uint8)).crop((900,0,3200,384)).save('/home/claude/lab/a.jpg')
