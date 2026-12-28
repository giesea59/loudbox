# Deep Sea: a sunken temple. x right, y away, z up, metres, the eye at 0, the sea's floor 1.8 under it.
# sea.py look|sky|amb|nor|col|depth|data [spp] [width]    sky: what comes down from the surface; amb: how open every place is; nor: which way it faces, bumps and all; the lamp in your hand is worked out in the page
import bpy,sys,os,math,random,json,time
import numpy as np
from mathutils import Vector as V,Matrix,noise as N
MODE=sys.argv[1]; SPP=int(sys.argv[2]) if len(sys.argv)>2 else 24; WID=int(sys.argv[3]) if len(sys.argv)>3 else 1200; OUT=os.environ.get('OUTD','/home/user/lab/ds/out/'); t0=time.time()
F=.5/math.tan(math.radians(23)); AS=2.4; HV=.52; G0=-1.8
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; C=S.collection; S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=SPP; S.cycles.use_denoising=MODE not in('nor','col','depth'); S.cycles.max_bounces=3; S.cycles.diffuse_bounces=2; S.view_settings.view_transform='Standard'; S.render.image_settings.file_format='OPEN_EXR'; S.render.image_settings.color_mode='RGBA'; S.render.image_settings.color_depth='32' if MODE=='depth' else '16'; S.render.resolution_x=WID; S.render.resolution_y=round(WID/AS/2)*2; S.render.film_transparent=True
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); C.objects.link(co); S.camera=co; cam.sensor_fit='HORIZONTAL'; cam.sensor_width=36; cam.lens=36*F/AS; cam.shift_y=(HV-.5)/AS; cam.clip_start=.1; cam.clip_end=400; co.rotation_euler=(math.pi/2,0,0)
def pix(p): return p[0]*F/p[1],HV-p[2]*F/p[1]
exec(open('/home/user/lab/common/bl.py').read().replace("def mat(","def mat_("))
# ---------- materials: every one can also show which way it faces, or how far it is ----------
def mat(name,cols,rough=.8,bump=.02,scale=3.,fine=.004,algae=.6,wave=None,spec=.3):   # cols: dark, light, what grows on it
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']; out=[q for q in n if q.type=='OUTPUT_MATERIAL'][0]; ge=n.new('ShaderNodeNewGeometry'); tc=ge.outputs['Position']; t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=scale; t.inputs['Detail'].default_value=9; t.inputs['Roughness'].default_value=.6; l.new(tc,t.inputs[0]); r=n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.34; r.color_ramp.elements[1].position=.66; r.color_ramp.elements[0].color=(*cols[0],1); r.color_ramp.elements[1].color=(*cols[1],1); l.new(t.outputs[0],r.inputs[0]); col=r.outputs[0]
    if len(cols)>2 and algae: a=n.new('ShaderNodeTexNoise'); a.inputs['Scale'].default_value=1.7; a.inputs['Detail'].default_value=8; l.new(tc,a.inputs[0]); s=n.new('ShaderNodeSeparateXYZ'); l.new(ge.outputs['Normal'],s.inputs[0]); k=n.new('ShaderNodeMath'); k.operation='MULTIPLY_ADD'; l.new(s.outputs[2],k.inputs[0]); k.inputs[1].default_value=.22; l.new(a.outputs[0],k.inputs[2]); q=n.new('ShaderNodeMapRange'); q.inputs[1].default_value=.50; q.inputs[2].default_value=.66; q.inputs[4].default_value=algae; l.new(k.outputs[0],q.inputs[0]); mx=n.new('ShaderNodeMixRGB'); l.new(q.outputs[0],mx.inputs[0]); l.new(col,mx.inputs[1]); mx.inputs[2].default_value=(*cols[2],1); col=mx.outputs[0]
    v=n.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value=scale*5; l.new(tc,v.inputs[0]); f=n.new('ShaderNodeTexNoise'); f.inputs['Scale'].default_value=scale*9; f.inputs['Detail'].default_value=8; l.new(tc,f.inputs[0]); u0=n.new('ShaderNodeBump'); u0.inputs['Distance'].default_value=bump; l.new(t.outputs[0],u0.inputs['Height']); u1=n.new('ShaderNodeBump'); u1.inputs['Distance'].default_value=fine; l.new(f.outputs[0],u1.inputs['Height']); l.new(u0.outputs[0],u1.inputs['Normal']); u2=n.new('ShaderNodeBump'); u2.inputs['Distance'].default_value=fine*1.2; l.new(v.outputs[0],u2.inputs['Height']); l.new(u1.outputs[0],u2.inputs['Normal']); nor=u2.outputs[0]
    if name in('stone','slab'):
        dv=n.new('ShaderNodeTexNoise'); dv.inputs['Scale'].default_value=2.2; dv.inputs['Detail'].default_value=6; l.new(tc,dv.inputs[0]); mm=n.new('ShaderNodeVectorMath'); mm.operation='MULTIPLY_ADD'; l.new(dv.outputs[1],mm.inputs[0]); mm.inputs[1].default_value=(.55,.55,.55); l.new(tc,mm.inputs[2]); vc=n.new('ShaderNodeTexVoronoi'); vc.feature='DISTANCE_TO_EDGE'; vc.inputs['Scale'].default_value=1.15 if name=='stone' else .48; l.new(mm.outputs[0],vc.inputs[0]); fa=n.new('ShaderNodeTexNoise'); fa.inputs['Scale'].default_value=1.1; fa.inputs['Detail'].default_value=2; l.new(tc,fa.inputs[0]); fr=n.new('ShaderNodeMapRange'); fr.inputs[1].default_value=.44; fr.inputs[2].default_value=.60; fr.inputs[4].default_value=.05; l.new(fa.outputs[0],fr.inputs[0]); ad=n.new('ShaderNodeMath'); l.new(vc.outputs[0],ad.inputs[0]); l.new(fr.outputs[0],ad.inputs[1]); cr=n.new('ShaderNodeMapRange'); cr.inputs[1].default_value=0; cr.inputs[2].default_value=.022 if name=='stone' else .010; l.new(ad.outputs[0],cr.inputs[0]); u3=n.new('ShaderNodeBump'); u3.inputs['Distance'].default_value=.02; l.new(cr.outputs[0],u3.inputs['Height']); l.new(nor,u3.inputs['Normal']); nor=u3.outputs[0]; dk=n.new('ShaderNodeMixRGB'); dk.blend_type='MULTIPLY'; dk.inputs[0].default_value=1; q=n.new('ShaderNodeMapRange'); q.inputs[3].default_value=.45 if name=='stone' else .62; l.new(cr.outputs[0],q.inputs[0]); l.new(col,dk.inputs[1]); l.new(q.outputs[0],dk.inputs[2]); big=n.new('ShaderNodeTexNoise'); big.inputs['Scale'].default_value=.9; big.inputs['Detail'].default_value=3; l.new(tc,big.inputs[0]); br=n.new('ShaderNodeMapRange'); br.inputs[1].default_value=.35; br.inputs[2].default_value=.65; br.inputs[3].default_value=.62; br.inputs[4].default_value=1.12; l.new(big.outputs[0],br.inputs[0]); d2=n.new('ShaderNodeMixRGB'); d2.blend_type='MULTIPLY'; d2.inputs[0].default_value=1; l.new(dk.outputs[0],d2.inputs[1]); l.new(br.outputs[0],d2.inputs[2]); col=d2.outputs[0]
    if wave: w=n.new('ShaderNodeTexWave'); w.inputs['Scale'].default_value=wave; w.inputs['Distortion'].default_value=5; w.inputs['Detail'].default_value=3; w.bands_direction='Y'; l.new(tc,w.inputs[0]); u3=n.new('ShaderNodeBump'); u3.inputs['Distance'].default_value=.035; l.new(w.outputs[1],u3.inputs['Height']); l.new(nor,u3.inputs['Normal']); nor=u3.outputs[0]
    b.inputs['Roughness'].default_value=rough; b.inputs['Specular IOR Level'].default_value=spec
    e=n.new('ShaderNodeEmission')
    if MODE=='nor': c=n.new('ShaderNodeVectorMath'); c.operation='MULTIPLY_ADD'; l.new(nor,c.inputs[0]); c.inputs[1].default_value=(.5,.5,.5); c.inputs[2].default_value=(.5,.5,.5); l.new(c.outputs[0],e.inputs[0]); l.new(e.outputs[0],out.inputs[0])
    elif MODE=='depth': s=n.new('ShaderNodeSeparateXYZ'); l.new(tc,s.inputs[0]); l.new(s.outputs[1],e.inputs[0]); l.new(e.outputs[0],out.inputs[0])
    elif MODE=='col': l.new(col,e.inputs[0]); l.new(e.outputs[0],out.inputs[0])
    elif MODE in('sky','amb'): b.inputs['Base Color'].default_value=(.7,.7,.7,1); l.new(nor,b.inputs['Normal'])
    else: l.new(col,b.inputs['Base Color']); l.new(nor,b.inputs['Normal'])
    return m
