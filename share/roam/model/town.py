exec(open('base.py').read())
import sys
S=LAY['S'];OLD=LAY['old'];K=LAY['K']
G=2 # cells a metre
X0,Y0,X1,Y1=-480,-420,2320,2020;W=(X1-X0)*G;H=(Y1-Y0)*G
from PIL import Image,ImageDraw
def px(P):return [((x-X0)*G,(y-Y0)*G) for x,y in P]
def draw(f):
    im=Image.new('L',(W,H),0);f(ImageDraw.Draw(im));return np.array(im)>0
def thick(d,P,w):
    P=px(P);d.line(P,fill=1,width=int(w*G),joint='curve')
    for x,y in P:d.ellipse((x-w*G/2,y-w*G/2,x+w*G/2,y+w*G/2),fill=1)
def smooth(P,r=14):
    o_=[tuple(P[0])]
    for i in range(1,len(P)-1):
        a,b,c=map(np.array,(P[i-1],P[i],P[i+1]));l1=np.linalg.norm(a-b)+1e-6;l2=np.linalg.norm(c-b)+1e-6;q=min(r,l1*.45,l2*.45);A_=b+(a-b)/l1*q;B_=b+(c-b)/l2*q
        for k in range(6):t=k/5;o_.append(tuple((1-t)**2*A_+2*t*(1-t)*b+t*t*B_))
    return o_+[tuple(P[-1])]
WD={0:(8,4.6),1:(14,8),2:(20,12),3:(27,18)}
def isold(n):return n
river=smooth(LAY['river']+[LAY['river'][0]],30);land=smooth(LAY['land']+[LAY['land'][0]],40)
LANDM=draw(lambda d:d.polygon(px(land),fill=1));RIV=draw(lambda d:d.polygon(px(river),fill=1));PIER=[(600,-112),(692,-112),(702,-236),(812,-236),(812,-330),(650,-330),(640,-236),(600,-236)]
WATER=~LANDM|RIV
# --- the height of the ground
yy,xx=np.mgrid[Y0:Y1:4,X0:X1:4].astype('f4')
def smst(a,b,x):t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
rng=np.random.default_rng(3)
def noise(x,y,s,seed):
    r=np.random.default_rng(seed).random((64,64));u=x/s;v=y/s;i=np.floor(u).astype(int);j=np.floor(v).astype(int);f=u-i;g=v-j;f=f*f*(3-2*f);g=g*g*(3-2*g);a=lambda p,q:r[q%64,p%64];return (a(i,j)*(1-f)+a(i+1,j)*f)*(1-g)+(a(i,j+1)*(1-f)+a(i+1,j+1)*f)*g
def fbm(x,y,s,seed,n=5):return sum(noise(x,y,s/2**k,seed+k)/2**k for k in range(n))/(2-2**(1-n))
def ridge(x,y,s,seed,n=6):return sum((1-abs(2*noise(x,y,s/2**k,seed+k)-1))**2/2**k for k in range(n))/(2-2**(1-n))
def height(x,y):
    x=np.asarray(x,'f4');y=np.asarray(y,'f4')
    hill=46*np.exp(-(((x-1330)/210)**2+((y-880)/170)**2))+26*np.exp(-(((x-1130)/120)**2+((y-960)/90)**2))
    n_=smst(780,1250,y)*smst(-300,100,x)*(14+22*fbm(x,y,240,11))
    m=smst(1120,1560,y)*smst(150,700,x)*smst(2300,1650,x);d=np.exp(-(((x-1150)/330)**2+((y-1660)/250)**2))
    mt=m*(60+330*d*(.45+.75*ridge(x,y,420,21))+110*ridge(x,y,300,31))
    cape=26*np.exp(-(((x+330)/100)**2+((y-760)/130)**2))*smst(-190,-250,x)
    mesa=0
    for cx,cy,r,h in((1880,560,90,60),(2010,330,80,70),(2080,760,120,85),(1760,720,60,42),(1930,980,90,60),(1700,200,46,30),(2200,120,90,70)):
        q=np.hypot(x-cx,(y-cy)*1.1)+22*(fbm(x,y,46,41)-.5)*2;mesa=np.maximum(mesa,h*(.45*smst(r*1.35,r*.95,q)+.55*smst(r*.92,r*.8,q)))
    dry=smst(1520,1640,x)*(5*fbm(x,y,120,51))*smst(1300,1100,y)
    return hill+n_*.6+mt+cape+mesa+dry
