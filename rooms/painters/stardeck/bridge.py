# Star Deck: the bridge of an old ship at night, seen over its chart table. x right, y away, z up, metres, the eye at 0, the floor 1.72 under it.
# bridge.py look|lit|col|win|data [spp] [width]   lit: red = the chart's own light, green = what falls in through the window, blue = lamps, screens, small lights; win: where the window is open
import bpy,sys,os,math,random,json,time
import numpy as np
from mathutils import Vector as V,Matrix,noise as N
MODE=sys.argv[1]; SPP=int(sys.argv[2]) if len(sys.argv)>2 else 16; WID=int(sys.argv[3]) if len(sys.argv)>3 else 1200; OUT=os.environ.get('OUTD','/home/user/lab/sd/out/'); t0=time.time()
F=.5/math.tan(math.radians(23)); AS=2.4; HV=.26; FL=-1.72; TZ=-.72; CY=2.45; TA,TB=1.72,1.20
A=open('/home/user/lab/ds2/bell.py').read(); exec(A[A.index("bpy.ops.wm.read"):A.index("S.render.resolution_x")].replace("MODE!='col'","MODE not in('col','win')")); S.render.resolution_x=WID; S.render.resolution_y=round(WID/AS/2)*2
exec(open('/home/user/lab/common/bl.py').read()); exec(A[A.index("def sock("):A.index("BRS=metal(")]); GREY=MODE!='look' and MODE!='col'
HUL=metal('hul',(.30,.31,.32),(.10,.09,.08),None,.42,1.2,1.,None,(.115,.125,.130)); HUL2=metal('hul2',(.30,.31,.32),(.10,.09,.08),None,.42,1.,1.,None,(.23,.235,.225)); DRK=metal('drk',(.26,.27,.29),(.06,.055,.05),None,.36,1.2,1.,None,(.028,.030,.033)); STE=metal('ste',(.42,.43,.44),(.14,.12,.10),None,.30); ORG=metal('org',(.35,.33,.30),(.12,.09,.06),None,.4,1.6,1.,None,(.62,.20,.03)); BLK=mat('blk',(.010,.010,.011),.5); GLA=mat('gla',(.004,.005,.006),.045,spec=.6); RUB=mat('rub',(.018,.018,.018),.7); CLO=mat('clo',(.050,.045,.042),.85,bump=.001,scale=90); CAB=[mat('cab%d'%i,c,.5) for i,c in enumerate(((.02,.02,.022),(.10,.02,.015),(.06,.06,.055)))]; GRA=metal('gra',(.20,.20,.20),(.06,.05,.045),None,.5)
LK=MODE=='look'
def lamp(name,col,e):   # something that shines by itself: small lights, screens, strips
    if MODE=='col': return mat(name,col,.5)
    if MODE=='win': return BLK
    m=bpy.data.materials.new(name); m.use_nodes=True; return glow_(m,col if LK else (0,0,1),e)
