# the sheet of stuffs: 4 by 4 tiles, each shows 4 metres
import numpy as np; from PIL import Image,ImageDraw,ImageFilter
N=640; rg=np.random.default_rng(5); OUT='/home/claude/loudbox/rooms/storm'
def spec(p,seed,k0=1,k1=240,sx=1,sy=1): g=np.random.default_rng(seed); ky,kx=np.fft.fftfreq(N)*N*sy,np.fft.fftfreq(N)*N*sx; k=np.hypot(ky[:,None],kx[None]); s=np.where((k>=k0)&(k<=k1*max(sx,sy)),1/np.maximum(k,1)**p,0); a=np.fft.ifft2(np.fft.fft2(g.normal(size=(N,N)))*s).real; lo,hi=np.percentile(a,[2,98]); return np.clip((a-lo)/(hi-lo),0,1)
C=lambda *c: np.array(c,float)[None,None]
def mix(a,b,t): t=np.clip(t,0,1)[...,None]; return a*(1-t)+b*t
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
grain=lambda s: spec(1.15,s,2,240,.055,1)   # drawn out up and down
yy,xx=np.mgrid[0:N,0:N]/N
def bare(s): g=grain(s); g2=spec(1.6,s+50,1,60,.12,1); c=mix(C(.075,.066,.058),C(.33,.30,.265),g*.65+g2*.45-.05); cr=ss(.10,.02,grain(s+90)); return mix(c,C(.03,.026,.022),cr*.8)
def painted(s,col,wear,dirt=.35): b=bare(s); w=grain(s+3)*.55+spec(1.5,s+4,1,120)*.6; m=ss(wear-.10,wear+.10,w); f=spec(1.8,s+6,1,30); c=C(*col)*(.78+.34*f[...,None]); c=mix(c,c*C(.55,.52,.48),spec(1.7,s+8,1,60,.25,1)*dirt); return mix(b,c,m)
T={}
T[0]=painted(1,(.36,.045,.032),.30); T[1]=painted(2,(.72,.71,.66),.20,.30); T[2]=bare(3); T[14]=painted(4,(.70,.66,.55),.10,.42)
# shingles
row=.17/4*1.0; r_=np.floor(yy/row); off=(r_%2)*.5+ (r_*.37%1)*.1; col=np.floor(xx/(row*1.6)+off); h=(np.sin(r_*12.99+col*78.2)*43758.5)%1; e=np.minimum(yy/row-r_,1); gap=np.abs((xx/(row*1.6)+off)%1-.5); c=mix(C(.040,.040,.042),C(.125,.115,.105),h*.8+spec(.9,11)*.5-.15); c*=(1-.55*ss(.88,1.,e)-.35*ss(.47,.5,gap))[...,None]; T[3]=mix(c,C(.10,.12,.05),ss(.72,.95,spec(1.8,12,1,40))*.5)
def ribs(p): return .5+.5*np.cos(xx*2*np.pi*p)
rb=ribs(32); rust=ss(.50,.80,spec(1.7,21,1,140)*.75+spec(1.4,22,1,200,.15,1)*.45); c=mix(C(.22,.23,.24),C(.46,.47,.48),rb*.7+spec(1.5,23)*.35); ro=mix(C(.12,.045,.02),C(.34,.15,.06),spec(1.2,24)); T[4]=mix(c,ro*(.6+.4*rb[...,None]),rust)
rb=.5+.5*np.cos(yy*2*np.pi*26); c=mix(C(.30,.31,.32),C(.56,.57,.57),rb*.55+spec(1.6,31)*.45); T[5]=mix(c,C(.24,.15,.09),ss(.74,.96,spec(1.5,32,1,200,1,.2))*.7)
# a window: frame, bars, dark glass that holds the sky, curtains
im=np.zeros((N,N,3))+C(.70,.69,.64); g=(np.abs(xx-.5)<.42)&(np.abs(yy-.5)<.43); bars=(np.abs(xx-.5)<.022)|(np.abs(yy-.5)<.026); sk=mix(C(.020,.026,.032),C(.16,.21,.25),ss(.9,.0,yy+spec(1.9,41,1,14)*.5-.2)); cur=ss(.30,.36,np.abs(xx-.5))*(.6+.4*np.sin(xx*140)); sk=mix(sk,C(.30,.26,.20),cur*.75); im[g]=sk[g]; im[g&bars]=(.62,.61,.57); ed=ss(.40,.42,np.maximum(np.abs(xx-.5),np.abs(yy-.5)*.977))*ss(.45,.42,np.maximum(np.abs(xx-.5),np.abs(yy-.5)*.977)); T[6]=im*(1-.6*ed[...,None])*(.85+.2*spec(1.6,42))[...,None]
bh=.09/4*1.6; r_=np.floor(yy/bh); o=(r_%2)*.5; cc=np.floor(xx/(bh*2.6)+o); h=(np.sin(r_*12.99+cc*78.2)*43758.5)%1; mo=np.maximum(ss(.40,.48,np.abs(yy/bh-r_-.5)),ss(.455,.49,np.abs((xx/(bh*2.6)+o)%1-.5))); T[7]=mix(mix(C(.17,.065,.045),C(.34,.15,.10),h*.7+spec(1.1,51)*.4),C(.33,.31,.28),mo)*(.8+.3*spec(1.7,52))[...,None]
st=spec(.75,61,3,300,.06,1); T[8]=mix(C(.17,.115,.045),C(.60,.44,.20),st*.8+spec(1.4,62,1,60)*.4-.1); rr=np.hypot(xx-.5,yy-.5); aa=np.arctan2(yy-.5,xx-.5); sp=.5+.5*np.sin(rr*2*np.pi*34+aa+spec(1.6,63,1,40)*5); T[9]=mix(C(.12,.08,.03),C(.58,.43,.20),sp*.55+spec(.7,64)*.5)
im=painted(71,(.10,.17,.15),.12); f=np.zeros((N,N)); 
for x0,x1,y0,y1 in((.12,.46,.08,.46),(.54,.88,.08,.46),(.12,.46,.54,.92),(.54,.88,.54,.92)): d=np.maximum(np.maximum(x0-xx,xx-x1),np.maximum(y0-yy,yy-y1)); f+=ss(.02,.0,np.abs(d))
T[10]=im*(1-.6*np.clip(f,0,1)[...,None]); k=np.hypot(xx-.92,yy-.52); T[10][k<.022]=(.6,.45,.15)
bk=spec(1.0,81,2,240,.10,1); T[11]=mix(C(.045,.036,.028),C(.25,.205,.16),bk*.8+spec(1.5,82,1,80)*.4-.12)
im=np.zeros((N,N,3))+.02; q=[(.62,.60,.55),(.030,.026,.024),(.50,.27,.22),(.06,.10,.14)]; fr=spec(.8,91,4,300,1,.25)[...,None]
for i,cq in enumerate(q): im[:,int(i*N/4):int((i+1)*N/4)]=cq
im=np.where(xx[...,None]<.5,np.where(xx[...,None]<.25,C(.030,.026,.024),C(.62,.60,.55)),np.where(xx[...,None]<.75,C(.62,.60,.55),C(.50,.27,.22))); T[12]=im*(.75+.45*fr)
T[13]=C(.028,.028,.030)*(.7+.6*spec(1.3,95))[...,None]; T[15]=np.zeros((N,N,3))+.5
A=np.zeros((4*N,4*N,3))
for k,t in T.items(): A[k//4*N:(k//4+1)*N,k%4*N:(k%4+1)*N]=t
im=Image.fromarray((np.clip(A,0,1)**.5*255+rg.random(A.shape)).clip(0,255).astype(np.uint8)); im.save('a/tiles.png'); im.resize((1000,1000)).save('r/tiles.jpg')