HT=height(xx,yy)
def zat(x,y):
    i=(np.asarray(x)-X0)/4;j=(np.asarray(y)-Y0)/4;i=np.clip(i,0,HT.shape[1]-1.01);j=np.clip(j,0,HT.shape[0]-1.01);a=i.astype(int) if hasattr(i,'astype') else int(i);b=j.astype(int) if hasattr(j,'astype') else int(j);f=i-a;g=j-b
    return (HT[b,a]*(1-f)+HT[b,a+1]*f)*(1-g)+(HT[b+1,a]*(1-f)+HT[b+1,a+1]*f)*g
# --- what is taken
ALL=[(s['n'],WD[s['w']][0],WD[s['w']][1],smooth(s['p']),s['own'],s['w']) for s in S]
OL=[(s['n'],s['out']*2,s['half']*2,[tuple(p) for p in s['p']],'',9) for s in OLD]
ROADM=draw(lambda d:[thick(d,p,w-1.2) for _,w,_,p,_,_ in ALL+OL])
def keep(d):
    for n,x,y,a,b,t in K:
        t=math.radians(t);d.polygon(px([(x+u*a*math.cos(t)-v*b*math.sin(t),y+u*a*math.sin(t)+v*b*math.cos(t)) for u,v in((-1,-1),(1,-1),(1,1),(-1,1))]),fill=1)
OCC=ROADM|draw(keep)|WATER
def rect(x,y,t,n,u0,u1,v0,v1,m=0):return [(x+t[0]*u+n[0]*v,y+t[1]*u+n[1]*v) for u,v in((u0+m,v0+m),(u1-m,v0+m),(u1-m,v1-m),(u0+m,v1-m))]
def free(P):
    im=px(P);xs=[p[0] for p in im];ys=[p[1] for p in im];a,b,c,d=int(min(xs))-1,int(min(ys))-1,int(max(xs))+2,int(max(ys))+2
    if a<0 or b<0 or c>=W or d>=H:return False
    i=Image.new('L',(c-a,d-b),0);ImageDraw.Draw(i).polygon([(x-a,y-b) for x,y in im],fill=1);return not (OCC[b:d,a:c]&(np.array(i)>0)).any()
def take(P):
    im=px(P);xs=[p[0] for p in im];ys=[p[1] for p in im];a,b,c,d=int(min(xs))-1,int(min(ys))-1,int(max(xs))+2,int(max(ys))+2;i=Image.new('L',(c-a,d-b),0);ImageDraw.Draw(i).polygon([(x-a,y-b) for x,y in im],fill=1);OCC[b:d,a:c]|=np.array(i)>0
# --- the houses that stand, and copies of them
house=re.compile(r'^[0-9a-z]\.[a-zA-Z]+\d+n?s?$');PRO=[];keepix=[];OWN=[]
SEG=[(np.array(p[i]),np.array(p[i+1])) for _,_,_,p,_,_ in OL for i in range(len(p)-1)]
NEWR=draw(lambda d:[thick(d,p,w-3) for _,w,_,p,_,_ in ALL])
RUIN=set()
for z,a,n in IDX:
    P=A[a:a+n];hi=P[:,:,2]>3
    if z.startswith('i.') and z not in('i.b',) or z=='h.l':continue
    if z in('l.sky',):continue
    Q=P[hi.any(1)].reshape(-1,3) if hi.any() else None
    if not house.match(z) or Q is None or len(Q)<200 or z.startswith(('c.','a.v','i.','h.q','v.t','o.y1x')):
        if z.startswith('v.cR9'):continue
        keepix+=list(range(a,a+n));continue
    c=Q[:,:2].mean(0);best=None
    for p,q in SEG:
        d=q-p;L=np.linalg.norm(d);t=d/L;k=np.clip(((c-p)@t),0,L);f=p+t*k;e=np.linalg.norm(c-f)
        if best is None or e<best[0]:best=(e,t,f)
    e,t,f=best;nn=c-f;s_=np.sign(t[0]*nn[1]-t[1]*nn[0]);n_=np.array([-t[1],t[0]])*-s_ # looks at the street
    t_=np.array([n_[1],-n_[0]])*1.0 # along, so that (t,n,z) is right handed: t x n = z
    if t_[0]*n_[1]-t_[1]*n_[0]<0:t_=-t_
    u=(P[:,:,:2]-c)@t_;v=(P[:,:,:2]-c)@n_;Uq=(Q[:,:2]-c)@t_;Vq=(Q[:,:2]-c)@n_;u0,u1=np.percentile(Uq,.6),np.percentile(Uq,99.4);v0,v1=np.percentile(Vq,.5),np.percentile(Vq,97)
    ci=((c[0]-X0)*G,(c[1]-Y0)*G);cut=NEWR[int(ci[1]),int(ci[0])]
    hgt=float(np.percentile(Q[:,2],99.5));w=u1-u0;okp=6<w<32 and 9<v1-v0<24 and hgt>7
    if not cut:
        take(rect(c[0],c[1],t_,n_,u0,u1,v0,v1,.4))
        if okp:q=c+t_*(u0+u1)/2+n_*v1;OWN.append((len(PRO),float(q[0]),float(q[1]),math.atan2(t_[1],t_[0])))
        else:keepix+=list(range(a,a+n))
    if okp:PRO.append(dict(z=z,a=a,n=n,u=u-(u0+u1)/2,v=v-v1,w=w,d=v1-v0,h=hgt,m=None))