ST=mat('stone',((.30,.27,.21),(.56,.51,.41),(.10,.17,.08))); SLAB=mat('slab',((.42,.38,.30),(.62,.57,.46),(.16,.21,.11)),bump=.008,scale=2.,fine=.0025,algae=.35); SAND=mat('sand',((.40,.34,.24),(.58,.50,.37)),bump=.03,scale=1.2,fine=.004,algae=0,wave=1.4); CORR=mat('cr',((.55,.06,.03),(.85,.20,.08)),bump=.006,scale=12.,fine=.004,algae=0); CORO=mat('co',((.75,.28,.03),(.95,.55,.12)),bump=.006,scale=12.,fine=.004,algae=0); CORP=mat('cp',((.40,.05,.30),(.72,.22,.55)),bump=.006,scale=12.,fine=.004,algae=0); SPO=mat('sp',((.62,.50,.08),(.88,.78,.25)),bump=.012,scale=16.,fine=.008,algae=0); WEED=mat('weed',((.05,.16,.04),(.16,.32,.08)),bump=.002,scale=6.,algae=0,spec=.4); SHEL=mat('shell',((.50,.38,.32),(.86,.78,.68),(.18,.22,.12)),bump=.006,scale=5.,fine=.004,algae=.45); LIPS=mat('lips',((.10,.05,.32),(.30,.42,.75)),bump=.006,scale=14.,fine=.003,algae=0,spec=.6); WOODM=mat('wood',((.10,.06,.035),(.22,.14,.08),(.08,.13,.06)),bump=.01,scale=5.,algae=.5); BRZ=mat('bronze',((.14,.26,.20),(.36,.30,.14),(.10,.30,.24)),bump=.006,scale=6.,fine=.003,algae=.5,spec=.6)
# ---------- stone: a block that the sea has worked on ----------
def rock(b,m,amp=.02,res=.12,M=Matrix(),seed=0,chip=.05,g='bg'):
    x0,x1,y0,y1,z0,z1=b; dim=(x1-x0,y1-y0,z1-z0); k=[max(2,min(40,int(d/res))) for d in dim]; idx={}; vs=[]; fs=[]; cen=V(((x0+x1)/2,(y0+y1)/2,(z0+z1)/2)); hd=V(dim)/2; rr=min(dim)*.12+.01
    def vert(i,j,q):
        if (i,j,q) not in idx:
            p=V((x0+dim[0]*i/k[0],y0+dim[1]*j/k[1],z0+dim[2]*q/k[2])); d=p-cen; inn=V([max(-h+rr,min(h-rr,c)) for c,h in zip(d,hd)]); o=d-inn; L=o.length
            if L>1e-6: d=inn+o*(rr/max(L,rr) if L>rr else 1.)
            p=cen+d; nn=(d.normalized() if d.length else V((0,0,1))); s=V((seed*7.3,seed*3.1,seed)); e=sum(abs(abs(c)-h)<rr*1.2 for c,h in zip(p-cen,hd)); p=p+N.noise_vector(p*1.7+s)*amp+N.noise_vector(p*6+s)*amp*.45-nn*(chip*max(0,N.noise(p*2.6+s*2)-.05)*(1.6 if e>1 else .25)); idx[(i,j,q)]=len(vs); vs.append(tuple(p))
        return idx[(i,j,q)]
    for a,(u,v,w) in enumerate(((0,1,2),(1,2,0),(2,0,1))):
        for side in(0,k[w]):
            for i in range(k[u]):
                for j in range(k[v]):
                    def P(ii,jj): c=[0,0,0]; c[u]=ii; c[v]=jj; c[w]=side; return vert(*c)
                    f=(P(i,j),P(i+1,j),P(i+1,j+1),P(i,j+1)); fs.append(f if side else f[::-1])
    return put(mesh(vs,fs,m,True),M,g)
