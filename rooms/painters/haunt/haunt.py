# Haunted House: a round table at night, seen by the one who sits at it: a spirit board, candles, a crystal ball, a pocket watch, two piles of cards. x right, y away, z up, metres, the eye at 0, the table EH under it.
# haunt.py look|lit|door|fig|irr|irrdoor|irrfig|col|plan|planc|data [spp] [width]   lit: red = the candles left, green = the candles right; door: a door opens behind the one who sits there; fig: somebody stands in it;
# irr…: the same with a white table top (what falls on it)
import bpy,sys,os,math,random,json,time
import numpy as np
from mathutils import Vector as V,Matrix,noise as N
NAME=sys.argv[1]; SPP=int(sys.argv[2]) if len(sys.argv)>2 else 16; WID=int(sys.argv[3]) if len(sys.argv)>3 else 1200; OUT=os.environ.get('OUTD','/home/user/lab/hh/out/'); t0=time.time()
F=.5/math.tan(math.radians(23)); AS=2.4; HV=.5; PH=math.radians(57); EH=.62; TC=.52; TR=.98; IRR=NAME.startswith('irr'); DOOR=NAME.endswith('door'); FIG=NAME.endswith('fig'); CDL=not(DOOR or FIG); PL=NAME.startswith('plan')
MODE={'irr':'lit','plan':'lit','planc':'col','door':'lit','fig':'lit','irrdoor':'lit','irrfig':'lit'}.get(NAME,NAME)
A=open('/home/user/lab/ds2/bell.py').read(); exec(A[A.index("bpy.ops.wm.read"):A.index("S.render.resolution_x")]); S.render.resolution_x=WID; S.render.resolution_y=round(WID/AS/2)*2; S.render.film_transparent=PL
exec(open('/home/user/lab/common/bl.py').read()); exec(A[A.index("def sock("):A.index("BRS=metal(")]); LK=MODE=='look'; GREY=not LK and MODE!='col'; HUE=MODE=='col'
C_=open('/home/user/lab/ca/casino.py').read(); exec(C_[C_.index("def wood("):C_.index("def cloth(")]); exec(C_[C_.index("def glow_("):C_.index("def lamp(")])
CP,SP_=math.cos(PH),math.sin(PH); co.rotation_euler=(math.pi/2-PH,0,0); cam.shift_y=0
def on(u,v,z=0): g=(.5-v)/F; d=V((u/F,CP+g*SP_,-SP_+g*CP)); return d*((-EH+z)/d.z)
def pc(p): d=p.y*CP-p.z*SP_; return (round(p.x*F/d,4),round(.5-(p.y*SP_+p.z*CP)*F/d,4))
dep=lambda p:p.y*CP-p.z*SP_
T0=T((0,0,-EH))
BRS=metal('brs',(.66,.45,.18),(.16,.09,.04),(.07,.15,.11),.28); BRD=metal('brd',(.40,.27,.11),(.10,.06,.03),(.06,.13,.10),.36); STE=metal('ste',(.60,.60,.58),(.16,.13,.11),None,.26); IRN=metal('irn',(.10,.10,.10),(.04,.03,.025),None,.5)
OAK=wood('oak',(.135,.060,.028),(.040,.017,.009),.30,(1.6,26,26),.35); WAL=wood('wal',(.36,.185,.085),(.17,.075,.032),.34,(2.0,34,34),.25); WAL2=wood('wal2',(.20,.085,.035),(.08,.03,.014),.3,(14,1.2,14),.3); FLO=wood('flo',(.075,.042,.026),(.030,.016,.010),.5,(1,14,14),.1); CHR=wood('chr',(.13,.040,.022),(.04,.013,.009),.25,(14,14,1),.5)
WAX=mat('wax',(.80,.70,.50),.42,spec=.5); BLK=mat('blk',(.015,.013,.012),.7); PAP=mat('pap',(.72,.63,.46),.85,spec=.2); LEA=metal('lea',(.05,.03,.02),(.03,.02,.015),None,.5,.8,0.,None,(.075,.028,.020)); LEB=metal('leb',(.05,.03,.02),(.03,.02,.015),None,.5,.8,0.,None,(.025,.045,.035)); DIA=mat('dia',(.86,.82,.70),.35,spec=.5); WHT=mat('wht',(.5,.5,.5),1.,spec=0)
if not HUE: WAX.node_tree.nodes['Principled BSDF'].inputs['Subsurface Weight'].default_value=.5; WAX.node_tree.nodes['Principled BSDF'].inputs['Subsurface Radius'].default_value=(.02,.02,.02); WAX.node_tree.nodes['Principled BSDF'].inputs['Subsurface Scale'].default_value=.6
r=random.Random(5); BX=lambda b,m,bev=0,M=T0: box(b,m,'bg',bev,M)
def lathe(prof,m,c=(0,0,0),n=64,M=T0,smooth=True): k=len(prof); return put(mesh([(c[0]+R*math.cos(q),c[1]+R*math.sin(q),c[2]+z) for R,z in prof for q in [2*math.pi*i/n for i in range(n)]],[(j*n+i,j*n+(i+1)%n,j*n+n+(i+1)%n,j*n+n+i) for j in range(k-1) for i in range(n)],m,smooth),M)
JS={}
if PL:   # the pointer of the board, straight from above: a heart of wood on three felt feet, with a glass in a brass ring
    cam.type='ORTHO'; cam.ortho_scale=.17; co.location=(0,0,1); co.rotation_euler=(0,0,0); cam.shift_x=cam.shift_y=0; S.render.resolution_x=S.render.resolution_y=WID; M=Matrix()
    n=140; P=[]
    for i in range(n): t=2*math.pi*i/n; x=.0036*16*math.sin(t)**3; y=.0036*(13*math.cos(t)-5*math.cos(2*t)-2*math.cos(3*t)-math.cos(4*t)); P.append((x*.92,-y*.98-.006))   # the tip points away from the one who sits there
    rad=.0205; hole=[(rad*math.cos(2*math.pi*i/n),rad*math.sin(2*math.pi*i/n)+.010) for i in range(n)]
    def key(p): return math.atan2(p[0],-(p[1]-.010))
    P.sort(key=key); hole.sort(key=key); vs=[(x,y,z) for q,z in((hole,0),(P,0),(P,.007),(hole,.007)) for x,y in q]; o=put(mesh(vs,[(j*n+i,j*n+(i+1)%n,((j+1)%4)*n+(i+1)%n,((j+1)%4)*n+i) for j in range(4) for i in range(n)],WAL2),M); b=o.modifiers.new('b','BEVEL'); b.width=.0017; b.segments=3; b.limit_method='ANGLE'
    [lathe([(rad+.0036+a*.0027*math.cos(q),.007+.0021*math.sin(q)*1.2) for q in [i*math.pi/8 for i in range(9)]] ,BRS,(0,.010,0),96,M) for a in(1,)]
    for a,b in((-.034,-.030),(.034,-.030),(0,.0535)): lathe([(.0032,.007),(.0029,.0083),(.0014,.0089),(.0001,.009)],BRS,(a,b,0),24,M)
    for k,(e,at,c) in enumerate(((.55,(-.3,.25,.22),(1,0,0)),(.55,(.3,.25,.22),(0,1,0)),(.30,(-.1,-.5,.35),(0,0,1)))):
        if not HUE: li=bpy.data.lights.new('l','AREA'); li.size=.10; li.energy=e*3; li.color=c; lo=bpy.data.objects.new('l',li); lo.location=at; lo.rotation_euler=(-V(at)).to_track_quat('-Z','Y').to_euler(); C.objects.link(lo)
    w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.10,.10,.05,1); w.node_tree.nodes['Background'].inputs[1].default_value=0 if HUE else .6
    S.render.filepath=OUT+NAME; bpy.ops.render.render(write_still=True); print('shot',NAME,round(time.time()-t0)); sys.exit()