print('protos',len(PRO))
def proto(p):
    if p['m'] is None:
        ix=np.arange(p['a'],p['a']+p['n']);P,c,g,uv,mi=sel(ix);Q=np.stack([p['u'],p['v'],P[:,:,2]],2);w,d,h=p['w'],p['d'],p['h'];ex=[];ec=[];eg=[];eu=[];em=[]
        r=random.Random(p['z']);k=int(w/3.1);fl=int((h-4)/3.4);pics=np.nonzero((mi==1)&(P[:,:,2].max(1)>4))[0]
        for i in range(k):
            for j in range(fl):
                if r.random()<.45:continue
                x=-w/2+(i+.5)*w/k;z_=3+j*3.4;q=[[x+.55,-d-.06,z_],[x-.55,-d-.06,z_],[x-.55,-d-.06,z_+1.6],[x+.55,-d-.06,z_+1.6]]
                ex.append(q);lit=r.random()<.55;ec.append((.03,.03,.04) if not lit else r.choice([(1,.62,.28),(1,.72,.4),(1,.5,.2),(.75,.85,1)]));eg.append(0);eu.append([[0,0]]*4);em.append(0 if not lit else 2)
        if ex:Q=np.concatenate([Q,np.array(ex)]);c=np.concatenate([c,np.array(ec)*np.where(np.array(em)[:,None]==2,.16,1)]);g=np.concatenate([g,np.array(eg)]);uv=np.concatenate([uv,np.array(eu)]);mi=np.concatenate([mi,np.array(em)])
        p['m']=quads('H'+p['z'],Q,c,g,uv,mi)
    return p['m']