def glow_(m,c,e): n=m.node_tree.nodes; l=m.node_tree.links; n.clear(); q=n.new('ShaderNodeEmission'); q.inputs[0].default_value=(*c,1); q.inputs[1].default_value=e; o=n.new('ShaderNodeOutputMaterial'); l.new(q.outputs[0],o.inputs[0]); return m
AMB=lamp('amb',(1.,.50,.12),2.2); RED=lamp('redl',(1.,.10,.05),1.6); GRN=lamp('grnl',(.25,1.,.40),1.3); WHI=lamp('whi',(1.,.86,.66),5.); BLU=lamp('blul',(.30,.65,1.),1.5); DIM=lamp('dim',(1.,.60,.25),.35); SCD=lamp('scd',(.30,.55,.60),.05); SCR=[lamp('scr%d'%i,c,e*.30) for i,(c,e) in enumerate((((.25,.85,.60),.35),((1.,.60,.20),.40),((.35,.65,1.),.35)))]
r=random.Random(4); BX=lambda b,m,bev=0,M=Matrix(): box(b,m,'bg',bev,M)
def quad3(p,m): return put(mesh(p,[(0,1,2,3)],m))
# ---------- the table ----------
def ell(a,b,z,n=200,sq=2.35): out=[]; [out.append((math.copysign(abs(math.cos(q))**(2/sq),math.cos(q))*a,CY+math.copysign(abs(math.sin(q))**(2/sq),math.sin(q))*b,z)) for q in [i*2*math.pi/n for i in range(n)]]; return out
def lathe(rs,m,n=200,smooth=True): vs=[]; [vs.extend(ell(a,b,z,n)) for a,b,z in rs]; k=len(rs); return put(mesh(vs,[(j*n+i,j*n+(i+1)%n,j*n+n+(i+1)%n,j*n+n+i) for j in range(k-1) for i in range(n)],m,smooth))
RW=.17; lathe([(TA-RW,TB-RW,TZ-.030),(TA-RW,TB-RW,TZ-.004),(TA-RW+.006,TB-RW+.006,TZ),(TA-.012,TB-.012,TZ-.006),(TA,TB,TZ-.018),(TA,TB,TZ-.060),(TA-.02,TB-.02,TZ-.066),(TA-.03,TB-.03,TZ-.066),(TA-.03,TB-.03,TZ-.085),(TA-.004,TB-.004,TZ-.09),(TA-.004,TB-.004,TZ-.20),(TA-.10,TB-.10,TZ-.27),(TA-.55,TB-.45,TZ-.40),(TA-.75,TB-.60,FL)],HUL)
n=200; g=ell(TA-RW-.001,TB-RW-.001,TZ-.022,n); put(mesh(g,[tuple(range(n))],GLA)); lathe([(TA-.027,TB-.027,TZ-.067),(TA-.027,TB-.027,TZ-.084)],DIM)
lathe([(TA-RW-.034,TB-RW-.034,TZ-.0215),(TA-RW-.034,TB-RW-.034,TZ-.014),(TA-RW-.004,TB-RW-.004,TZ-.010),(TA-RW,TB-RW,TZ-.012)],DRK)
for i in range(44):   # the eyes the chart comes out of
    q=(i+.5)*2*math.pi/44; e=ell(TA-RW-.018,TB-RW-.018,TZ-.013,200)[int((i+.5)*200/44)]; tube(e,(e[0],e[1],e[2]+.005),.0095,STE,n=16); put(mesh([(e[0]+math.cos(a*math.pi/6)*.006,e[1]+math.sin(a*math.pi/6)*.006,e[2]+.0055) for a in range(12)],[tuple(range(12))],lamp('eye',(.4,.95,1.),0) if 0 else BLU))
for i in range(28): p,p2=ell(TA-.030,TB-.030,TZ-.004,280)[i*10+5],0; tube((p[0],p[1],p[2]-.004),(p[0],p[1],p[2]+.0022),.0075,STE,n=6)
KEY=(0,CY-TB+RW*.5,TZ); tube((0,KEY[1],TZ-.01),(0,KEY[1],TZ+.012),.082,STE,n=72,r2=.079); tube((0,KEY[1],TZ+.010),(0,KEY[1],TZ+.0125),.070,DRK,n=72); tube((0,KEY[1],TZ+.010),(0,KEY[1],TZ+.018),.062,GLA,n=72,r2=.059)
# ---------- floor, a grating down the middle, cables ----------
BX((-7,7,-1,8.4,FL-.2,FL-.012),DRK); [BX((x+.01,x+1.19,y+.01,y+1.19,FL-.012,FL),HUL if (i+j)%3 else GRA,.006) for i,x in enumerate(np.arange(-6,6,1.2)) for j,y in enumerate(np.arange(0,8.2,1.2))]
[BX((-.75,.75,y,y+.028,FL,FL+.012),STE) for y in np.arange(3.9,7.6,.11)]; [BX((x-.02,x+.02,3.9,7.6,FL,FL+.014),STE) for x in(-.75,-.25,.25,.75)]; [BX((s*.80-.012,s*.80+.012,3.8,7.7,FL,FL+.02),AMB if 0 else DIM) for s in(-1,1)]
def cable(p,m,rad=.012):
    cu=bpy.data.curves.new('k','CURVE'); cu.dimensions='3D'; cu.bevel_depth=rad; cu.bevel_resolution=3; s=cu.splines.new('NURBS'); s.points.add(len(p)-1); s.use_endpoint_u=True; s.order_u=3; [setattr(a,'co',(*q,1)) for a,q in zip(s.points,p)]; cu.materials.append(m); o=bpy.data.objects.new('k',cu); C.objects.link(o); o['g']='bg'