# ---------- the table: boards, a turned edge ----------
TOP=WHT if IRR else OAK; nb=13; w_=2*TR/nb
for i in range(nb):
    y0,y1=-TR+w_*i+.0008,-TR+w_*(i+1)-.0008; pts=[]; k=26; dz=r.uniform(-.0007,.0007); o_=r.uniform(-9,9)
    a=[(math.sqrt(max(0,TR*TR-y*y)),y) for y in [y0+(y1-y0)*j/k for j in range(k+1)]]; ring=[(x,y,dz) for x,y in a]+[(-x,y,dz) for x,y in a[::-1]]; me=mesh([(x-o_,y,z) for x,y,z in ring],[tuple(range(len(ring)))],TOP); ob=put(me,T((o_,TC,-EH)))
BX((-1.1,1.1,TC-1.1,TC+1.1,-.03,-.004),BLK) if 0 else lathe([(.001,-.006),(TR-.004,-.006)],BLK,(0,TC,0))
lathe([(TR-.001,-.012),(TR,.001),(TR+.008,.004),(TR+.018,.001),(TR+.021,-.008),(TR+.016,-.017),(TR+.022,-.024),(TR+.018,-.036),(TR-.02,-.046),(TR-.10,-.05),(TR-.35,-.10),(.2,-.18),(.12,-.7),(.4,-.76)],OAK,(0,TC,0),220)
# ---------- the board: a slab of walnut with rounded corners, a carved edge and brass corners ----------
BV=(.135,.725); BY0,BY1=on(0,BV[1]).y,on(0,BV[0]).y; BW=.232; HB=.011
def rr(w0,w1,h0,h1,rad,z,n=12): return [(cx+math.cos(q)*rad,cy+math.sin(q)*rad,z) for cx,cy,a in((w1-rad,h1-rad,0),(w0+rad,h1-rad,1),(w0+rad,h0+rad,2),(w1-rad,h0+rad,3)) for q in [(a+i/(n-1))*math.pi/2 for i in range(n)]]
def slab(prof,m,b=(-BW,BW,BY0,BY1),rad=.05): L=[rr(b[0]+d,b[1]-d,b[2]+d,b[3]-d,rad-d if rad>d else .001,z) for d,z in prof]; k=len(L[0]); put(mesh([p for l in L for p in l],[(j*k+i,j*k+(i+1)%k,j*k+k+(i+1)%k,j*k+k+i) for j in range(len(L)-1) for i in range(k)]+[tuple((len(L)-1)*k+i for i in range(k))],m),T0)
slab([(0,0),(0,HB-.004),(.0015,HB-.0012),(.004,HB),(.011,HB),(.0125,HB-.0018),(.0145,HB-.0018),(.016,HB)],WHT if IRR else WAL)
JS['board']=[pc(V((x,y,-EH+HB))) for x,y in((-BW,BY1),(BW,BY1),(BW,BY0),(-BW,BY0))]; JS['b3']=[BW,round(BY0,4),round(BY1,4),HB]
for sx in(-1,1):
    for y,sy in((BY0,1),(BY1,-1)): lathe([(.0052,HB),(.0046,HB+.0022),(.002,HB+.003),(.0001,HB+.0031)],BRS,(sx*(BW-.026),y+sy*.026,0),22)
