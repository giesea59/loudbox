# cloth, satin label, worn print and the sewing machine's needle: pictures for the care label
import numpy as np, os
from PIL import Image, ImageDraw, ImageFilter
rng=np.random.default_rng(9); D=os.path.dirname(os.path.abspath(__file__))+'/'
def blur(a,sy,sx=None):
    sx=sy if sx is None else sx; f=np.fft.fft2(a); y=np.fft.fftfreq(a.shape[0])[:,None]; x=np.fft.fftfreq(a.shape[1])[None]
    return np.real(np.fft.ifft2(f*np.exp(-2*np.pi**2*((sy*y)**2+(sx*x)**2))))
nm=lambda a:(a-a.mean())/a.std()
save=lambda a,n,q=82:Image.fromarray(np.clip(a,0,255).astype('uint8')).save(D+n,quality=q,method=6)
# --- chambray: blue warp, pale weft, plain weave, slubs, and the soft hills of a shirt lying on a table
H,W=1200,2000; yy,xx=np.mgrid[0:H,0:W]; P=4
hills=nm(blur(rng.normal(size=(H,W)),70,260))*.8+nm(blur(rng.normal(size=(H,W)),230,90))*.6
sx=xx+hills*2.2; sy=yy+nm(blur(rng.normal(size=(H,W)),80))*2.2
ci=np.floor(sx/P).astype(int); ri=np.floor(sy/P).astype(int); fx=sx/P-ci; fy=sy/P-ri
over=(ci+ri)%2==0
warp=rng.normal(size=W)[ci%W]; weft=blur(rng.normal(size=(H,W)),.01,26); weft=nm(weft)[ri%H,xx]; weft2=rng.normal(size=H)[ri%H]
blue=np.array([60,92,138.]); pale=np.array([142,164,192.])
cw=blue*(1+.10*warp[...,None]); cf=pale*(1+.05*weft2[...,None]+.055*weft[...,None])
rw=np.sin(np.pi*fx)**.6*(.62+.38*np.sin(np.pi*fy)); rf=np.sin(np.pi*fy)**.6*(.62+.38*np.sin(np.pi*fx))
c=np.where(over[...,None],cw*(.62+.38*rw[...,None]),cf*(.56+.34*rf[...,None]))
gy,gx=np.gradient(blur(hills,14)*30); k=-gx*1.1-gy*1.5; light=1+.13*np.tanh(k/k.std()*.7)
c=c*.74+c.mean((0,1))*.26; c=c*light[...,None]*np.array([.80,.86,.96]); save(c,'cloth.webp',80)
# --- satin label tape: ribs along the weft, long sheen, a fold pressed across; multiplied with the label's colour
H,W=900,1200; yy,xx=np.mgrid[0:H,0:W]
rib=np.sin(yy*np.pi/1.5)*2.0; thread=nm(blur(rng.normal(size=(H,W)),.5,16))*1.7; sheen=nm(blur(rng.normal(size=(H,W)),46,420))*2.4
g=247+rib+thread+sheen
for y0,a in((612,9),):
    d=yy-y0-np.sin(xx/310)*2.5; g+=-a*np.exp(-(d/2.2)**2)+a*.55*np.exp(-((d-6)/5)**2)-a*.35*np.exp(-((d+16)/15)**2)
save(np.repeat(np.minimum(g,255)[...,None],3,2)*np.array([1,1,.992]),'satin.webp',84)
# --- thermal print: a few pinholes where the ribbon missed a thread, one dead dot in the print head
H,W=700,1500; yy,xx=np.mgrid[0:H,0:W]
v=nm(blur(rng.normal(size=(H,W)),.6,2.0))+.7*nm(blur(rng.normal(size=(H,W)),40,90)); a=1-np.clip((v-3.15)*1.6,0,1)*.8
a*=1-.55*np.exp(-((yy-262)/.7)**2)*np.clip(nm(blur(rng.normal(size=(1,W)),.01,30))+.5,0,1)
a=np.dstack([np.zeros((H,W,3)),a*255]).astype('uint8'); Image.fromarray(a,'RGBA').save(D+'print.webp',quality=80,method=6)
# --- dye: what one red sock does. It soaks in from the right, along the threads, and leaves tide marks where it stopped to dry
H,W=700,900; yy,xx=np.mgrid[0:H,0:W]
f=nm(blur(rng.normal(size=(H,W)),70,110))*.13+nm(blur(rng.normal(size=(H,W)),16,34))*.035+nm(blur(rng.normal(size=(H,W)),1.2,7))*.012
q=1-xx/W+f; A=.62-.12*q+.05*nm(blur(rng.normal(size=(H,W)),30,50))
for t,k in ((.16,.20),(.47,.16),(.83,.13)): d=q-t; A+=k*np.where(d>0,np.exp(-d/.006),np.exp(d/.06))-k*.35*(d>0)
rgb=np.ones((H,W,3))*np.array([234,72,100.]); Image.fromarray(np.dstack([rgb,np.clip(A,0,1)*255]).astype('uint8'),'RGBA').save(D+'dye.webp',quality=84,method=6)
# --- the spare button, sewn on beside the label with what was in the machine
n=640; yy,xx=np.mgrid[0:n,0:n]; x=(xx-n/2)/(n/2)*1.06; y=(yy-n/2)/(n/2)*1.06; r=np.hypot(x,y)
z=np.interp(r,[0,.55,.66,.80,.92,1],[.10,.10,.17,.23,.17,0]); z=blur(z,5); hol=[(-.155,-.155),(.155,-.155),(-.155,.155),(.155,.155)]
gy,gx=np.gradient(z*n/2); L=(-gx*.55-gy*.78+.55)/np.sqrt(1+gx**2+gy**2); L=L/.55
pearl=nm(blur(rng.normal(size=(n,n)),22,60))*.022; col=np.array([236,231,220.])*(.62+.38*np.clip(L,0,1.7)+pearl)[...,None]
for hx,hy in hol:
    d=np.hypot(x-hx,y-hy); m=np.clip((.082-d)*40,0,1)[...,None]; col=col*(1-m)+np.array([46,38,40.])*m; e=np.exp(-((d-.092)/.014)**2)[...,None]; col=col*(1-e*.22)