# ---------- the wall of the window: a sill, thick ribs, five panes; its corners cut off ----------
WYY=7.9; SI,TO=-.42,2.0; XS=[-5.6,-3.4,-1.15,1.15,3.4,5.6]
def pane(x0,x1,z0,z1,c=.32): return [(x0+c,WYY,z0),(x1-c,WYY,z0),(x1,WYY,z0+c),(x1,WYY,z1-c),(x1-c,WYY,z1),(x0+c,WYY,z1),(x0,WYY,z1-c),(x0,WYY,z0+c)]
PN=[pane(a+.13,b-.13,SI,TO) for a,b in zip(XS,XS[1:])]
for p in PN:   # the reveal of each pane, stepped, with a rubber lip and bolts
    k=len(p); cx=sum(q[0] for q in p)/k; cz=sum(q[2] for q in p)/k; R=lambda s,y:[(cx+(q[0]-cx)*(1+s/abs(p[2][0]-cx)),y,cz+(q[2]-cz)*(1+s/(TO-cz))) for q in p]; L=[R(0,WYY+.10),R(0,WYY-.02),R(.03,WYY-.05),R(.05,WYY-.05),R(.05,WYY-.12),R(.075,WYY-.15),R(.125,WYY-.15),R(.14,WYY-.10)]; vs=[q for l in L for q in l]
    for j,m in enumerate((RUB,RUB,STE,HUL,HUL,HUL2,HUL2)): put(mesh(L[j]+L[j+1],[(i,(i+1)%k,k+(i+1)%k,k+i) for i in range(k)],m))
    P=R(.10,WYY-.15)
    for i in range(k):
        a,b=V(P[i]),V(P[(i+1)%k]); m_=max(1,int((b-a).length/.30))
        for q in range(m_): c=a.lerp(b,(q+.5)/m_); tube(c,c-V((0,.016,0)),.016,STE,n=6)
def hole(x0,x1,z0,z1,m,y=WYY-.10,holes=PN):   # the wall round the panes, made of strips
    BX((x0,x1,y,y+.3,z0,z1),m,.01)
hole(-7.5,7.5,-1.8,SI-.10,HUL); hole(-7.5,7.5,TO+.10,3.2,HUL); [hole(x-.03,x+.03,SI-.2,TO+.2,HUL2) for x in XS]; hole(-7.5,-5.55,-1,3,HUL); hole(5.55,7.5,-1,3,HUL)
for p in PN:   # the cut corners
    x0,x1=p[7][0]-.13,p[2][0]+.13; [put(mesh([(xa,WYY-.09,za),(xa+sx*.50,WYY-.09,za),(xa,WYY-.09,za+sz*.50)],[(0,1,2)],HUL)) for xa,sx in((x0,1),(x1,-1)) for za,sz in((SI-.12,1),(TO+.12,-1))]