# ---------- candles ----------
CD=[]
def candle(x,y,R,h,base=0,side=0,dish=True,seed=0):
    q=random.Random(seed); n=44; k=26; z0=base; vs=[]; ph=[q.uniform(0,6.28) for _ in range(6)]; run=[(q.uniform(0,6.28),q.uniform(.25,.95),q.uniform(.0025,.006)) for _ in range(9)]
    for j in range(k+1):
        t=j/k; z=z0+h*t
        for i in range(n):
            a=2*math.pi*i/n; d=0
            for a0,l,w in run: e=(a-a0+math.pi)%(2*math.pi)-math.pi; top=1-t; d+=w*math.exp(-(e/.17)**2)*(1 if top<l else math.exp(-((top-l)/.025)**2)*1.0)*(.7+.6*math.exp(-((top-l)/.03)**2))
            lip=.0025*math.sin(3*a+ph[0])*max(0,(t-.9)*10); R_=R*(1+.02*math.sin(2*a+ph[1]+t*3))+d*(R/.02)**.4+max(0,.10-t)*R*.7*(.6+.4*math.sin(5*a+ph[2])); vs.append((x+R_*math.cos(a),y+R_*math.sin(a),z+lip*(j==k)+(.0035*math.sin(a*2+ph[3]) if j==k else 0)))
    f=[(j*n+i,j*n+(i+1)%n,j*n+n+(i+1)%n,j*n+n+i) for j in range(k) for i in range(n)]; m=len(vs)
    for rr_,dz in((.80,-.004),(.45,-.009),(.05,-.0095)): vs+= [(x+R*rr_*math.cos(2*math.pi*i/n),y+R*rr_*math.sin(2*math.pi*i/n),z0+h+dz) for i in range(n)]
    f+=[(k*n+j*n+i,k*n+j*n+(i+1)%n,k*n+j*n+n+(i+1)%n,k*n+j*n+n+i) for j in range(3) for i in range(n)]; put(mesh(vs,f,WAX,True),T0); tube((x,y,z0+h-.01),(x+.001,y,z0+h+.008),.0011,BLK,M=T0)
    if dish and not base: lathe([(R*1.2,.001),(R*2.1,.003),(R*2.5,.009),(R*2.62,.010),(R*2.6,.0075),(R*2.2,.0)],BRD if q.random()<.6 else STE,(x,y,0),48)
    p=V((x,y,-EH+z0+h+.022)); CD.append([*pc(p),round(F/dep(p),4),side])
    if not HUE: li=bpy.data.lights.new('c','POINT'); li.energy=(.36*(R/.02)**.3) if CDL else 0; li.shadow_soft_size=.009; li.color=(1.,.56,.22) if LK else ((1,0,0) if side==0 else (0,1,0)); lo=bpy.data.objects.new('c',li); lo.location=p+V((0,0,.006)); C.objects.link(lo)
