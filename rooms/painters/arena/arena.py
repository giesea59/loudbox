# Arena: you stand on the stage. x right, y away over the crowd, z up, metres; the eye is at 0,0,0; the stage's floor 1.65 under it, the hall's floor 2.95 under it.
# arena.py look|bg|col|row<i>|data [spp] [width]     lights: red = from behind the crowd, green = from over the stage, blue = from the sides; one render holds all three. col: the colours of things
import bpy,bmesh,sys,os,math,random,json,time
import numpy as np
sys.path.insert(0,'/home/user/lab/ar'); from people import *
from mathutils import Vector as V,Matrix,noise as N
MODE=sys.argv[1]; SPP=int(sys.argv[2]) if len(sys.argv)>2 else 24; WID=int(sys.argv[3]) if len(sys.argv)>3 else 1200; OUT='/home/user/lab/ar/out/'
PITCH=math.radians(8); F=.5/math.tan(math.radians(23)); XL,XR=-1.2,1.2; AS=2.4; SF,HF=-1.65,-2.95
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; C=S.collection; S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=SPP; S.cycles.use_denoising=True; S.cycles.max_bounces=3; S.cycles.diffuse_bounces=2; S.render.film_transparent=True; S.view_settings.view_transform='Standard'; S.render.image_settings.file_format='OPEN_EXR'; S.render.image_settings.color_mode='RGBA'; S.render.image_settings.color_depth='16'; S.render.resolution_x=WID; S.render.resolution_y=round(WID/AS/2)*2
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); C.objects.link(co); S.camera=co; cam.sensor_fit='HORIZONTAL'; cam.sensor_width=36; cam.lens=36*F/AS; cam.clip_start=.1; cam.clip_end=300; co.rotation_euler=(math.pi/2-PITCH,0,0); CP,SP=math.cos(PITCH),math.sin(PITCH)
def pix(p): d=p[1]*CP-p[2]*SP; u=p[2]*CP+p[1]*SP; return p[0]*F/d,.5-u*F/d
rnd=random.Random(5); lerp=lambda a,b,t:a+(b-a)*t; T=Matrix.Translation; RZ=lambda a:Matrix.Rotation(a,4,'Z'); RX=lambda a:Matrix.Rotation(a,4,'X'); RY=lambda a:Matrix.Rotation(a,4,'Y')
GREY=MODE!='col' and MODE!='look'
def mat(name,col,rough=.6,obj=False,emit=0,spec=.4,bump=0,scale=30):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']; b.inputs['Roughness'].default_value=rough; b.inputs['Specular IOR Level'].default_value=spec; g=.55 if GREY else None
    b.inputs['Base Color'].default_value=(g,g,g,1) if GREY else (*col,1)
    if obj and not GREY: o=n.new('ShaderNodeObjectInfo'); l.new(o.outputs['Color'],b.inputs['Base Color'])
    if emit: b.inputs['Emission Color'].default_value=(*col,1); b.inputs['Emission Strength'].default_value=emit
    if bump: t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=scale; t.inputs['Detail'].default_value=6; tc=n.new('ShaderNodeTexCoord'); l.new(tc.outputs['Object'],t.inputs[0]); u=n.new('ShaderNodeBump'); u.inputs['Distance'].default_value=bump; l.new(t.outputs[0],u.inputs['Height']); l.new(u.outputs[0],b.inputs['Normal'])
    return m
def put(me,M,name='o',g='bg',col=None): o=bpy.data.objects.new(name,me); o.matrix_world=M; C.objects.link(o); o['g']=g; o.color=(*(col or (.5,.5,.5)),1); return o
def mesh(name,vs,fs,m,smooth=False): me=bpy.data.meshes.new(name); me.from_pydata(vs,[],fs); [me.materials.append(q) for q in(m if isinstance(m,list) else [m])]; me.polygons.foreach_set('use_smooth',[smooth]*len(me.polygons)); me.update(); return me
def box(x0,x1,y0,y1,z0,z1): return [(x,y,z) for z in(z0,z1) for y in(y0,y1) for x in(x0,x1)],[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)]
def boxo(b,m,g='bg',bev=0,M=Matrix(),col=None):
    o=put(mesh('b',*box(*b),m),M,g=g,col=col)
    if bev: q=o.modifiers.new('b','BEVEL'); q.width=bev; q.segments=3
    return o