for x in XS: BX((x-.11,x+.11,WYY-.42,WYY-.08,SI-.35,TO+.4),HUL2,.02); BX((x-.05,x+.05,WYY-.50,WYY-.40,SI-.10,TO+.4),HUL,.012); [tube((x-.08+q*.16,WYY-.43,z),(x-.08+q*.16,WYY-.425-.012,z),.011,STE,n=6) for q in(0,1) for z in np.arange(-.3,2.,.28)]
BX((-6.6,6.6,WYY-.62,WYY-.10,SI-.34,SI-.22),STE,.02); [cable([(-6,WYY-.55+.02*k,SI-.40-.03*k)]+[(x,WYY-.56+.02*k,SI-.41-.03*k+r.uniform(-.02,.02)) for x in np.arange(-5,6,1.2)]+[(6,WYY-.55,SI-.4)],CAB[k%3],.014) for k in range(3)]
# ---------- the desks before the window: slanted, full of switches, small lights and old screens ----------
def desk(x0,x1,y,z,d=.62,seed=1):
    q=random.Random(seed); M=T((0,y,z)); BX((x0,x1,.05,d+.1,FL-z,-.02),HUL,.02,M); BX((x0-.02,x1+.02,-.02,d+.12,-.03,.0),STE,.008,M); BX((x0,x1,d-.02,d+.12,0,.42),HUL2,.015,M); W=x1-x0
    SL=M@T((0,.02,.01))@RX(.30); BX((x0+.02,x1-.02,0,d-.05,-.02,.012),DRK,.006,SL); x=x0+.06
    while x<x1-.12:
        w=q.uniform(.14,.34); w=min(w,x1-.05-x); k=q.random()
        if k<.30: BX((x,x+w-.02,.05,d-.12,.012,.022),STE,.004,SL); BX((x+.012,x+w-.032,.062,d-.132,.0215,.0235),q.choice(SCR),0,SL); [BX((x+.02,x+.02+(w-.07)*q.random(),.08+.045*j,.086+.045*j,.0236,.0242),AMB if q.random()<.3 else GRN,0,SL) for j in range(int((d-.22)/.045))]
        else:
            for i in range(max(1,int((w-.02)/.034))):
                for j in range(int((d-.14)/.040)):
                    a,b=x+.006+i*.034,.05+j*.040; u=q.random()
                    if u<.60: BX((a,a+.024,b,b+.026,.012,.020+.004*q.random()),q.choice([HUL2,DRK,DRK,STE]),.002,SL)
                    elif u<.72: BX((a+.004,a+.020,b+.004,b+.020,.012,.019),q.choice([AMB,AMB,GRN,RED,WHI if 0 else BLU]),0,SL)
                    elif u<.80: tube((a+.012,b+.012,.012),(a+.012,b+.012+.012,.040),.0035,STE,n=8,M=SL)
        x+=w
    for i in range(int(W/.42)):   # the upright part: gauges and one screen
        a=x0+.05+i*.42; k=q.random(); 
        if k<.5: BX((a,a+.36,d-.035,d-.015,.06,.34),DRK,.01,M); BX((a+.025,a+.335,d-.042,d-.034,.085,.315),q.choice(SCR),0,M); [BX((a+.04,a+.04+.26*q.random(),d-.0445,d-.0425,.10+.026*j,.106+.026*j),q.choice([AMB,GRN,GRN]),0,M) for j in range(8)]
        else: [tube((a+.07+.11*j,d-.02,.10+.10*h),(a+.07+.11*j,d-.035,.10+.10*h),.040,STE,n=26,M=M) or tube((a+.07+.11*j,d-.036,.10+.10*h),(a+.07+.11*j,d-.037,.10+.10*h),.033,q.choice([DIM,BLK,DIM]),n=26,M=M) for j in range(3) for h in range(2)]
desk(-4.9,-.95,6.15,-.92,seed=3); desk(.95,4.9,6.15,-.92,seed=8); BX((-.95,.95,6.7,6.95,FL,-.62),HUL,.02); BX((-.85,.85,6.68,6.72,-.95,-.68),DRK,.01); [BX((x,x+.10,6.665,6.685,-.90+.09*j,-.86+.09*j),q,0) for j in range(3) for x,q in zip(np.arange(-.80,.75,.14),[AMB,GRN,DIM,DIM,AMB,RED,DIM,GRN,DIM,AMB,DIM,DIM])]
# ---------- two seats from behind ----------
def seat(x,y,yaw):
    M=T((x,y,FL))@RZ(yaw); tube((0,0,0),(0,0,.42),.05,STE,n=24,M=M); tube((0,0,0),(0,0,.04),.26,DRK,n=40,r2=.22,M=M); BX((-.27,.27,-.26,.28,.42,.54),CLO,.05,M); B=M@T((0,-.27,.50))@RX(.13); BX((-.25,.25,-.07,.05,.0,.62),CLO,.05,B); BX((-.22,.22,-.115,-.06,.03,.56),DRK,.03,B); BX((-.15,.15,-.06,.05,.66,.90),CLO,.05,B); BX((-.13,.13,-.085,-.05,.68,.88),DRK,.02,B); [tube((s*.09,-.03,.55),(s*.09,-.03,.72),.012,STE,n=10,M=B) for s in(-1,1)]; [BX((s*.33-.05,s*.33+.05,-.24,.20,.70,.76),RUB,.02,M) or tube((s*.33,-.15,.45),(s*.33,-.15,.70),.02,STE,n=10,M=M) for s in(-1,1)]; [BX((-.16+.02*k,-.15+.02*k,-.118,-.112,.40,.42),ORG if k%3 else STE,0,B) for k in range(0)]; BX((-.20,-.08,-.118,-.112,.44,.50),ORG,0,B)