for k,(x,y,R,h,s) in enumerate([(on(u,v).x,on(u,v).y,R,h,s) for u,v,R,h,s in((-.475,.155,.0135,.046,0),(-.575,.225,.017,.026,0),(-.66,.115,.0115,.070,0),(.47,.165,.0165,.032,1),(.575,.215,.0125,.054,1),(.665,.12,.0145,.042,1),(-1.06,.36,.018,.085,0),(1.07,.33,.016,.060,1),(-1.02,.93,.019,.030,0),(1.03,.90,.0135,.046,1))]): candle(x,y,R,h,0,s,True,k+3)
for k in range(16): a,R=r.uniform(0,6.28),r.uniform(.0015,.0055); x,y=r.choice([tuple(on(u,v))[:2] for u,v in((-.50,.23),(-.62,.29),(.50,.23),(.62,.28),(-.55,.17),(.55,.16))]); lathe([(R,0),(R*.95,.0009),(R*.5,.0015),(.0001,.0017)],WAX,(x+.03*math.cos(a),y+.03*math.sin(a),0),18)
# ---------- the pocket watch, its chain ----------
W0=on(0,.885); WR=.0315; wx,wy=W0.x,W0.y; lathe([(WR+.002,.0005),(WR+.0045,.003),(WR+.0035,.0062),(WR+.001,.0074),(WR-.001,.0068),(WR-.002,.0052)],BRS,(wx,wy,0),96); lathe([(.0001,.0048),(WR-.0015,.0048)],DIA,(wx,wy,0),96); tube((wx,wy+WR+.003,.0038),(wx,wy+WR+.011,.0038),.0034,BRS,n=20,M=T0); lathe([(.0052+.0011*math.cos(q),.0011*math.sin(q)) for q in [i*math.pi/6 for i in range(13)]],BRS,(0,0,0),32,T((wx,wy+WR+.0145,-EH+.004))@RX(.2))
p=[(wx+.004+.016*t*1.2+.06*math.sin(t*1.1)*.35,wy+WR+.036+.0) for t in [0]]; q=[]; a=-.5; x,y=wx+.006,wy+WR+.017
for i in range(34): M=T((x,y,-EH+.0015))@RZ(a)@RX(1.2 if i%2 else .25); lathe([(.0021+.00055*math.cos(q_),.00055*math.sin(q_)) for q_ in [k*math.pi/4 for k in range(9)]],BRS,(0,0,0),16,M@SC(1)); a+=.16*math.sin(i*.33)-.03; x+=.0036*math.cos(a); y+=.0036*math.sin(a)*.8
JS['watch']=[*pc(V((wx,wy,-EH+.0050))),round(WR*F/dep(W0),4)]; JS['w3']=[round(wx,4),round(wy,4),.0050,WR]
# ---------- two piles of cards before the one who sits there ----------
JS['pile']=[]
for s in(-1,1):
    c=on(s*.205,.885); 
    for i in range(13): BX((-.034,.034,-.0225,.0225,0,.0007),PAP,0,T((c.x+r.uniform(-.0011,.0011),c.y+r.uniform(-.0011,.0011),-EH+.0003+.0008*i))@RZ(-s*.10+r.uniform(-.05,.05)*(i<12)))
    M=T((c.x,c.y,-EH+.0107))@RZ(-s*.10); JS['pile'].append([pc(M@V(p)) for p in((-.034,.0225,0),(.034,.0225,0),(.034,-.0225,0),(-.034,-.0225,0))])