def column(x,y,z0,z1,r,seed,top=True,M=Matrix()):
    n=96; k=max(6,int((z1-z0)/.09)); vs=[]
    for j in range(k+1):
        t=j/k; z=z0+(z1-z0)*t; rr=r*(1-.14*t)
        for a in range(n):
            q=a*2*math.pi/n; fl=abs(math.sin(q*10)); d=rr*(1-.060*fl**.6); p=V((x+math.cos(q)*d,y+math.sin(q)*d,z)); s=V((seed*5.,seed*2.,seed)); d2=-.10*max(0,N.noise(p*1.9+s)-.18)-.012*N.noise(p*8+s); p+=V((math.cos(q),math.sin(q),0))*d2
            if not top and j>k-4: p.z+=.35*N.noise(V((math.cos(q)*1.4,math.sin(q)*1.4,seed*3.)))*(j-k+4)/4
            vs.append(tuple(p))
    put(mesh(vs,[(j*n+a,j*n+(a+1)%n,j*n+n+(a+1)%n,j*n+n+a) for j in range(k) for a in range(n)]+[tuple(range(k*n,k*n+n))],ST,True),M)
    if top: rock((x-r*1.45,x+r*1.45,y-r*1.45,y+r*1.45,z1+.12,z1+.30),ST,.012,.07,M,seed); vs=[]; [vs.extend([(x+math.cos(a*math.pi/24)*q,y+math.sin(a*math.pi/24)*q,z) for a in range(48)]) for q,z in((r*.86,z1-.02),(r*.98,z1+.03),(r*1.25,z1+.09),(r*1.36,z1+.13))]; put(mesh(vs,[(j*48+a,j*48+(a+1)%48,j*48+48+(a+1)%48,j*48+48+a) for j in range(3) for a in range(48)],ST,True),M)
    rock((x-r*1.35,x+r*1.35,y-r*1.35,y+r*1.35,z0-.02,z0+.10),ST,.012,.07,M,seed+9)