seat(-2.35,5.35,-.10); seat(2.45,5.45,.16)
# ---------- the sides: racks, pipes, ribs, a hand rail, a ladder ----------
for s in(-1,1):
    X=s*4.15; BX((min(X,X+s*3),max(X,X+s*3),-.5,8.2,FL-.1,3.2),HUL)
    for k,y in enumerate(np.arange(1.0,7.6,1.3)):
        BX((X-.14 if s>0 else X-.02,X+.02 if s>0 else X+.14,y-.09,y+.09,FL,3.0),HUL2,.02); y1=y+.13; w=1.02; q=random.Random(int(100*y)+s*7)
        z=FL+.1
        while z<1.9:
            h=q.choice([.22,.30,.44,.60]); xa=X-s*.05; f=q.random(); BX((min(xa,X),max(xa,X),y1,y1+w,z+.01,z+h-.01),q.choice([HUL,HUL2,DRK]),.008); fr=xa-s*.004
            if f<.35: [BX((min(fr,fr-s*.01),max(fr,fr-s*.01),y1+.05+.09*i,y1+.11+.09*i,z+.05+.07*j,z+.09+.07*j),q.choice([DRK,STE,AMB,GRN,DIM,DIM,DRK,DRK,DRK]),0) for i in range(10) for j in range(int((h-.08)/.07))]
            elif f<.55 and h<.5:   # an old screen: a dark tube with lines of writing on it
                BX((min(fr,fr-s*.02),max(fr,fr-s*.02),y1+.06,y1+w-.06,z+.03,z+h-.03),DRK,.012); BX((min(fr-s*.02,fr-s*.022),max(fr-s*.02,fr-s*.022),y1+.10,y1+w-.10,z+.06,z+h-.06),SCD,0); pc=q.choice([AMB,GRN,GRN,BLU]); y0_,y9=y1+.13,y1+w-.13
                for j in range(int((h-.15)/.030)):
                    a=y0_; 
                    while a<y9-.03 and q.random()<.86: ww=q.uniform(.03,.13); b_=min(y9,a+ww); BX((min(fr-s*.022,fr-s*.0235),max(fr-s*.022,fr-s*.0235),a,b_,z+.075+.030*j,z+.087+.030*j),pc if q.random()<.8 else DIM,0); a=b_+.018
            elif f<.75: [BX((min(fr,fr-s*.03),max(fr,fr-s*.03),y1+.06,y1+w-.06,z+.05+.04*j,z+.062+.04*j),STE,.003) for j in range(int((h-.08)/.04))]
            else: tube((fr,y1+.25,z+h/2),(fr-s*.05,y1+.25,z+h/2),.035,STE,n=20); BX((min(fr,fr-s*.02),max(fr,fr-s*.02),y1+.55,y1+.85,z+h/2-.03,z+h/2+.03),ORG,.006)
            z+=h
    [tube((X-s*(.22+.09*k),-.5,1.95+.05*k),(X-s*(.22+.09*k),7.6,1.95+.05*k),.035-.006*k,(STE,ORG,DRK)[k],n=20) for k in range(3)]; tube((X-s*.75,3.7,-.85),(X-s*.75,5.0,-.85),.02,ORG,n=16); [tube((X-s*.75,y,FL),(X-s*.75,y,-.85),.02,STE,n=12) for y in(3.72,4.35,4.98)]
    [cable([(X-s*.12,1.2+k*1.3,1.8),(X-s*.30,1.5+k*1.3,1.1+.2*(k%2)),(X-s*.26,1.9+k*1.3,.9),(X-s*.10,2.2+k*1.3,1.7)],CAB[k%3],.016) for k in range(4)]