# ---------- odds and ends at the back: books, a hand bell, dried roses ----------
def book(x,y,z,w,d,h,a,m): M=T((x,y,-EH+z))@RZ(a); BX((-w/2,w/2,-d/2,d/2,0,.004),m,.0015,M); BX((-w/2,w/2,-d/2,d/2,h-.004,h),m,.0015,M); BX((-w/2+.004,w/2-.005,-d/2+.005,d/2-.005,.004,h-.004),PAP,.001,M); BX((-w/2-.001,-w/2+.005,-d/2,d/2,0,h),m,.002,M); [BX((-w/2-.0025,-w/2+.004,-d/2+d*t-.002,-d/2+d*t+.002,0,h+.001),BRD,.0008,M) for t in(.2,.4,.6,.8)]
bk=lambda u,v,*a: book(on(u,v).x,on(u,v).y,*a); bk(-1.02,.10,0,.15,.20,.026,.35,LEA); bk(-1.0,.10,.026,.13,.18,.021,.10,LEB); bk(1.06,.08,0,.16,.21,.028,-.3,LEB); bk(1.05,.08,.028,.13,.18,.020,-.02,LEA); BL=on(1.0,.62)
lathe([(.026,.0),(.027,.002),(.023,.009),(.018,.022),(.013,.029),(.006,.033),(.0045,.037),(.006,.040),(.0045,.044),(.006,.055),(.007,.064),(.005,.072),(.0001,.075)],BRS,(BL.x,BL.y,0),48)
# ---------- the floor, two chairs drawn up to the table ----------
[BX((x+.004,x+.176,-1,5,-.80,-.775),FLO) for x in np.arange(-3.6,3.6,.18)]; lathe([(.001,-.772),(1.75,-.772),(1.76,-.775)],mat('rug',(.09,.018,.022),.95),(0,TC,0),96)
for s in(-1,1):
    M=T((s*1.52,1.45,-EH))@RZ(s*1.35); BX((-.24,.24,-.24,.22,-.33,-.27),mat('vel%d'%s,(.085,.012,.020),.9),.03,M); BX((-.25,.25,-.25,.23,-.36,-.325),CHR,.008,M); [tube((x,y,-.77),(x,y,-.34),.016,CHR,n=16,r2=.024,M=M) for x in(-.22,.22) for y in(-.22,.20)]; [tube((x,-.24,-.34),(x,-.30,.36),.021,CHR,n=16,M=M) for x in(-.22,.22)]; BX((-.20,.20,-.315,-.275,-.10,.30),mat('vel2%d'%s,(.085,.012,.020),.9),.02,M)
# ---------- the door behind: its light falls past the one who sits there, and somebody stands in it ----------
if not HUE and (DOOR or FIG or LK):
    li=bpy.data.lights.new('m','SUN'); li.energy=1.; li.angle=.022; li.color=(.62,.72,1.) if LK else (0,0,1); lo=bpy.data.objects.new('m',li); d=V((.10,.72,-.69)); lo.rotation_euler=d.to_track_quat('-Z','Y').to_euler(); C.objects.link(lo)
    Q=d.to_track_quat('-Z','Y').to_matrix().to_4x4(); M=T(on(0,.44)-d.normalized()*2.4)@Q@RZ(-.07); big=5
    def gob(p): o=put(mesh([(x,y,0) for x,y in p],[tuple(range(len(p)))],BLK),M); o.visible_camera=False; o.visible_glossy=False; o.visible_diffuse=False
    X0,X1,Y1=-.42,.36,.30; [gob([(a,b),(c,b),(c,e),(a,e)]) for a,b,c,e in((-big,-big,X0,big),(X1,-big,big,big),(X0,Y1,X1,big))]
    if FIG or LK:
        K_=1.55; cx,cy=.045/K_,.028/K_; gob([(K_*(cx+.052*math.cos(q)*(1-.16*math.sin(q))),K_*(cy+.070*math.sin(q))) for q in [2*math.pi*i/40 for i in range(40)]]); L_=[(.022,-.05),(.026,-.085),(.055,-.105),(.110,-.125),(.128,-.16),(.135,-.24),(.150,-big)]; gob([(K_*(cx+x),K_*(cy+y)) for x,y in L_]+[(K_*(cx-x*1.04),K_*(cy+y-.006)) for x,y in L_[::-1]])
        for k in range(26): q=r.uniform(-.3,3.5); a=(cx+.050*math.cos(q),cy+.066*math.sin(q)); q+=r.uniform(-.5,.5); e=r.uniform(.006,.022); gob([(K_*(a[0]-.0012),K_*a[1]),(K_*(a[0]+.0012),K_*a[1]),(K_*(a[0]+e*math.cos(q)),K_*(a[1]+e*math.sin(q)))])
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=((.012,.010,.012,1) if LK else (.008,.008,.0,1) if CDL else (0,0,0,1)) if not HUE else (0,0,0,1); w.node_tree.nodes['Background'].inputs[1].default_value=.6
JS['candles']=CD; JS.update(ph=PH,eh=EH,tc=TC,tr=TR)
if NAME=='data': json.dump(JS,open(OUT+'data.json','w')); print(JS); sys.exit()
S.render.filepath=OUT+NAME; bpy.ops.render.render(write_still=True); print('shot',NAME,round(time.time()-t0),flush=True)