# ---------- the sea's floor and the steps ----------
nx,ny=170,120; vs=[]
for j in range(ny+1):
    y=2.4+58*(j/ny)**2.2
    for i in range(nx+1): x=(i/nx-.5)*2*(3.2+1.25*y); vs.append((x,y,G0+.10*N.noise(V((x*.5,y*.5,1)))+.05*N.noise(V((x*1.6,y*1.3,4)))+(.35*max(0,abs(x)-4.4)**1.1*.25 if y<9 else 0)))
put(mesh(vs,[(j*(nx+1)+i,j*(nx+1)+i+1,(j+1)*(nx+1)+i+1,(j+1)*(nx+1)+i) for j in range(ny) for i in range(nx)],SAND,True))
STEP=[(6.0,-1.80,-1.45),(6.7,-1.45,-1.10),(7.4,-1.10,-.75)]; PL={}
for q,(y,z0,z1) in enumerate(STEP):
    x=-8.6
    while x<8.6:
        w=rnd.uniform(1.5,2.6); n0=abs(x+w/2)<5.4 and q>0
        if not(abs(x+w/2)>6 and rnd.random()<.25): rock((x+.008,x+w-.008,y,y+1.1,z0-(.3 if q==0 else 0),z1),SLAB if n0 else ST,.006 if n0 else .018,.10,T((0,rnd.uniform(-.015,.015) if n0 else rnd.uniform(-.05,.05),rnd.uniform(-.006,.006))),rnd.random()*50,.025 if n0 else .07)
        x+=w