def tube(a,b,r,m,g='bg',n=10):
    a,b=V(a),V(b); d=(b-a).normalized(); s=d.orthogonal().normalized(); t=d.cross(s); vs=[tuple(p+(s*math.cos(q*2*math.pi/n)+t*math.sin(q*2*math.pi/n))*r) for p in(a,b) for q in range(n)]; return put(mesh('t',vs,[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+[tuple(range(n))[::-1],tuple(range(n,2*n))],m,True),Matrix(),g=g)
# ---------- people ----------
PM=[mat('skin',(.4,.25,.18),.55),mat('hair',(.03,.02,.015),.5),mat('shirt',(.1,.1,.1),.85,obj=True),mat('pants',(.03,.035,.05),.85),mat('dark',(.02,.012,.010),.3),mat('mouth',(.26,.07,.06),.4)]
SK=[(.52,.33,.23),(.42,.26,.17),(.28,.16,.10),(.14,.075,.045),(.60,.40,.30)]; HR=[(.02,.014,.010),(.05,.028,.015),(.16,.09,.04),(.35,.24,.11),(.10,.025,.012),(.02,.02,.025)]
def toMesh(seed,pose,h,res,**k):
    v,f,mt,inf=person(seed,pose,h,res,**k); r=random.Random(seed); ms=list(PM)
    if not GREY: ms[0]=mat(f's{seed}',r.choice(SK),.55); ms[1]=mat(f'h{seed}',r.choice(HR),.5)
    me=mesh('p',v.tolist(),f.tolist(),ms,True); me.polygons.foreach_set('material_index',mt.tolist())
    vs=[];fs=[]
    for e in inf['eyes']:
        k0=len(vs); 
        for a in range(6):
            for b in range(8): t=a*math.pi/5; q=b*math.pi/4; vs.append((e[0]+.011*math.sin(t)*math.cos(q),e[1]+.005+.011*math.sin(t)*math.sin(q),e[2]+.0095*math.cos(t)))
        fs+=[(k0+a*8+b,k0+a*8+(b+1)%8,k0+a*8+8+(b+1)%8,k0+a*8+8+b) for a in range(5) for b in range(8)]
    e=mesh('e',vs,fs,PM[4],True); return me,e,inf
CACHE=OUT+'people.npz'
POSE=['sign']*7+['low']*2+['up2']*6+['up1']*5+['phone']*4+['clap']*3+['idle']*4; t0=time.time()
NEAR=[(p,)+toMesh(i*13+5,p,1.60+.20*((i*7)%10)/10,.0095 if WID>1300 else .013) for i,p in enumerate(POSE)]; FAR=[toMesh(i*17+400,p,1.70,.026)[0] for i,p in enumerate(('up2','up1','up1','phone','clap','idle','idle','up2','idle','up2'))]; print('people',round(time.time()-t0),flush=True)
CLO=[(.02,.02,.022),(.02,.02,.022),(.03,.03,.035),(.12,.12,.13),(.30,.30,.30),(.22,.02,.02),(.02,.05,.16),(.02,.10,.07),(.25,.13,.03),(.10,.03,.14),(.05,.055,.06)]
def stand(i,x,y,g,yaw=None,s=1.): p,me,e,inf=NEAR[i]; M=T((x,y,HF))@RZ(rnd.uniform(-.28,.28)+math.atan2(x,y)*-.75 if yaw is None else yaw)@Matrix.Scale(s,4); put(me,M,'p',g,rnd.choice(CLO)); put(e,M,'e',g); return M,inf
byPose={p:[i for i,q in enumerate(NEAR) if q[0]==p] for p in set(POSE)}
# ---------- the signs: (across the picture, how far, height of the middle over the hall's floor, wide, high, tilt)
CARD=[mat('card',(.62,.58,.50),.8,obj=True,bump=.0006,scale=60),mat('stick',(.35,.24,.14),.8)]; PAPER=[(.78,.76,.70),(.80,.62,.05),(.78,.10,.32),(.10,.55,.20),(.05,.32,.62),(.78,.76,.70),(.75,.30,.05),(.50,.35,.20),(.78,.76,.70)]
SG=[(-.67,4.75,1.97,1.00,.70),(-.235,4.85,1.90,1.10,.66),(.205,4.75,2.01,.98,.72),(.64,4.85,1.93,1.12,.68),(-.87,6.55,2.36,1.10,.76),(-.455,6.45,2.24,1.18,.74),(-.015,6.60,2.33,1.14,.80),(.425,6.45,2.25,1.20,.72),(.86,6.55,2.35,1.12,.78),(-.655,8.75,2.72,1.20,.82),(-.235,8.60,2.62,1.32,.76),(.20,8.75,2.74,1.18,.84),(.63,8.60,2.63,1.30,.78),(-1.09,4.9,1.95,1.0,.68),(1.07,4.9,1.97,1.0,.68),(1.05,8.8,2.66,1.2,.8),(-1.06,8.8,2.66,1.2,.8)]
ROWY=[4.75,5.35,5.95,6.55,7.25,7.95,8.70]; SIGN=[]; busy=[[] for _ in ROWY]
for i,(u,y,h,w,hh) in enumerate(SG):
    x=u*y/F; r=min(range(len(ROWY)),key=lambda k:abs(ROWY[k]-y)); g=f'row{r}'; yaw=-math.atan2(x,y)*.8+rnd.uniform(-.09,.09); ti=(-.10,.045,-.03,.085,.06,-.085,.025,.07,-.055,-.04,.08,-.07,.05,.05,-.06,.03,-.05)[i]; j=byPose['sign'][i%7]; M=T((x,y,HF+h))@RZ(yaw)@RX(rnd.uniform(-.16,-.05))@RY(ti)
    n=12; bend=lambda a,b:-.030*math.cos(a*3.0)-.012*math.sin(b*4+i); ed=lambda a,b:(.010*N.noise(V((b*1.3,i*3.1,a//n)))*(a in(0,n))*(2*(a==n)-1),.009*N.noise(V((a*.9,i*5.7,b)))*(b in(0,8))); vs=[((a/n-.5)*w+ed(a,b)[0]*(3 if i%4==3 else 1),bend((a/n-.5)*2,b/8-.5),(b/8-.5)*hh+ed(a,b)[1]*(3 if i%4==3 else 1)) for b in range(9) for a in range(n+1)]; o=put(mesh('sign',vs,[(b*13+a,b*13+a+1,b*13+a+14,b*13+a+13) for b in range(8) for a in range(n)],CARD[0],True),M,'sign',g,PAPER[i%9]); q=o.modifiers.new('s','SOLIDIFY'); q.thickness=.006
    grid=[[[round(c,5) for c in pix(M@V(((a/12-.5)*w*.94,bend((a/12-.5)*1.88,b/5-.5)-.005,(.5-b/5)*hh*.90)))] for a in range(13)] for b in range(6)]; SIGN.append(dict(row=r,grid=grid,dark=0,paper=PAPER[i%9],w=w,h=hh,u=round(pix(M@V((0,0,0)))[0],4)))
    s=(h-.02)/1.86/ (1.0) ; per=(h-hh*.28)/1.90*1.0; stand(j,x,y+.26,g,yaw,max(.92,min(1.16,(h-hh*.18)/2.06))); busy[r].append(x)
for r,y in enumerate(ROWY):
    x=-1.32*y/F
    while x<1.32*y/F:
        if all(abs(x-b)>.56 for b in busy[r]):
            tall=[s for s in SG if s[1]>y+.4 and abs(x/y-s[0]/F)<s[3]/2/s[1]+.03]; ps=['idle','idle','clap','low'] if tall else ['up2','up1','phone','clap','up1','up2','idle','phone']; stand(rnd.choice(byPose[rnd.choice(ps)]),x,y+rnd.uniform(-.1,.14),f'row{r}',s=rnd.uniform(.94,1.03) if not tall else rnd.uniform(.90,.98))
        x+=rnd.uniform(.44,.62)
y=9.4; far=0
while y<27:
    x=-1.3*y/F; 
    while x<1.3*y/F: put(rnd.choice(FAR),T((x,y+rnd.uniform(-.2,.2),HF))@RZ(rnd.uniform(-.4,.4))@Matrix.Scale(rnd.uniform(.92,1.08),4),'f','row7' if y<14 else 'row8',rnd.choice(CLO)); x+=rnd.uniform(.44,.72); far+=1
    y+=.62+.012*(y-9)
# ---------- the hall ----------
CON=mat('con',(.05,.05,.055),.8); BLK=mat('blk',(.012,.012,.014),.5); MET=mat('met',(.25,.25,.27),.3); SEAT=mat('seat',(.05,.02,.02),.7)
boxo((-40,40,-6,70,HF-.2,HF),CON); RAD=34.
def ring(r0,r1,z0,z1,m,g='bg',n=90,a0=-1.25,a1=1.25,cy=-4.): vs=[(math.sin(a)*r,cy+math.cos(a)*r*1.0,z) for r,z in((r0,z0),(r1,z1)) for a in[lerp(a0,a1,i/n) for i in range(n+1)]]; return put(mesh('ring',vs,[(i,i+1,n+2+i,n+1+i) for i in range(n)],m,True),Matrix(),g=g)
ring(RAD,RAD,HF,HF+2.3,CON)
def tier(r,z,n,dr,dz):
    c=0
    for k in range(n):
        ring(r+k*dr,r+k*dr,z+k*dz-dz,z+k*dz,CON); ring(r+k*dr,r+(k+1)*dr,z+k*dz,z+k*dz,CON); a=-.80
        while a<.80:
            if abs((a*7.0)%1-.5)<.455 and rnd.random()<.93: q=r+k*dr+.45; put(rnd.choice(FAR),T((math.sin(a)*q,-4+math.cos(a)*q,z+k*dz-.05))@RZ(-a+rnd.uniform(-.3,.3)),'f','bg',rnd.choice(CLO)); c+=1
            a+=.60/(r+k*dr)*rnd.uniform(.9,1.25)
    return c
n1=tier(RAD+.3,HF+2.3,9,.85,.46); ZB=HF+2.3+9*.46+1.3; RB=RAD+8.6; ring(RB,RB,ZB-1.0,ZB+1.25,BLK); n2=tier(RB+.3,ZB+.35,11,.85,.58); ring(RB+10,RB+10,ZB+6,ZB+16,CON); print('crowd',far,n1,n2,flush=True)
RIB=dict(r=RB-.05,z0=ZB-.35,z1=ZB+.85,cy=-4.)   # the LED band on the balcony
for yy,zz in((15,6.3),(24,8.3)):   # trusses with their lamps
    for dx,dz in((0,0),(0,.42),(.3,.21)): tube((-24,yy+dx,zz+dz),(24,yy+dx,zz+dz),.03,MET)
    for i in range(80): x=-24+.6*i; tube((x,yy,zz),(x+.3,yy,zz+.42),.015,MET,n=5); tube((x+.3,yy,zz+.42),(x+.6,yy,zz),.015,MET,n=5)
LAMPS=[]
for yy,zz,n in((15,6.3,9),(24,8.3,13)):
    for i in range(n): x=(i-(n-1)/2)*(18 if yy==15 else 26)/(n-1); LAMPS.append([x,yy,zz-.35]); tube((x,yy,zz-.08),(x,yy-.12,zz-.40),.13,BLK,n=16)
# ---------- the stage: its edge, two wedges, the boxes one steps on, a microphone at the side ----------
FLR=mat('floor',(.022,.021,.022),.42,bump=.0015,scale=9); EDGE=3.62
boxo((-30,30,-5,EDGE,SF-.12,SF),FLR,'st'); boxo((-30,30,EDGE-.01,EDGE+.03,SF-.13,SF+.006),MET,'st',.004)
for i in range(-9,10): boxo((i*1.22-.004,i*1.22+.004,-5,EDGE-.02,SF,SF+.0012),BLK,'st')
boxo((-30,30,4.12,4.18,HF,HF+1.12),MET,'st')
def wedge(x,yaw):
    vs=[(sx,*p) for sx in(-.34,.34) for p in((-.22,0),(.24,0),(.24,.16),(.02,.40),(-.10,.36))]; q=put(mesh('w',vs,[(0,1,2,3,4)[::-1],(5,6,7,8,9)]+[(i,(i+1)%5,5+(i+1)%5,5+i) for i in range(5)],BLK),T((x,EDGE-.34,SF))@RZ(yaw),g='st'); b=q.modifiers.new('b','BEVEL'); b.width=.012; b.segments=3
wedge(-1.55,.12); wedge(2.75,-.1)
PED={}; PCOL={'back':(.03,.16,.42),'play':(.50,.045,.03),'next':(.03,.16,.42),'like':(.48,.05,.20),'shuffle':(.48,.30,.02),'repeat':(.03,.30,.13),'vol':(.10,.10,.11)}
def pedal(n,x,y,w,d,yaw=0,h=.062):
    M=T((x,y,SF))@RZ(yaw); m=mat('ped_'+n,PCOL[n],.32,spec=.6,bump=.0003,scale=160); vs=[(-w/2,-d/2,0),(w/2,-d/2,0),(w/2,d/2,0),(-w/2,d/2,0),(-w/2,-d/2,h*.72),(w/2,-d/2,h*.72),(w/2,d/2,h*1.15),(-w/2,d/2,h*1.15)]; o=put(mesh('ped',vs,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],m),M,g='st',col=PCOL[n]); b=o.modifiers.new('b','BEVEL'); b.width=.010; b.segments=4
    top=lambda u,v,e=0:M@V(((u-.5)*w,(.5-v)*d,h*lerp(1.15,.72,v)+e)); PED[n]=dict(top=[[round(c,5) for c in top(u,v,.0015)] for u,v in((0,0),(1,0),(1,1),(0,1))])
    if n!='vol':
        c=top(.5,.80); tube(c,c+V((0,-.002,.014)),.021 if w>.2 else .015,MET,'st',24); tube(c+V((0,-.002,.014)),c+V((0,-.003,.030)),.0125 if w>.2 else .009,MET,'st',24); c=top(.5,.12); tube(c,c+V((0,0,.004)),.0085,MET,'st',18); PED[n]['led']=[round(v,5) for v in c+V((0,0,.006))]
    else: c=top(.5,.44); tube(c,c+V((0,-.004,.034)),.066,BLK,'st',48); PED[n]['knob']=[round(v,5) for v in c+V((0,-.004,.0345))]; PED[n]['r']=.066
    for s in(-1,1): tube(M@V((s*w/2,d*.2,h*.5)),M@V((s*(w/2+.045),d*.2,h*.5)),.013,MET,'st',12)
PY=3.17
for n,x,w,yw in(('back',-.62,.25,.05),('play',-.29,.27,-.02),('next',.05,.25,.03),('like',.36,.165,-.05),('shuffle',.585,.165,.04),('repeat',.81,.165,-.03),('vol',1.10,.25,.05)): pedal(n,x,PY+(0 if w>.2 else .02),w,.34 if w>.2 else .29,yw)
def cable(P,r=.0075):
    cu=bpy.data.curves.new('k','CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=4; s=cu.splines.new('NURBS'); s.points.add(len(P)-1); s.use_endpoint_u=True; s.order_u=4
    for q,p in zip(s.points,P): q.co=(*p,1)
    cu.materials.append(BLK); o=bpy.data.objects.new('k',cu); C.objects.link(o); o['g']='st'
xs=[-.62,-.29,.05,.36,.585,.81,1.10]
for a,b,w1,w2 in zip(xs,xs[1:],(.125,.135,.125,.083,.083,.083),(.135,.125,.083,.083,.083,.125)): cable([(a+w1+.04,PY+.06,SF+.032),(a+w1+.075,PY+.10,SF+.012),(b-w2-.075,PY+.10,SF+.012),(b-w2-.04,PY+.06,SF+.032)],.006)
cable([(1.27,PY+.06,SF+.032),(1.45,PY+.02,SF+.01),(1.62,PY+.22,SF+.008),(1.9,PY-.1,SF+.008),(2.3,PY+.15,SF+.008),(3.2,PY-.4,SF+.008)]); cable([(-.80,PY+.06,SF+.032),(-1.0,PY+.0,SF+.01),(-1.25,PY-.15,SF+.008),(-1.1,PY-.5,SF+.008),(-1.9,PY-.4,SF+.008)])
# ---------- light ----------
W_=bpy.data.worlds.new('w'); S.world=W_; W_.use_nodes=True; BG=W_.node_tree.nodes['Background']; BG.inputs[0].default_value=(.10,.10,1,1) if GREY else (.5,.5,.6,1); BG.inputs[1].default_value=.012
def spot(p,to,e,col,size=70,soft=.15): L=bpy.data.lights.new('l','SPOT'); L.energy=e; L.color=col; L.spot_size=math.radians(size); L.spot_blend=.6; L.shadow_soft_size=soft; o=bpy.data.objects.new('l',L); o.location=p; o.rotation_euler=(V(to)-V(p)).to_track_quat('-Z','Y').to_euler(); C.objects.link(o); return o
r_,g_,b_=((1,0,0),(0,1,0),(0,0,1)) if MODE!='look' else ((.45,.55,1),(1,.80,.62),(1,.25,.75))
if MODE=='col': BG.inputs[0].default_value=(1,1,1,1); BG.inputs[1].default_value=1
else:
    for x,y,z in LAMPS[::2]: spot((x,y,z),(x*.35,2,HF+1.4),2600 if y<20 else 5200,r_,62)
    for x in(-3.2,0,3.2): spot((x,-2.2,4.6),(x*1.6,8.5,HF+1.7),1500,g_,75,.35)
    for x in(-15,15): spot((x,9,5.2),(x*-.1,8,HF+1.2),9000,b_,70,.3)
    for x in(-26,26): spot((x,6,7),(x*.2,34,2),26000,b_,95,.6)
def show(gs):
    for o in C.objects:
        if o.type in('MESH','CURVE'): o.visible_camera=gs is None or o.get('g') in gs
def shot(n): S.render.filepath=OUT+n; bpy.ops.render.render(write_still=True); print('shot',n,flush=True)
DATA=dict(F=F,pitch=PITCH,sign=SIGN,ped=PED,rib=RIB,lamps=LAMPS,rows=ROWY,floor=HF); json.dump(DATA,open(OUT+'data.json','w'))
if MODE=='look': shot('look')
elif MODE=='data': pass
elif MODE=='col': S.cycles.samples=max(8,SPP//3); [ (show(g),shot('col_'+n)) for n,g in[('bg',['bg']),('st',['st'])]+[(f'row{i}',[f'row{i}']) for i in range(9)] ]
elif MODE=='all': [ (show(g),shot(n)) for n,g in[('bg',['bg']),('st',['st'])]+[(f'row{i}',[f'row{i}']) for i in range(9)] ]