def strand(p,q,w):
    global col; p=np.array(p); q=np.array(q); L=np.hypot(*(q-p)); t=((x-p[0])*(q-p)[0]+(y-p[1])*(q-p)[1])/L; d=((x-p[0])*(q-p)[1]-(y-p[1])*(q-p)[0])/L
    sh=np.clip(1-np.abs(d+.02)/(w*1.5),0,1)*((t>0)&(t<L)); col=col*(1-.35*sh[...,None]); m=np.clip((w-np.abs(d))*70,0,1)*((t>-.02)&(t<L+.02)); s=(.72+.45*np.sqrt(np.clip(1-(d/w)**2,0,1)))*(1+.16*np.sin((t*3+d*2.2)*34)); col=col*(1-m[...,None])+np.array([200,30,46.])*s[...,None]*m[...,None]
for o in (-.03,.03): strand((-.155+o,-.155-o),(.155+o,.155-o),.027)
for o in (-.03,.03): strand((.155+o,-.155+o),(-.155+o,.155+o),.027)
al=np.clip((1-r)*n/2*.9,0,1); Image.fromarray(np.dstack([np.clip(col,0,255),al*255]).astype('uint8'),'RGBA').resize((320,320),Image.LANCZOS).save(D+'button.webp',quality=88,method=6)
# --- needle, clamp and presser foot
S=4; w,h=150*S,190*S; im=np.zeros((h,w,4)); yy,xx=np.mgrid[0:h,0:w]/float(S)
def steel(t,warm=0): # t across the rod, 0..1
    s=np.interp(t,[0,.08,.24,.36,.5,.72,.9,1],[52,120,176,250,196,120,92,150]); return np.dstack([s*(1+warm),s,s*(1.02-warm)])
def put(mask,col):
    m=mask[...,None]; im[...,:3]=im[...,:3]*(1-m)+col*m; im[...,3]=np.maximum(im[...,3],mask*255)
def rod(cx,r,y0,y1): put(((np.abs(xx-cx)<r)&(yy>=y0)&(yy<y1)).astype(float),steel(np.clip((xx-cx+r)/(2*r),0,1)))
# foot: shank at the back, then a flat plate with two toes
rod(91,7,0,112)
plate=((xx>38)&(xx<112)&(yy>=112)&(yy<150)); slot=(np.abs(xx-75)<10)&(yy>120); toe=(yy>150)&(yy<172)&(((xx>38+(yy-150)*.25)&(xx<65))|((xx>85)&(xx<112-(yy-150)*.25)))
m=((plate&~slot)|toe); col=np.interp(yy,[112,115,119,146,152,172],[90,250,205,170,235,150]); col=col+np.sin(yy*9)*2+(xx-75)*.35; put(m.astype(float),np.repeat(np.clip(col,0,255)[...,None],3,2))
rod(75,11,0,54); rod(75,8,54,74)
put(((xx>84)&(xx<103)&(np.abs(yy-64)<6.5)).astype(float),np.repeat(np.interp(yy,[57,61,66,71],[110,245,150,70])[...,None],3,2)); put(((xx>97)&(xx<106)&(np.abs(yy-64)<9.5)).astype(float),np.repeat((np.interp(yy,[54,60,66,74],[110,240,160,60])*(1-.25*(np.floor(yy*1.0)%2)))[...,None],3,2))
r=np.interp(yy,[74,84,158,176],[4.6,3.1,2.7,.25]); put(((np.abs(xx-75)<r)&(yy>=74)&(yy<176)).astype(float),steel(np.clip((xx-75+r)/(2*r),0,1)))
put(((np.abs(xx-75)<.95)&(yy>146)&(yy<155)).astype(float),np.full((h,w,3),25.))
o=Image.fromarray(np.clip(im,0,255).astype('uint8'),'RGBA').resize((300,380),Image.LANCZOS); o.save(D+'needle.webp',quality=88,method=6)