quad=lambda M,w,h,d: [[round(c,4) for c in M@V((a*w/2,d,b*h/2))] for a,b in((-1,1),(1,1),(1,-1),(-1,-1))]
PL['title']=[[-4.7,7.36,-.80],[4.7,7.36,-.80],[4.7,7.36,-1.05],[-4.7,7.36,-1.05]]; PL['line']=[[-4.7,6.66,-1.19],[4.7,6.66,-1.19],[4.7,6.66,-1.36],[-4.7,6.66,-1.36]]
# ---------- the wall with the names, blocks of one size but none like the other; columns before it ----------
CW,CH=2.30,.945; SIGN=[]; WY=9.05
for r in range(4):
    for c in range(-1,5):
        x=(c-1.5)*(CW+.27); z=2.55-r*(CH+.030); name=r<3 and 0<=c<4
        if r==3: z=2.55-3*(CH+.030)+.20
        if not name and r<3 and (c<0 and r==0 or c>3 and r==0): continue
        ti=rnd.uniform(-.016,.016) if name else rnd.uniform(-.05,.05); y=WY+rnd.uniform(-.09,.06); M=T((x+rnd.uniform(-.015,.015),y,z+rnd.uniform(-.012,.012)))@RY(ti)@RZ(rnd.uniform(-.02,.02)); hh=CH if r<3 else .50; rock((-CW/2,CW/2,0,.62,-hh/2,hh/2),SLAB if name else ST,.006 if name else .02,.075,M,rnd.random()*90,.035 if name else .08)
        if name: SIGN.append(dict(q=quad(M,CW*.95,CH*.90,-.012),line=r))
rock((-6.3,6.3,WY+.40,WY+1.0,-.75,2.9),ST,.05,.16,Matrix(),44,.12)
for c in range(5):   # narrow blocks behind the columns
    x=(c-2)*(CW+.27)
    for r in range(3): rock((x-.20,x+.20,WY+.12,WY+.6,2.55-r*(CH+.030)-CH/2,2.55-r*(CH+.030)+CH/2),ST,.015,.09,Matrix(),rnd.random()*90)
for i,x in enumerate((-2*(CW+.27),-(CW+.27),0,CW+.27,2*(CW+.27))): column(x,8.62,-.75,(3.02,3.02,3.02,3.02,1.7)[i],.20,i+3,i!=4)
for i in range(5):   # what is left of the beam on top
    x=-4.9+i*2.0; i!=3 and rock((x-.98,x+.98,8.3,9.6,3.36,3.78),ST,.022,.09,T((0,0,rnd.uniform(-.01,.01)))@RY(0),rnd.random()*60,.09)
rock((-.9,.9,-.3,.3,-.2,.2),ST,.03,.09,T((5.6,6.4,-1.15))@RZ(.5)@RY(.35),77,.09); rock((-.5,.5,-.3,.3,-.25,.25),ST,.03,.08,T((-5.7,6.0,-1.35))@RZ(-.4)@RY(-.2),78,.09); [rock((-s,s,-s,s,-s*.7,s*.7),ST,.03,.07,T((x,y,G0+s*.4))@RZ(a)@RX(a*.5),80+i,.1) for i,(x,y,s,a) in enumerate(((-4.2,5.2,.26,.4),(-3.6,4.9,.15,1.),(4.4,5.3,.22,.9),(3.9,5.6,.13,.2),(-6.4,5.2,.4,.7),(6.8,5.4,.45,.3),(1.4,5.75,.10,.3),(-1.7,5.7,.12,.8)))]
put(None if 0 else mesh([(0,0,0),(0,0,.001),(0,.001,0)],[(0,1,2)],ST)); 
# a fallen column in front on the left, and one far off
column(0,0,0,2.6,.24,31,False,T((-4.9,5.0,G0+.12))@RZ(.22)@RY(math.pi/2-.05))
# ---------- far away: towers and arches, only shapes ----------
for x,y,w,h in((-19,25,3.,9),(-24.5,28,2.4,12.5),(-29,36,5,16),(18.5,24,2.6,8.5),(25,30,4,13),(32,38,5,17),(-15.5,22,1.6,5),(21,21,1.6,4.5),(-37,40,5,13),(40,42,5,12)):
    rock((x-w/2,x+w/2,y,y+w,G0,G0+h),ST,.25,.7,Matrix(),x,.5); rock((x-w/2-.3,x+w/2+.3,y-.3,y+w+.3,G0+h*.62,G0+h*.66),ST,.12,.5,Matrix(),x+1,.3)