# the ceiling: ribs, ducts, tube lamps
BX((-7,7,-1,8.4,2.7,2.9),HUL); [BX((-4.3,4.3,y-.10,y+.10,2.35,2.75),HUL2,.02) for y in np.arange(1.,8.,1.3)]; [tube((x,-1,2.45),(x,8,2.45),r_,m,n=24) for x,r_,m in((-1.6,.12,STE),(-1.25,.07,ORG),(1.5,.15,HUL),(1.9,.06,STE))]
[BX((x-.04,x+.04,y,y+.8,2.33,2.36),WHI) for x,y in((-3.2,5.0),(3.2,5.0),(-3.2,2.2),(3.2,2.2))]; [BX((x-.08,x+.08,y-.05,y+.85,2.36,2.42),DRK,.01) for x,y in((-3.2,5.0),(3.2,5.0),(-3.2,2.2),(3.2,2.2))]
# things that were left there: a mug, a clipboard, a jacket's worth of life
def mug(x,y,z,m): pr=[(.0,.006),(.036,.006),(.038,.0),(.040,.09),(.036,.092),(.034,.012),(0,.012)]; k=32; vs=[(x+math.cos(a*2*math.pi/k)*q,y+math.sin(a*2*math.pi/k)*q,z+h) for q,h in pr for a in range(k)]; put(mesh(vs,[(j*k+a,j*k+(a+1)%k,j*k+k+(a+1)%k,j*k+k+a) for j in range(len(pr)-1) for a in range(k)],m,True)); cable([(x+.036,y,z+.075),(x+.075,y,z+.075),(x+.075,y,z+.025),(x+.037,y,z+.020)],m,.006)
mug(-1.32,1.98,TZ-.003,mat('mug',(.62,.58,.50),.25,spec=.6)); BX((-.13,.13,-.17,.17,0,.008),ORG,.002,T((1.30,2.02,TZ-.002))@RZ(.45)); BX((-.115,.115,-.15,.14,.008,.0105),mat('pap',(.72,.70,.62),.8),0,T((1.30,2.02,TZ-.002))@RZ(.47))
# ---------- light ----------
W_=bpy.data.worlds.new('w'); S.world=W_; W_.use_nodes=True; BG=W_.node_tree.nodes['Background']; BG.inputs[1].default_value=0
def area(p,to,e,col,sx,sy): L=bpy.data.lights.new('l','AREA'); L.shape='RECTANGLE'; L.size=sx; L.size_y=sy; L.energy=e; L.color=col; o=bpy.data.objects.new('l',L); o.location=p; o.rotation_euler=(V(to)-V(p)).to_track_quat('-Z','Y').to_euler(); C.objects.link(o); o.visible_glossy=False; return o
def bulb(p,e,col,r=.05): L=bpy.data.lights.new('l','POINT'); L.energy=e; L.color=col; L.shadow_soft_size=r; o=bpy.data.objects.new('l',L); o.location=p; C.objects.link(o); o.visible_glossy=False; return o
if MODE in('look','lit'):
    HC=(.20,.80,1.) if LK else (1,0,0); WC=(.55,.70,1.) if LK else (0,1,0)
    for x,y,z in((-1.0,2.4,-.42),(-.3,2.8,-.30),(.4,2.3,-.45),(1.0,2.7,-.38),(0,1.8,-.5)): bulb((x,y,z),2.0,HC,.22)
    area((0,2.45,-.60),(0,2.45,3),6.,HC,2.6,1.6)
    area((1.5,11.5,2.6),(0,4.5,-1.0),900,WC,3.,3.); area((0,9.2,.9),(0,3.,-.6),60,WC,10.,2.)
    LC=(1.,.72,.42) if LK else (0,0,1); [area((x,y+.4,2.30),(x*.8,y+.4,0),14,LC,.10,.8) for x,y in((-3.2,5.0),(3.2,5.0),(-3.2,2.2),(3.2,2.2))]
json.dump(dict(tz=TZ,cy=CY,ta=TA,tb=TB,rw=RW,key=[0,round(KEY[1],4),TZ+.018,.060],sq=2.35),open(OUT+'data.json','w')); print('ready',len(C.objects),round(time.time()-t0),flush=True)
if MODE=='win': S.render.image_settings.color_depth='16'
S.render.filepath=OUT+MODE; MODE!='data' and bpy.ops.render.render(write_still=True); print('shot',MODE,round(time.time()-t0),flush=True)
