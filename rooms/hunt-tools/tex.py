# the wood's own pictures, drawn needle by needle and leaf by leaf (nothing taken from anywhere)
import numpy as np,math,random
from PIL import Image,ImageDraw,ImageFilter
OUT='/home/claude/loudbox/rooms/'
def done(im,size,name,fill,q=86):
    im=im.resize(size,Image.LANCZOS) if im.size!=size else im;a=np.asarray(im).astype(float);al=a[...,3:]/255;bl=np.asarray(im.filter(ImageFilter.GaussianBlur(9))).astype(float);w=np.clip(al*3,0,1);base=np.where(bl[...,3:]>6,bl[...,:3]/np.maximum(bl[...,3:]/255,.02),fill);base=np.clip(base,0,255)
    rgb=a[...,:3]*w+base*(1-w);Image.fromarray(np.concatenate([rgb,a[...,3:]],2).astype(np.uint8),'RGBA').save(OUT+name,quality=q,method=5,exact=True)
random.seed(4);R=random.random
# a spruce's bough, from the trunk (left) to its tip; three of them under each other
S=3;W,H=1024,768;im=Image.new('RGBA',(W*S,H*S),(0,0,0,0));d=ImageDraw.Draw(im)
def needles(x0,y0,x1,y1,ln,den,sh):
    L=math.hypot(x1-x0,y1-y0);an=math.atan2(y1-y0,x1-x0)
    for i in range(int(L*den)):
        t=i/(L*den);x=x0+(x1-x0)*t;y=y0+(y1-y0)*t;s=1 if i%2 else -1;a=an+s*(.95-.5*t+.35*(R()-.5));l=ln*(.7+.5*R())*(1-.45*t*t);g=sh*(.72+.6*R());c=(int(46*g),int(66*g),int(34*g),255) if R()<.86 else (int(84*g),int(86*g),int(40*g),255)
        d.line([(x*S,y*S),((x+math.cos(a)*l)*S,(y+math.sin(a)*l)*S)],fill=c,width=max(2,int(S*(1.1+.5*R()))))
for b in range(3):
    cy=b*256+118;pts=[(6+i*10,cy+math.sin(i*.09+b)*6+ (i/100)**2*26) for i in range(100)]
    twigs=[]
    for i in range(6,99,3):
        for s in(1,-1):
            if R()<.12:continue
            t=i/99;l=(105*(1-t)**.75*(.55+.45*min(1,t*5))+14)*(.7+.5*R());a=s*(.72+.3*R());x,y=pts[i];twigs.append((x,y,x+math.cos(a)*l,y+math.sin(a)*l*.92+l*.10))
    random.shuffle(twigs)
    for k,(x,y,X,Y) in enumerate(twigs):
        sh=.55+.75*k/len(twigs);d.line([(x*S,y*S),(X*S,Y*S)],fill=(58,42,28,255),width=S*2);needles(x,y,X,Y,17,.55,sh)
        for q in(.35,.6,.8):
            s=1 if R()<.5 else -1;a=math.atan2(Y-y,X-x)+s*.8;l=math.hypot(X-x,Y-y)*.35;px,py=x+(X-x)*q,y+(Y-y)*q;needles(px,py,px+math.cos(a)*l,py+math.sin(a)*l,13,.6,sh*1.06)
    d.line([(x*S,y*S) for x,y in pts],fill=(64,46,32,255),width=S*4)
    needles(pts[60][0],pts[60][1],pts[99][0],pts[99][1],17,.7,1.1)
done(im,(W,H),'hunt-bough.webp',np.array([40.,56,30]))
# birch leaves in autumn, four clumps
S=3;im=Image.new('RGBA',(768*S,768*S),(0,0,0,0));d=ImageDraw.Draw(im)
for q in range(4):
    cx,cy=192+384*(q%2),192+384*(q//2)
    for k in range(9):
        a=R()*6.28;l=150*R()**.5;d.line([(cx*S,cy*S),((cx+math.cos(a)*l)*S,(cy+math.sin(a)*l)*S)],fill=(70,48,34,255),width=S*2)
    for k in range(430):
        a=R()*6.28;r=172*R()**.62*(.8+.2*math.sin(a*3+q));x,y=cx+math.cos(a)*r,cy+math.sin(a)*r;s=9+8*R();t=R()*6.28;g=(.5+.6*k/430)*(.8+.4*R());h=R();col=(214,150,36) if h<.55 else (186,160,46) if h<.8 else (196,98,28) if h<.93 else (120,128,44)
        p=[(x+math.cos(t)*s*u-math.sin(t)*s*v,y+math.sin(t)*s*u+math.cos(t)*s*v) for u,v in((-1,0),(-.5,.5),(.1,.48),(1,0),(.1,-.48),(-.5,-.5))];d.polygon([(X*S,Y*S) for X,Y in p],fill=tuple(int(min(255,c*g)) for c in col)+(255,));d.line([(p[0][0]*S,p[0][1]*S),(p[3][0]*S,p[3][1]*S)],fill=tuple(int(min(255,c*g*1.2)) for c in col)+(255,),width=S)
done(im,(768,768),'hunt-leaves.webp',np.array([150.,110,34]))