for x,y in((12.6,17),(16.,17),(-13.5,18),(-17.,18)): column(x,y,G0,4.4,.42,x+y,x!=-17.)
rock((11.9,16.7,16.4,17.6,4.8,5.6),ST,.06,.25,Matrix(),12,.2)
# ---------- what plays: a giant clam, open; its lower half stays, the page moves nothing, the pearl shines ----------
def shellhalf(M,w,up,m,lip):   # ribs that end in waves
    nu,nv=90,34; vs=[]
    for j in range(nv+1):
        v=j/nv
        for i in range(nu+1):
            a=(i/nu-.5)*2.7; rib=math.cos(a*4.6*math.pi/1.35); R=w*(.10+.90*v)*(1+.07*rib*v**2); x=math.sin(a)*R*.62*1.05; d=(1-math.cos(a)*R/w*.80); z=up*(.34*w*math.sin(math.pi*min(1,v*.93))**.75*(1-.35*abs(a)/1.35)+.045*w*rib*v**1.5); vs.append((x,-R*math.cos(a)*.60+w*.22,z*-1))
    fs=[(j*(nu+1)+i,j*(nu+1)+i+1,(j+1)*(nu+1)+i+1,(j+1)*(nu+1)+i) for j in range(nv) for i in range(nu)]; o=put(mesh(vs,fs,m,True),M); q=o.modifiers.new('s','SOLIDIFY'); q.thickness=.035; q.offset=0; edge=[vs[nv*(nu+1)+i] for i in range(nu+1)]; cu=bpy.data.curves.new('k','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.030; cu.bevel_resolution=3; s=cu.splines.new('POLY'); s.points.add(nu)
    for q,p in zip(s.points,edge): q.co=(p[0]*.95,p[1]*.94+w*.013,p[2]*.9,1)
    cu.materials.append(lip); o=bpy.data.objects.new('k',cu); C.objects.link(o); o.matrix_world=M; o['g']='bg'
CLX,CLY=0.,4.75; M0=T((CLX,CLY+.10,G0+.34))
shellhalf(M0@RX(.10),.92,1,SHEL,LIPS); shellhalf(M0@T((0,.12,.06))@RX(-.92),.92,-1,SHEL,LIPS)
def ball(c,r,m,n=28,M=Matrix()): vs=[(c[0]+r*math.sin(a*math.pi/n)*math.cos(b*math.pi/n),c[1]+r*math.sin(a*math.pi/n)*math.sin(b*math.pi/n),c[2]+r*math.cos(a*math.pi/n)) for a in range(n+1) for b in range(2*n)]; return put(mesh(vs,[(a*2*n+b,a*2*n+n*2+b,a*2*n+n*2+(b+1)%(2*n),a*2*n+(b+1)%(2*n)) for a in range(n) for b in range(2*n)],m,True),M)
PEAR=mat('pearl',((.80,.78,.74),(.92,.90,.86)),rough=.2,bump=0.0,fine=0.0,algae=0,spec=.8); ball((CLX,CLY-.10,G0+.44),.135,PEAR); PL['pearl']=[CLX,CLY-.10,round(G0+.44,3),.135]
# stones with signs cut into them: back and on, like, shuffle, repeat
def marker(n,x,y,w,h,lean,yaw,seed): M=T((x,y,G0+h/2+.02))@RZ(yaw)@RX(-lean); rock((-w/2,w/2,0,.16,-h/2,h/2),SLAB,.007,.045,M,seed,.03); PL[n]=quad(M,w*.90,h*.88,-.010)
marker('back',-.98,4.75,.62,.54,.22,.14,11); marker('next',.98,4.75,.62,.54,.22,-.14,12); marker('like',1.72,4.95,.42,.42,.25,-.20,13); marker('shuffle',2.24,5.02,.42,.42,.25,-.24,14); marker('repeat',2.76,5.08,.42,.42,.25,-.28,15)
# the water gauge: a stone staff with marks
M=T((3.62,5.35,G0))@RZ(-.34)@RY(.02); rock((-.19,.19,0,.20,0,1.75),SLAB,.006,.05,M,21,.03); PL['vol']=[[round(c,4) for c in M@V((a*.165,-.012,b))] for a,b in((-1,1.68),(1,1.68),(1,.22),(-1,.22))]
# ---------- what grows: fans, tubes, brains, weed ----------
def fan(x,y,z,h,m,seed,yaw=0):
    r=random.Random(seed); E=[]
    def grow(p,a,L,w,d):
        q=(p[0]+math.sin(a)*L,p[1]+math.cos(a)*L); E.append((p,q,w))
        if d>0:
            for k in range(2 if r.random()<.86 else 3): grow(q,a+r.uniform(-.62,.62),L*r.uniform(.72,.92),w*.74,d-1)
    for k in range(3): grow((0,0),r.uniform(-.5,.5),h*.24,.020*h/.6,6)
    M=T((x,y,z))@RZ(yaw); [tube((a[0],.05*N.noise(V((a[0]*4,a[1]*4,seed))),a[1]),(b[0],.05*N.noise(V((b[0]*4,b[1]*4,seed))),b[1]),w,m,n=5,r2=w*.8,M=M,caps=False) for a,b,w in E]
def tubes(x,y,z,s,m,seed):
    r=random.Random(seed)
    for i in range(r.randint(5,8)): a=r.uniform(0,6.28); d=r.uniform(.02,.13)*s; h=r.uniform(.18,.50)*s; b=V((x+math.cos(a)*d,y+math.sin(a)*d,z)); t=b+V((math.cos(a)*.08*s,math.sin(a)*.05*s,h)); w=r.uniform(.030,.052)*s; tube(b,t,w*.7,m,n=16,r2=w,caps=False); tube(t,t-(t-b)*.35,w*.78,m,n=16,r2=w*.4)
def brain(x,y,z,r,m,seed): n=40; vs=[]; 
def lump(x,y,z,r,m,seed): n=30; vs=[]; [vs.append(tuple(V((x,y,z))+V((math.sin(a*math.pi/n/1.8)*math.cos(b*math.pi/n),math.sin(a*math.pi/n/1.8)*math.sin(b*math.pi/n),math.cos(a*math.pi/n/1.8)))*r*(1+.16*N.noise(V((a*.21,b*.21,seed)))+.035*math.sin(9*N.noise(V((math.sin(a*.1)*math.cos(b*math.pi/n)*3,math.sin(b*math.pi/n)*3,a*.1+seed)))*3)))) for a in range(n+1) for b in range(2*n)]; put(mesh(vs,[(a*2*n+b,a*2*n+n*2+b,a*2*n+n*2+(b+1)%(2*n),a*2*n+(b+1)%(2*n)) for a in range(n) for b in range(2*n)],m,True))
def weeds(x,y,z,h,seed,k=9):
    r=random.Random(seed); vs=[];fs=[]
    for i in range(k):
        bx,by=x+r.uniform(-.14,.14),y+r.uniform(-.1,.1); L=h*r.uniform(.5,1.1); w=r.uniform(.012,.026); ph=r.uniform(0,6.28); ya=r.uniform(-.6,.6); k0=len(vs)
        for t in range(13): u=t/12; c=V((bx+.16*L*math.sin(u*3.+ph)*u,by+.07*math.cos(u*2.6+ph)*u,z+L*u)); s=V((math.cos(ya+u),math.sin(ya+u),0))*w*(1-u*.75)*(1+.25*math.sin(u*22+ph)); vs+=[tuple(c-s),tuple(c+s)]
        fs+=[(k0+2*t,k0+2*t+1,k0+2*t+3,k0+2*t+2) for t in range(12)]
    put(mesh(vs,fs,WEED,True))
fan(-2.55,5.35,G0-.02,.75,CORR,3,.2); fan(-5.4,5.6,G0,.95,CORP,4,-.2); fan(4.75,5.7,G0,.85,CORO,5,.2); fan(-3.05,7.5,-.74,.42,CORO,8); fan(5.6,8.3,-.74,.8,CORR,9); fan(-5.5,8.2,-.74,.7,CORP,10); fan(-1.25,8.72,3.36+.40,.35,CORR,12)
tubes(-2.1,5.75,G0,1.,SPO,5); tubes(4.35,4.75,G0,.9,SPO,6); tubes(-4.55,7.7,-.76,.8,CORP,7); tubes(3.05,7.65,-.76,.55,SPO,8); tubes(1.35,8.75,3.76,.5,CORO,9)
lump(-3.3,5.35,G0+.02,.22,SPO,3); lump(3.35,4.7,G0,.16,CORO,4); lump(-1.72,5.05,G0,.12,CORP,5); lump(5.3,5.0,G0,.32,CORR,6); lump(-4.9,7.55,-.74,.16,CORR,7); lump(2.6,8.55,3.78,.17,CORP,8); lump(-6.1,6.9,-1.1,.3,CORO,9)
for i,(x,y,z,h) in enumerate(((-2.9,5.0,G0,.6),(-3.9,5.7,G0,.9),(3.05,5.6,G0,.6),(4.1,5.2,G0,.7),(5.9,5.6,G0,1.2),(-6.2,5.6,G0,1.5),(-1.35,5.55,G0,.35),(1.25,5.6,G0,.3),(-5.0,8.5,-.74,.9),(5.25,8.7,-.74,1.),(-3.2,8.75,3.76,.4),(.1,8.7,3.74,.35),(3.4,7.9,-.74,.4),(-.5,7.95,-.74,.25),(7.2,6.5,G0,1.6),(-7.4,6.8,G0,1.8))): weeds(x,y,z,h,40+i,12 if h>.8 else 8)
# an old anchor, half in the sand on the right, and jars on the left
Mj=T((-3.35,4.45,G0+.12))@RZ(.5)@RY(1.25)
def jar(M,s,m):
    pr=((0,.02),(.05,.03),(.12,.11),(.17,.26),(.17,.40),(.12,.54),(.055,.62),(.050,.72),(.075,.76),(.060,.77),(.040,.70)); n=40; vs=[(math.cos(a*2*math.pi/n)*r*s,math.sin(a*2*math.pi/n)*r*s,z*s) for r,z in pr for a in range(n)]; put(mesh(vs,[(j*n+a,j*n+(a+1)%n,j*n+n+(a+1)%n,j*n+n+a) for j in range(len(pr)-1) for a in range(n)],m,True),M)
    for q in(-1,1): cu=bpy.data.curves.new('k','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.016*s; sp=cu.splines.new('NURBS'); sp.points.add(3); sp.use_endpoint_u=True; [setattr(a,'co',(q*x*s,0,z*s,1)) for a,(x,z) in zip(sp.points,((.055,.68),(.16,.70),(.18,.60),(.13,.50)))]; cu.materials.append(m); o=bpy.data.objects.new('k',cu); o.matrix_world=M; C.objects.link(o)
CLAY=mat('clay',((.32,.14,.07),(.52,.27,.15),(.14,.18,.10)),bump=.006,scale=4.,algae=.4); jar(Mj,1.15,CLAY); jar(T((-3.95,4.7,G0-.05))@RY(.25)@RX(.2),1.1,CLAY); jar(T((-3.0,4.05,G0+.06))@RZ(-1.2)@RY(1.45),.8,CLAY)
# ---------- light ----------
W_=bpy.data.worlds.new('w'); S.world=W_; W_.use_nodes=True; BG=W_.node_tree.nodes['Background']
def sun(d,e,col,ang): L=bpy.data.lights.new('l','SUN'); L.energy=e; L.angle=ang; L.color=col; o=bpy.data.objects.new('l',L); o.rotation_euler=V(d).to_track_quat('-Z','Y').to_euler(); C.objects.link(o)
BG.inputs[0].default_value=(.25,.55,.80,1) if MODE=='look' else (1,1,1,1); BG.inputs[1].default_value=dict(look=.25,amb=1.).get(MODE,0)
if MODE in('look','sky'): sun((.28,.55,-1),3. if MODE=='look' else 3.14,(.5,.85,1.) if MODE=='look' else (1,1,1),.10)
json.dump(dict(sign=SIGN,panel=PL,ground=G0,hv=HV),open(OUT+'data.json','w')); print('ready',len(C.objects),round(time.time()-t0),flush=True)
if MODE!='data': S.render.filepath=OUT+MODE; bpy.ops.render.render(write_still=True); print('shot',MODE,round(time.time()-t0),flush=True)