HC=bpy.data.collections.new('houses');COL.children.link(HC);count=0
TILE=[mat(c,.75) for c in((.25,.085,.05),(.20,.07,.045),(.30,.12,.07),(.075,.085,.11),(.16,.075,.055))]
def roofed(p,x,y,z,a):
    if not(x<330 or y>690 or x>1290) or p['h']>20 or R.random()<.12:return
    w,d=p['w']/2+.15,p['d'];rh=R.uniform(4,6.5);h=p['h']-1.3;V=[(-w,.45,h),(w,.45,h),(w,-d-.3,h),(-w,-d-.3,h),(-w,-d/2,h+rh),(w,-d/2,h+rh)];me=bpy.data.meshes.new('roof');me.from_pydata(V,[],[(0,1,5,4),(2,3,4,5),(1,2,5),(3,0,4)]);me.materials.append(R.choice(TILE));obj(me,'r',(x,y,z),a,col=HC);u=R.uniform(-w*.6,w*.6);c_=Vector((u,-d*.35,h+rh*.35));q=Matrix.Rotation(a,4,'Z')@c_;b=bpy.data.meshes.new('ch');s_=.55;b.from_pydata([(i*s_,j*s_,k*(rh*.65+1.6)) for k in(0,1) for i,j in((-1,-1),(1,-1),(1,1),(-1,1))],[],[(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]);b.materials.append(TILE[1]);obj(b,'c',(x+q.x,y+q.y,z+q.z),a,col=HC)
def line_at(P,s):
    for a,b in zip(P,P[1:]):
        a=np.array(a);b=np.array(b);l=np.linalg.norm(b-a)
        if s<=l:return a+(b-a)*s/max(l,1e-6),(b-a)/max(l,1e-6)
        s-=l
    return b,(b-a)/max(l,1e-6)
length=lambda P:sum(math.dist(a,b) for a,b in zip(P,P[1:]))
low=[p for p in PRO if p['h']<19];midd=[p for p in PRO if 13<p['h']<27];high=[p for p in PRO if p['h']>21];terr=[p for p in PRO if p['z'][0] in 'rsuvwm' and p['h']<22]
def kind(x,y):
    if 330<x<820 and -40<y<700:return high if R.random()<.55 else midd
    if x<330 and y<700:return low if R.random()<.6 else terr
    if y>=700:return low if R.random()<.5 else terr
    if x>1420:return low
    return midd if R.random()<.6 else low
def fill(P,w,own,back=0):
    global count;L=length(P)
    for side in(1,-1):
        if own=='b' or own==('l' if side>0 else 'r'):continue
        s=2.0;miss=0
        while s<L-3:
            c,t=line_at(P,s);pool=kind(*c);ok=False
            for _ in range(5):
                p=R.choice(pool);c1,t1=line_at(P,min(L,s+p['w']/2));n=np.array([-t1[1],t1[0]])*side;nn=-n;tt=np.array([nn[1],-nn[0]])
                if tt[0]*nn[1]-tt[1]*nn[0]<0:tt=-tt
                o_=c1+n*(w/2+back);q=rect(o_[0],o_[1],tt,nn,-p['w']/2,p['w']/2,-p['d'],0,.3)
                if free(q):
                    take(q);z=float(min(zat(a,b) for a,b in q));obj(proto(p),'h',(o_[0],o_[1],z),math.atan2(tt[1],tt[0]),col=HC);roofed(p,o_[0],o_[1],z,math.atan2(tt[1],tt[0]));count+=1;s+=p['w']+(0 if R.random()<.8 else R.uniform(1,5));ok=True;break
            if not ok:s+=2.5
for i,x,y,a in OWN:obj(proto(PRO[i]),'own',(x,y,0),a,col=HC)
order=sorted(ALL,key=lambda a:-a[1])
for n,w,_,p,own,k in order:fill(p,w,own)
for n,w,_,p,own,k in OL:fill(p,w+1,own)
print('houses along streets',count)
# courts: houses behind the houses
from itertools import product
def dist_street(x,y):
    b=(1e9,None)
    for a,c in SEGA:
        d=c-a;L=np.linalg.norm(d);t=d/L;k=np.clip((np.array([x,y])-a)@t,0,L);e=np.linalg.norm(a+t*k-(x,y))
        if e<b[0]:b=(e,t)
    return b
SEGA=[(np.array(p[i]),np.array(p[i+1])) for _,_,_,p,_,_ in ALL+OL for i in range(len(p)-1) if math.dist(p[i],p[i+1])>4]
pts=[(x,y) for x in range(-70,1500,15) for y in range(-20,1020,15)];R.shuffle(pts);c0=count;small=[p for p in PRO if p['w']<17 and p['h']<17]
for x,y in pts:
    if OCC[int((y-Y0)*G),int((x-X0)*G)]:continue
    if x>1180 and y>690 or x>1420 and y<420 or 975<x<1180 and y>700:continue
    e,t=dist_street(x,y)
    if e>95:continue
    p=R.choice(small if y>700 or x<330 else midd);n=np.array([-t[1],t[0]])*R.choice((1,-1))
    tt=np.array([n[1],-n[0]]);q=rect(x,y,tt,n,-p['w']/2-1,p['w']/2+1,-p['d']-1.5,1.5)
    if R.random()<.72 and free(q):take(q);obj(proto(p),'h',(x,y,float(min(zat(a,b) for a,b in q))),math.atan2(tt[1],tt[0]),col=HC);roofed(p,x,y,float(min(zat(a,b) for a,b in q)),math.atan2(tt[1],tt[0]));count+=1
print('in courts',count-c0,'all',count)
P,c,g,u,mi=sel(np.array(keepix));obj(quads('core',P,c,g,u,mi))
