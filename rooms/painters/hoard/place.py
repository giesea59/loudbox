import math
PH=math.radians(40); FO=.5/math.tan(math.radians(23)); CPH,SPH=math.cos(PH),math.sin(PH); SL=math.radians(22); TS=math.tan(SL); DEEP=.055; TH=.0056
# how high the heap lies at a place: a slope with soft bumps that rolls over at its crest
def Hz(x,y):
    c=1.47+.05*math.sin(x*1.9+.6)+.035*math.sin(x*4.3+2.); z=-.964+TS*(y-1.149)+.018*math.sin(x*3.1+y*2.+.4)+.012*math.sin(x*6.7-y*5.+1.3)+.020*math.cos(x*1.1)
    d=y-c
    if d>-.14: e=d+.14; z-=e*e*1.9 if e<.35 else 1.9*.1225+(e-.35)*1.33
    return z
def pic(x,y,z): d=y*CPH-z*SPH; return (x*FO/d,.5-(y*SPH+z*CPH)*FO/d,d)
def on(u,v,lift=0):   # where a look through the picture meets the heap
    g=(.5-v)/FO; dx,dy,dz=u/FO,CPH+g*SPH,-SPH+g*CPH; a,b=.3,3.
    for _ in range(50):
        m=(a+b)/2
        if m*dz>Hz(m*dx,m*dy)+lift: a=m
        else: b=m
    return (a*dx,a*dy,a*dz)
def quat(nx,ny,nz,turn=0):   # lies with its face along n, its writing level for the one who looks
    l=math.sqrt(nx*nx+ny*ny+nz*nz); nx,ny,nz=nx/l,ny/l,nz/l; ax=(1,0,0); d=nx; ax=(1-nx*d,-ny*d,-nz*d); l=math.sqrt(sum(a*a for a in ax)); X=[a/l for a in ax]; Y=[ny*X[2]-nz*X[1],nz*X[0]-nx*X[2],nx*X[1]-ny*X[0]]; c,s=math.cos(turn),math.sin(turn); X,Y=[a*c+b*s for a,b in zip(X,Y)],[b*c-a*s for a,b in zip(X,Y)]
    from mathutils import Matrix
    q=Matrix(((X[0],Y[0],nx),(X[1],Y[1],ny),(X[2],Y[2],nz))).to_quaternion(); return (q.w,q.x,q.y,q.z)
NR=.142
import random as _r
def names():   # the big coins: two rows, none in line with the next
    r=_r.Random(11); L=[]
    for row,(v,n,st,off) in enumerate([(.425,9,.305,0),(.655,8,.300,.5)]):
        for i in range(n):
            k=i-(n-1)/2; x0=k*(.262 if row==0 else .300); u=x0+r.uniform(-.008,.008); vv=v+(.020 if i%2 else -.016)+r.uniform(-.006,.006); p=on(u,vv,.018); L.append((p,quat(r.uniform(-.09,.09)-.05*u,-math.sin(SL)-.16+r.uniform(-.05,.05),math.cos(SL)),NR,.014,r.uniform(-.10,.10),row))
    return L
SWORD=(-.350,.895,.64,.092)   # its blade: u and v of its middle, how long, how broad
BTN=[('back',.035,.892,.050),('play',.150,.885,.066),('next',.265,.892,.050)]
SML=[('like',.365,.880,.033),('shuffle',.438,.890,.033),('repeat',.511,.880,.033)]
RUB=[(.055+i*.0475,.968-.012*math.sin(i/9*math.pi)) for i in range(10)]   # ten rubies on a chain: how loud it is
CREST=.290; LETS=[-.545+i*.0375 for i in range(27)]; ENDS=[('search',-.610,.034),('up',.492,.030),('down',.552,.030),('menu',.612,.034)]
def flat(u,v,lift,n=None): return on(u,v,lift)
NRM=(0,-math.sin(SL)-.10,math.cos(SL))
def crest(u,lift):   # just before the heap rolls over
    x=u*1.6/FO
    for _ in range(12): y=1.47+.05*math.sin(x*1.9+.6)+.035*math.sin(x*4.3+2.)-.024; z=Hz(x,y)+lift; x=u*(y*CPH-z*SPH)/FO
    return (x,y,z)
def fixed():
    F=[]
    for p,q,R,h,t,row in names(): F.append((p,quat_turn(q,t),R,h,.90))
    p=on(SWORD[0],SWORD[1],.024); F.append((p,quat(*NRM,-.035),(SWORD[2],SWORD[3]),.012,.99))
    for id,u,v,R in BTN+SML: F.append((on(u,v,.02),quat(*NRM),R,.014,.92))
    for u,v in RUB: F.append((on(u,v,.012),quat(*NRM),.017,.012,.9))
    for u in LETS: F.append((crest(u,.032),quat(0,-math.sin(SL)-.35,math.cos(SL)),.024,.006,.95))
    for id,u,R in ENDS: F.append((crest(u,.036),quat(0,-math.sin(SL)-.35,math.cos(SL)),R,.007,.95))
    return F
def quat_turn(q,t):
    from mathutils import Quaternion as Q; a=Q(q)@Q((math.cos(t/2),0,0,math.sin(t/2))); return (a.w,a.x,a.y,a.z)
