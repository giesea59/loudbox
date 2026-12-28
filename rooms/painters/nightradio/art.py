# Night Radio: the small painted things (labels typed on an old machine, the meters' faces, the deck's plate, the lamp over the door)
from PIL import Image,ImageDraw,ImageFont,ImageFilter
import random,math,numpy as np
F=lambda n,s:ImageFont.truetype('/usr/share/fonts/truetype/'+n,s); random.seed(8); rs=np.random.RandomState(2)
TW='liberation/LiberationMono-Bold.ttf'
def paper(w,h,c,k=7):
    a=np.ones((h,w,3))*c; n=np.asarray(Image.fromarray((rs.rand(h//9+1,w//9+1)*255).astype('uint8')).resize((w,h),3)).astype(float)/255-.5; a+=n[...,None]*k*2.2+rs.randn(h,w,1)*k*.55; e=np.minimum(np.minimum(np.arange(w)[None,:],np.arange(w)[None,::-1]),np.minimum(np.arange(h)[:,None],np.arange(h)[::-1,None])); a*=(1-.13*np.exp(-e/14.))[...,None]; return Image.fromarray(a.clip(0,255).astype('uint8'))
A=['Slow','Red','Silver','Wild','Quiet','Paper','Broken','Last','Neon','Cold']; B=['Lantern','River','Station','Promise','Harbor','Letter','Thunder','Kites','Saloon','Horses','Wall']; C=['Static Orchard','The Tin Harbor','Marrow & Pine','Velvet Antenna','DJ Copperfield Lane','Halfway Kids','Osk','Junie Vale','Moth Parade','Ida Fenwick']
def typed(d,xy,t,f,ink,im):   # every letter hit a little differently
    x,y=xy
    for ch in t:
        k=random.uniform(.62,1.); c=tuple(int(i*k+(235-i*0)*(1-k)*.55) for i in ink); d.text((x+random.uniform(-.8,.8),y+random.uniform(-1.6,1.6)),ch,c,f,anchor='ls'); x+=d.textlength(ch,f)*.97
N=36; at=Image.new('RGB',(4*1000,9*190))
cols=[(236,226,202)]*5+[(226,208,150),(196,214,206),(230,190,170),(214,218,228)]
for i in range(N):
    im=paper(1000,190,random.choice(cols)); d=ImageDraw.Draw(im); band=random.choice([(176,58,40),(34,92,104),(196,142,40),(70,78,60),(92,52,84)]); d.rectangle([0,0,46,190],fill=band); t=f'{random.choice(A)} {random.choice(B)}'+(f' {random.randint(2,97)}' if random.random()<.35 else ''); typed(d,(74,96),t.upper() if random.random()<.3 else t,F(TW,74),(36,30,30),im); typed(d,(76,160),random.choice(C),F(TW,54),(64,50,46),im); d.line([74,172,960,172],fill=(170,140,120),width=2)
    d.text((966,40),str(100+i),(150,60,44),F(TW,34),anchor='rs'); 
    if random.random()<.45:   # hands and years: a stain, a rubbed corner
        q=Image.new('L',(1000,190),0); e=ImageDraw.Draw(q); cx,cy,rr=random.randrange(1000),random.randrange(190),random.randrange(60,170); e.ellipse([cx-rr,cy-rr,cx+rr,cy+rr],fill=random.randrange(18,46)); im.paste(Image.new('RGB',(1000,190),(118,78,40)),(0,0),q.filter(ImageFilter.GaussianBlur(18)))
    im=im.rotate(random.uniform(-.35,.35),3,fillcolor=(200,190,170)); at.paste(im,(i%4*1000,i//4*190))
at.save('nr/labels.png')
# a meter's face
for n in range(2):
    W,H=1200,800; im=paper(W,H,(246,222,168),5); d=ImageDraw.Draw(im); cx,cy,R=W/2,H*1.02,H*.74; pt=lambda a,r:(cx+math.cos(a)*r,cy-math.sin(a)*r); a0,a1=math.radians(137),math.radians(43); red=a0+(a1-a0)*.70
    d.arc([cx-R,cy-R,cx+R,cy+R],180+43,180+137,fill=(30,22,18),width=7); d.arc([cx-R-9,cy-R-9,cx+R+9,cy+R+9],360-math.degrees(red),360-43,fill=(190,40,26),width=26)
    for q,l in [(0,'20'),(.16,'10'),(.28,'7'),(.38,'5'),(.50,'3'),(.60,'1'),(.70,'0'),(.82,'1'),(.91,'2'),(1,'3')]: a=a0+(a1-a0)*q; c=(190,40,26) if q>.69 else (30,22,18); d.line([*pt(a,R),*pt(a,R+44)],fill=c,width=9); d.text(pt(a,R+82),l,c,F('dejavu/DejaVuSans-Bold.ttf',46),anchor='mm')
    d.text((cx,H*.62),'VU',(30,22,18),F('dejavu/DejaVuSerif-Bold.ttf',92),anchor='mm'); d.text((W*.13,H*.90),'LEFT' if n==0 else 'RIGHT',(60,44,34),F('dejavu/DejaVuSans-Bold.ttf',34),anchor='lm'); im.save(f'nr/vu{n}.png')
# a hand that writes with a pen or a marker
import json; ABC=json.load(open('nr/abc.json'))
def pen(d,text,x,y,s,col,w,seed=1,slant=.12,tilt=0.):
    r=random.Random(seed); u=s/7; x0=x
    for ch in text:
        if ch==' ': x+=2.9*u; continue
        P=[[tuple(map(float,q.split(','))) for q in p.split()] for p in ABC.get(ch,ABC['-']).split('|')]; W_=max(q[0] for p in P for q in p); k=1+(r.random()-.5)*.16; dy=(r.random()-.5)*.6*u
        for p in P:
            p=[(a+(r.random()-.5)*.3,b+(r.random()-.5)*.3) for a,b in p]; n=len(p); o=[]
            for i in range(n-1):
                a,b=p[i],p[i+1]; z=p[i-1] if i else a; e=p[i+2] if i+2<n else b
                for j in range(8): t=j/8; o.append(tuple(.5*(2*a[c]+(b[c]-z[c])*t+(2*z[c]-5*a[c]+4*b[c]-e[c])*t*t+(3*a[c]-z[c]-3*b[c]+e[c])*t**3) for c in(0,1)))
            o.append(p[-1]); q=[(x+(a+b*slant)*u*k,y-b*u*k+dy-(x-x0)*tilt) for a,b in o]; d.line(q,fill=col,width=w,joint='curve'); [d.ellipse([a-w/2,b-w/2,a+w/2,b+w/2],fill=col) for a,b in q]
        x+=(W_+1.35)*u*k
    return x
def grime(im,n,k,seed=3):   # fingers, years, a cloth that went over it now and then
    r=random.Random(seed); W,H=im.size; m=Image.new('L',(W,H),0); d=ImageDraw.Draw(m)
    for _ in range(n): x,y=r.randrange(W),r.randrange(H); q=r.randrange(20,160); d.ellipse([x-q,y-q*.7,x+q,y+q*.7],fill=r.randrange(10,60))
    m=m.filter(ImageFilter.GaussianBlur(26)); a=np.asarray(m).astype(float)/255*k; b=np.asarray(im).astype(float); return Image.farray(b) if 0 else Image.fromarray((b*(1-a[...,None])+np.array((52,38,24))*a[...,None]).clip(0,255).astype('uint8'))
def scratches(im,n,col,seed=4):
    r=random.Random(seed); d=ImageDraw.Draw(im,'RGBA'); W,H=im.size
    for _ in range(n): x,y=r.randrange(W),r.randrange(H); a=r.uniform(-.5,.5) if r.random()<.7 else r.uniform(0,3); l=r.randrange(10,130); d.line([x,y,x+math.cos(a)*l,y+math.sin(a)*l],fill=(*col,r.randrange(20,95)),width=r.choice((1,1,2)))
    return im
# the deck's plate: brushed metal, engraved, used for thirty years
W,H=2400,1470; g=np.asarray(Image.fromarray((rs.rand(H,24)*255).astype('uint8')).resize((W,H),3)).astype(float)/255-.5; g2=np.asarray(Image.fromarray((rs.rand(H//2,60)*255).astype('uint8')).resize((W,H),3)).astype(float)/255-.5; a=np.ones((H,W,3))*(142,137,128)+(g*26+g2*16)[...,None]; im=Image.fromarray(a.clip(0,255).astype('uint8')); d=ImageDraw.Draw(im); I=(34,30,28)
x=110
for ch in 'NOCTURNE': d.text((x,112),ch,(196,190,178),F('dejavu/DejaVuSerif.ttf',76),anchor='lm'); d.text((x-2,109),ch,I,F('dejavu/DejaVuSerif.ttf',76),anchor='lm'); x+=d.textlength(ch,F('dejavu/DejaVuSerif.ttf',76))+22
d.text((112,182),'CARTRIDGE REPRODUCER   MODEL 3B   No. 0417',I,F('dejavu/DejaVuSerif.ttf',27),anchor='lm'); d.rectangle([110,216,2290,221],fill=(120,38,26))
for cx,cy in((44,44),(W-44,44),(44,H-44),(W-44,H-44)): d.ellipse([cx-24,cy-24,cx+24,cy+24],fill=(92,88,80)); d.ellipse([cx-20,cy-20,cx+20,cy+20],fill=(150,145,134)); q=random.uniform(0,3); d.line([cx-math.cos(q)*17,cy-math.sin(q)*17,cx+math.cos(q)*17,cy+math.sin(q)*17],fill=(40,36,32),width=6)
im=scratches(grime(im,34,.5),420,(214,208,196)); m=Image.new('L',(W,H),0); e=ImageDraw.Draw(m)
for cx in(500,1200,1900): e.ellipse([cx-250,1130,cx+250,1450],fill=70)   # where the fingers rest the metal is polished
im=Image.composite(Image.new('RGB',(W,H),(176,170,158)),im,m.filter(ImageFilter.GaussianBlur(60))); im.save('nr/plate.png')
# ON AIR: letters cut from a sheet, two bulbs behind it, one weaker
W,H=1500,500; lit=np.zeros((H,W)); yy,xx=np.mgrid[0:H,0:W]
for cx,k in((400,1.),(1130,.72)): lit+=k*np.exp(-(((xx-cx)/430.)**2+((yy-250)/230.)**2))
m=Image.new('L',(W,H),0); d=ImageDraw.Draw(m); T_=52
def seg(pts,w=T_): d.line(pts,fill=255,width=w,joint='curve'); [d.ellipse([x-w/2,y-w/2,x+w/2,y+w/2],fill=255) for x,y in (pts[0],pts[-1])] if 0 else None
def rr(x,y,w,h): d.rounded_rectangle([x,y,x+w,y+h],T_*1.6,outline=255,width=T_)
rr(170,120,210,262); seg([(470,382),(470,120)]); seg([(470,130),(640,372)]); seg([(640,382),(640,120)]); seg([(812,384),(912,118),(1012,384)]); seg([(850,300),(974,300)],40); seg([(1100,382),(1100,120)]); seg([(1200,382),(1200,120)]); d.rounded_rectangle([1176,120,1350,276],60,outline=255,width=T_); d.rectangle([1176,120,1226,382],fill=255); seg([(1268,262),(1346,382)])
for x in(275,912,1262): d.rectangle([x-7,90,x+7,410],fill=0)   # the bridges that hold the cut-out pieces
m=m.filter(ImageFilter.GaussianBlur(2.2)); q=np.asarray(m).astype(float)/255; base=np.stack([.30+.62*lit,.012+.05*lit**2,.010+.02*lit],2); let=np.stack([.62+.5*lit,.30+.55*lit,.18+.34*lit],2); a=base*(1-q[...,None])+let*q[...,None]; a*=(1-.18*(rs.rand(H,W)>.996))[...,None]; im=Image.fromarray((np.clip(a,0,1)**(1/2.2)*255).astype('uint8')); im=grime(im,26,.55,9); im.save('nr/onair.png')
# labels from a label gun: white letters pressed into plastic tape, never quite in line
D=['BACK','PLAY/PAUSE','NEXT','LIKE','SHUFFLE','REPEAT','MUTE','VOLUME','POSITION']; im=Image.new('RGB',(720,96*len(D)),(20,18,20)); d=ImageDraw.Draw(im)
for i,t in enumerate(D):
    c=[(112,18,14),(20,22,26),(16,40,70)][0 if i in(1,6) else 2 if i>6 else 1]; d.rectangle([0,i*96,720,i*96+95],fill=c); d.rectangle([0,i*96,720,i*96+5],fill=tuple(min(255,int(q*1.7+18)) for q in c)); f=F('liberation/LiberationSans-Bold.ttf',62 if len(t)<9 else 54); w=sum(d.textlength(ch,f)+13 for ch in t); x=360-w/2
    for ch in t: y=i*96+48+random.uniform(-3,3); d.text((x+2,y+3),ch,tuple(int(q*.4) for q in c),f,anchor='lm'); d.text((x,y),ch,(random.randint(206,236),)*2+(random.randint(196,222),),f,anchor='lm'); x+=d.textlength(ch,f)+13
im.filter(ImageFilter.GaussianBlur(.8)).save('nr/dymo.png')
# notes
im=paper(600,560,(232,206,92),6); d=ImageDraw.Draw(im); pen(d,'left meter',48,170,76,(34,38,92),9,3,.1,.03); pen(d,'reads hot',70,290,76,(34,38,92),9,4,.1,.03); pen(d,'its fine',150,430,70,(34,38,92),8,6,.1,.03); d.rectangle([0,0,600,16],fill=(206,180,74)); im.save('nr/note0.png')
im=paper(900,640,(226,218,198),7); d=ImageDraw.Draw(im); [d.line([40,150+i*66,860,150+i*66],fill=(150,170,190),width=2) for i in range(8)]; [pen(d,t,62,196+i*66,40,(28,28,40),5,10+i,.16) for i,t in enumerate(['2:10  phones off','2:40  weather, short','3:05  the long one','3:30  coffee','4:00  news from wire','5:15  open the blinds'])]; pen(d,'tonight',60,104,66,(150,40,30),8,30,.1)
q=Image.new('RGBA',im.size,(0,0,0,0)); e=ImageDraw.Draw(q)
for k in range(5): o=random.uniform(-4,4); e.ellipse([560+o,300+o,850+o,590+o],outline=(112,66,28,random.randint(50,120)),width=random.randint(3,9))
im.paste(q,(0,0),q.filter(ImageFilter.GaussianBlur(1.4))); im.save('nr/log.png')
im=Image.new('RGB',(700,300),(196,58,34)); d=ImageDraw.Draw(im); d.ellipse([22,22,278,278],fill=(236,222,190)); [d.arc([150-r,150-r,150+r,150+r],200,340,fill=(196,58,34),width=16) for r in(40,75,110)]; d.ellipse([136,150,164,178],fill=(196,58,34)); d.text((310,120),'NIGHT',(236,222,190),F('dejavu/DejaVuSerif-Bold.ttf',86),anchor='lm'); d.text((312,205),'SHIFT 11:40',(236,222,190),F('dejavu/DejaVuSansCondensed-Bold.ttf',50),anchor='lm'); im=scratches(grime(im,20,.7,5),160,(240,230,210),7); im.save('nr/sticker.png')

# a poster from the station's early years, pinned up long ago
W,H=760,1080; a=np.ones((H,W,3))*(226,208,168); yy,xx=np.mgrid[0:H,0:W]; t=yy/H; sky=np.stack([28+150*np.clip((t-.25)/.5,0,1)**1.4,42+62*np.clip((t-.25)/.5,0,1),66-18*np.clip((t-.25)/.5,0,1)],2); im=Image.fromarray(a.astype('uint8')); s=Image.fromarray(sky.clip(0,255).astype('uint8')); im.paste(s.crop((0,0,W-90,700)),(45,45)); d=ImageDraw.Draw(im)
for r in range(70,520,62): d.arc([380-r,300-r,380+r,300+r],205,335,fill=(226,176,96),width=9)
d.rectangle([30,745,W-30,H-20],fill=(226,208,168)); d.line([380,300,300,745],fill=(16,16,20),width=9); d.line([380,300,460,745],fill=(16,16,20),width=9)
for i in range(8): y0=330+i*52; y1=y0+52; f=lambda y:(y-300)/445*80; d.line([380-f(y0),y0,380+f(y1),y1],fill=(16,16,20),width=5); d.line([380+f(y0),y0,380-f(y1),y1],fill=(16,16,20),width=5)
d.polygon([(45,745),(45,660),(150,628),(260,672),(420,640),(560,690),(715,650),(715,745)],fill=(14,18,20)); [d.rectangle([x,y,x+7,y+9],fill=(236,190,96)) for x,y in ((90,690),(118,702),(210,700),(300,690),(505,700),(600,716),(655,700),(640,690))]; d.ellipse([366,284,394,312],fill=(214,52,30)); d.rectangle([22,22,W-23,H-23],outline=(226,208,168),width=24); d.rectangle([0,745,W,H],fill=(226,208,168))
d.text((W/2,838),'NIGHT RADIO',(150,40,24),F('dejavu/DejaVuSerif-Bold.ttf',84),anchor='mm'); d.text((W/2,928),'midnight till the birds',(40,34,32),F('dejavu/DejaVuSerif.ttf',44),anchor='mm'); d.text((W/2,1000),'94.7',(40,34,32),F('dejavu/DejaVuSerif-Bold.ttf',56),anchor='mm'); im=scratches(grime(im,34,.75,8),150,(236,220,190),12); im.save('nr/poster.png')
