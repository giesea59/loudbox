# the carvings: heights (white high, black deep) and paint for the walls and the columns. Hieroglyphs that spell ordinary words of ours: sing, music, drum, night, moon, gold
import numpy as np, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter
r=random.Random(5); A={'a':'𓄿','i':'𓇋','y':'𓏭','w':'𓅱','b':'𓃀','p':'𓊪','f':'𓆑','m':'𓅓','n':'𓈖','r':'𓂋','h':'𓎛','s':'𓋴','k':'𓎡','g':'𓎼','t':'𓏏','d':'𓂧','u':'𓅱','o':'𓅱','l':'𓃭','e':'𓇋','c':'𓎡','x':'𓐍','v':'𓆑'}
WORDS=['music','sing','drum','night','moon','gold','star','song','river','dance','harp','sun']
F=lambda z: ImageFont.truetype('font/hiero.ttf',z)
COL=[(150,52,28),(28,74,96),(176,122,40),(40,92,70)]
def fill_(d,p,x,y,s,f,c):   # a sign: its body sunk and painted, its lines cut deeper
    from scipy.ndimage import binary_fill_holes
    b=f.getbbox(s); w,h=b[2]-b[0]+8,b[3]-b[1]+8; m=Image.new('L',(w,h)); ImageDraw.Draw(m).text((4-b[0],4-b[1]),s,font=f,fill=255); q=Image.fromarray((binary_fill_holes(np.asarray(m)>90)*255).astype(np.uint8)); at=(int(x+b[0]-4),int(y+b[1]-4)); d.bitmap(at,q,fill=104); d.bitmap(at,m,fill=40); p.bitmap(at,q,fill=c); p.bitmap(at,m,fill=(22,16,12,235))
def column(d,p,x,y,w,h,z):   # signs under each other in a column with lines at its sides
    d.rectangle([x,y,x+3,y+h],fill=70); d.rectangle([x+w-3,y,x+w,y+h],fill=70); yy=y+z*.3
    while yy<y+h-z*1.1:
        for ch in r.choice(WORDS):
            if yy>y+h-z*1.1: break
            s=A[ch]; f=F(z); b=f.getbbox(s); bw,bh=b[2]-b[0],b[3]-b[1]; k=min(1,(w*.80)/max(1,bw)); f=F(int(z*k)); b=f.getbbox(s); bw,bh=b[2]-b[0],b[3]-b[1]; px,py=x+(w-bw)/2-b[0],yy-b[1]; fill_(d,p,px,py,s,f,(*r.choice(COL),235)); yy+=bh+z*.26
        yy+=z*.25
def panel(W,H,f,name,blur=1.6):
    h=Image.new('L',(W,H),160); c=Image.new('RGBA',(W,H),(0,0,0,0)); f(ImageDraw.Draw(h),ImageDraw.Draw(c),W,H); h.filter(ImageFilter.GaussianBlur(blur)).save(f'r/{name}-h.png'); c.save(f'r/{name}-c.png')
def wall(d,p,W,H):
    n=round(W/150); w=W/n
    for i in range(n): column(d,p,i*w+8,60,w-16,H-120,int(w*.72))
    for y in(14,H-44): d.rectangle([0,y,W,y+30],fill=100); [p.rectangle([x,y+4,x+22,y+26],fill=(*COL[(x//30)%4],230)) for x in range(4,W,30)]
panel(2400,2400,wall,'wall')
def shaft(d,p,W,H):   # round a column: bands of colour, lotus leaves at the foot, signs between
    n=6; w=W/n
    for i in range(n): column(d,p,i*w+10,H*.22,w-20,H*.44,int(w*.62))
    for y,k in((.02,0),(.05,2),(.08,1),(.70,1),(.73,2),(.76,0),(.19,2),(.67,2)): d.rectangle([0,H*y,W,H*(y+.018)],fill=205); p.rectangle([0,H*y,W,H*(y+.018)],fill=(*COL[k],235))
    for i in range(12):
        x=(i+.5)*W/12
        for s,cl in((1,1),(.62,0)): q=[(x+W/24*s*np.sin(t)*(.75+.35*np.cos(t)),H*(1-.21*s*(1-np.cos(t))/2)) for t in np.linspace(0,2*np.pi,40)]; d.polygon(q,fill=205 if s==1 else 120); p.polygon(q,fill=(*COL[cl],220))
panel(2048,2048,shaft,'shaft')
def lintel(d,p,W,H):   # a winged sun
    cx,cy=W/2,H*.46; R=H*.30
    for s in(-1,1):
        for row,(n,l0,l1,yo,cl) in enumerate(((22,.50,.30,.00,1),(18,.34,.22,-.03,0),(13,.20,.14,-.06,2))):
            for i in range(n): t=i/(n-1); x=cx+s*(R*.9+t*(W*.44-R)*(1-.24*row)); y=cy-H*.16+H*yo+t*H*.02; L=H*(l0*(1-t*.55)); a=np.radians(8+t*52)*s; dx,dy=np.sin(a)*L,np.cos(a)*L; wd=(W*.44)/n*.52; q=[(x-wd,y),(x+wd,y),(x+dx+wd*.7,y+dy*.92),(x+dx,y+dy),(x+dx-wd*.7,y+dy*.92)]; d.polygon(q,fill=190+(i%2)*26); p.polygon(q,fill=(*COL[(cl+(i%2)*(1 if row<2 else 0))%4],225)); d.line(q+[q[0]],fill=80,width=3)
        q=[(cx+s*R*.9,cy-H*.24),(cx+s*W*.455,cy-H*.20),(cx+s*W*.47,cy-H*.13),(cx+s*R*.9,cy-H*.12)]; d.polygon(q,fill=235); p.polygon(q,fill=(*COL[2],235))
    d.ellipse([cx-R,cy-R,cx+R,cy+R],fill=250); p.ellipse([cx-R,cy-R,cx+R,cy+R],fill=(196,120,30,255)); d.ellipse([cx-R*.84,cy-R*.84,cx+R*.84,cy+R*.84],outline=170,width=6)
panel(2800,640,lintel,'lintel')
def tile(k):
    def f(d,p,W,H):
        m=H*.075; R=H*.30; d.rounded_rectangle([m,m,W-m,H-m],R,fill=235); d.rounded_rectangle([m*1.75,m*1.75,W-m*1.75,H-m*1.75],R*.86,fill=[70,96,84][k]); 
        n=64
        for i in range(n*2):   # the frame is a rope
            t=i/(n*2); per=2*(W-2*m)+2*(H-2*m); s=t*per; a,b=W-2*m,H-2*m
            if s<a: x,y=m+s,m*1.35
            elif s<a+b: x,y=W-m*1.35,m+s-a
            elif s<2*a+b: x,y=W-m-(s-a-b),H-m*1.35
            else: x,y=m*1.35,H-m-(s-2*a-b)
            if (x<m+R*.8 or x>W-m-R*.8) and (y<m+R*.8 or y>H-m-R*.8): continue
            d.line([(x-H*.018,y-H*.028),(x+H*.018,y+H*.028)],fill=150,width=5)
        p.rounded_rectangle([m*1.75,m*1.75,W-m*1.75,H-m*1.75],R*.86,fill=[(20,46,84,250),(112,34,22,245),(18,74,70,248)][k]); p.rounded_rectangle([m,m,W-m,H-m],R,outline=(190,128,40,255),width=int(m*.75))
    return f
for k in range(3): panel(1200,610,tile(k),f'tile{k}',2.2)
print('ok')
