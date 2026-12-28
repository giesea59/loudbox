# the eight faces a small coin can show, as heights (grey), 4 x 2 in one sheet
import numpy as np, math
from PIL import Image,ImageDraw,ImageFilter,ImageFont
Z=1024; OUT=Image.new('L',(4*256,2*256))
def P(pts,s=1,dx=0,dy=0): return [(Z/2+(x*s+dx)*Z/2,Z/2-(y*s+dy)*Z/2) for x,y in pts]
def arc(r,a0,a1,n=40): return [(r*math.cos(a0+(a1-a0)*i/n),r*math.sin(a0+(a1-a0)*i/n)) for i in range(n+1)]
def crown(d):
    d.polygon(P([(-.5,-.28),(-.58,.25),(-.30,.0),(0,.42),(.30,.0),(.58,.25),(.5,-.28)]),fill=230); d.rectangle([*P([(-.5,-.30)])[0],*P([(.5,-.44)])[0]],fill=255)
    for x,y in((-.58,.31),(0,.49),(.58,.31)): c=P([(x,y)])[0]; d.ellipse([c[0]-30,c[1]-30,c[0]+30,c[1]+30],fill=255)
def sun(d):
    for i in range(16): a=i*math.pi/8; b=.13; d.polygon(P([(.34*math.cos(a-b),.34*math.sin(a-b)),((.66 if i%2 else .56)*math.cos(a),(.66 if i%2 else .56)*math.sin(a)),(.34*math.cos(a+b),.34*math.sin(a+b))]),fill=210)
    d.ellipse([*P([(-.33,.33)])[0],*P([(.33,-.33)])[0]],fill=250); [d.ellipse([*P([(x-.05,.12)])[0],*P([(x+.05,.03)])[0]],fill=120) for x in(-.13,.13)]; d.arc([*P([(-.16,.10)])[0],*P([(.16,-.18)])[0]],20,160,fill=120,width=14)
def tower(d):
    for x,w,h in((-.42,.2,.10),(.42,.2,.10),(0,.30,.45)):
        d.rectangle([*P([(x-w/2,h)])[0],*P([(x+w/2,-.46)])[0]],fill=225)
        for k in(-1,0,1): d.rectangle([*P([(x+k*w*.38-w*.13,h+.10)])[0],*P([(x+k*w*.38+w*.13,h)])[0]],fill=235)
    d.rectangle([*P([(-.5,-.10)])[0],*P([(.5,-.46)])[0]],fill=200); d.pieslice([*P([(-.12,-.14)])[0],*P([(.12,-.60)])[0]],180,360,fill=60); d.rectangle([*P([(-.12,-.37)])[0],*P([(.12,-.46)])[0]],fill=60)
def dragon(d):
    pts=[(-.62,-.10),(-.40,.10),(-.20,.16),(-.05,.34),(.02,.60),(.12,.36),(.30,.55),(.30,.28),(.55,.32),(.42,.08),(.62,-.05),(.44,-.16),(.50,-.42),(.22,-.30),(.05,-.48),(-.02,-.24),(-.22,-.20),(-.38,-.30),(-.56,-.24)]; d.polygon(P(pts),fill=235); c=P([(-.02,.10)])[0]; d.ellipse([c[0]-36,c[1]-24,c[0]+36,c[1]+24],fill=70); d.line(P([(-.60,-.14),(-.24,-.08),(-.06,-.12)]),fill=90,width=16)
def ship(d):
    d.polygon(P([(-.55,-.20),(.55,-.20),(.40,-.45),(-.40,-.45)]),fill=235); d.polygon(P([(-.04,.55),(-.04,-.12),(-.48,-.12)]),fill=210); d.polygon(P([(.04,.45),(.04,-.12),(.44,-.12)]),fill=190); d.line(P([(0,.62),(0,-.2)]),fill=255,width=16)
def swords(d):
    for s in(-1,1): d.line(P([(-.5*s,-.5),(.45*s,.5)]),fill=235,width=44); d.line(P([(-.48*s,-.18),(-.18*s,-.46)]),fill=255,width=34)
def head(d):
    d.polygon(P([(-.10,-.50),(.36,-.50),(.30,-.22),(.40,.10),(.30,.42),(.0,.52),(-.24,.42),(-.30,.18),(-.42,-.02),(-.30,-.06),(-.32,-.22),(-.24,-.30),(-.08,-.28)]),fill=235); d.line(P([(-.26,.30),(.05,.36),(.36,.22)]),fill=140,width=30); c=P([(-.18,.12)])[0]; d.ellipse([c[0]-22,c[1]-14,c[0]+22,c[1]+14],fill=110)
def knot(d):
    for a in range(3): t=a*2*math.pi/3+math.pi/2; c=P([(.24*math.cos(t),.24*math.sin(t))])[0]; q=int(.31*Z/2); d.ellipse([c[0]-q,c[1]-q,c[0]+q,c[1]+q],outline=235,width=44)
f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf',84)
for k,fn in enumerate([dragon,crown,sun,tower,ship,swords,head,knot]):
    im=Image.new('L',(Z,Z),88); d=ImageDraw.Draw(im); fn(d); im=im.filter(ImageFilter.GaussianBlur(7)); d=ImageDraw.Draw(im)
    lt=Image.new('L',(Z,Z),0); s='LOVDBOX  REX  MVSICAE  '.replace('LOVDBOX','AVRVM')if k%2 else 'DRACO  CVSTOS  AVRI  '; 
    for i,ch in enumerate(s):
        a=math.pi/2-2*math.pi*i/len(s)-k; g=Image.new('L',(120,120),0); ImageDraw.Draw(g).text((60,60),ch,font=f,fill=255,anchor='mm'); g=g.rotate(math.degrees(a)-90,resample=3); x=Z/2+.785*Z/2*math.cos(a); y=Z/2-.785*Z/2*math.sin(a); lt.paste(g,(int(x-60),int(y-60)),g)
    A=np.maximum(np.array(im,float),88+np.array(lt.filter(ImageFilter.GaussianBlur(3)),float)*.5)
    yy,xx=np.mgrid[0:Z,0:Z]; R=np.hypot(xx-Z/2+.5,yy-Z/2+.5)/(Z/2); T=np.arctan2(yy-Z/2,xx-Z/2)
    rim=np.clip((R-.905)/.02,0,1)*np.clip((.985-R)/.02,0,1); bead=np.clip(1-np.hypot((R-.875)/.022,((T*84/(2*np.pi))%1-.5)/.36),0,1)**.5*(abs(R-.875)<.03); A=np.maximum(A,88+160*rim); A=np.maximum(A,88+110*bead); A[R>.99]=200
    OUT.paste(Image.fromarray(A.clip(0,255).astype(np.uint8)).resize((256,256),Image.LANCZOS),(k%4*256,k//4*256))
OUT.save('/home/user/lab/dh/out/relief.png')
