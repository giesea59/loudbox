# The diving bell from inside: its brass board under the window. Eye at 0, x right, y away, z up, metres.
# bell.py look|lit|col|lever|leverc|wheel|wheelc [spp] [width]   lit: red = the little lamp in the bell, green = what comes in from the sea; lever, wheel: the moving parts, frame by frame
import bpy,sys,os,math,random,json,time
import numpy as np
from mathutils import Vector as V,Matrix,noise as N
ARG=sys.argv[1]; SPP=int(sys.argv[2]) if len(sys.argv)>2 else 24; WID=int(sys.argv[3]) if len(sys.argv)>3 else 1600; OUT=os.environ.get('OUTD','/home/user/lab/ds2/out/'); t0=time.time()
PART=ARG.rstrip('c') if ARG in('lever','leverc','wheel','wheelc') else ''; MODE='look' if ARG=='look' else 'col' if ARG=='col' or PART and ARG.endswith('c') else 'lit'
F=.5/math.tan(math.radians(23)); AS=2.4; HV=.45
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; C=S.collection; S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=SPP; S.cycles.use_denoising=MODE!='col'; S.cycles.max_bounces=5; S.cycles.diffuse_bounces=2; S.cycles.glossy_bounces=4; S.cycles.sample_clamp_indirect=4; S.view_settings.view_transform='Standard'; S.render.image_settings.file_format='OPEN_EXR'; S.render.image_settings.color_mode='RGBA'; S.render.image_settings.color_depth='16'; S.render.film_transparent=True
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); C.objects.link(co); S.camera=co; cam.sensor_fit='HORIZONTAL'; cam.sensor_width=36; cam.lens=36*F/AS; cam.shift_y=(HV-.5)/AS; cam.clip_start=.05; cam.clip_end=60; co.rotation_euler=(math.pi/2,0,0)
S.render.resolution_x=WID; S.render.resolution_y=round(WID/AS/2)*2
exec(open('/home/user/lab/common/bl.py').read())
def sock(n,l):
    def noi(tc,sc,det=8,mp=None,rough=.55):
        q=n.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value=sc; q.inputs['Detail'].default_value=det; q.inputs['Roughness'].default_value=rough
        if mp: g=n.new('ShaderNodeMapping'); g.inputs['Scale'].default_value=mp; l.new(tc,g.inputs[0]); l.new(g.outputs[0],q.inputs[0])
        else: l.new(tc,q.inputs[0])
        return q.outputs[0]
    def rng(x,a,b,c=0,d=1): q=n.new('ShaderNodeMapRange'); q.interpolation_type='SMOOTHSTEP'; [q.inputs[k+1].__setattr__('default_value',v) for k,v in enumerate((a,b,c,d))]; l.new(x,q.inputs[0]); return q.outputs[0]
    def mth(op,a,b): q=n.new('ShaderNodeMath'); q.operation=op; q.use_clamp=True; [l.new(v,q.inputs[k]) if not isinstance(v,(int,float)) else q.inputs[k].__setattr__('default_value',v) for k,v in enumerate((a,b))]; return q.outputs[0]
    def mix(f,a,bb,t='MIX'): q=n.new('ShaderNodeMixRGB'); q.blend_type=t; l.new(f,q.inputs[0]) if not isinstance(f,(int,float)) else q.inputs[0].__setattr__('default_value',f); [l.new(v,q.inputs[k+1]) if not isinstance(v,tuple) else q.inputs[k+1].__setattr__('default_value',(*v,1)) for k,v in enumerate((a,bb))]; return q.outputs[0]
    return noi,rng,mth,mix
def metal(name,c,old,green=None,rough=.24,wear=1.,metal=1.,brushed=None,paint=None):   # polished where hands go, dark in the corners, a little green where the damp sits; paint: an enamel over it that chips at the edges
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']; noi,rng,mth,mix=sock(n,l); ge=n.new('ShaderNodeNewGeometry'); tc=n.new('ShaderNodeTexCoord').outputs['Object']
    def dotn(r,inv=0): bv=n.new('ShaderNodeBevel'); bv.samples=6; bv.inputs[0].default_value=r; dt=n.new('ShaderNodeVectorMath'); dt.operation='DOT_PRODUCT'; l.new(bv.outputs[0],dt.inputs[0]); l.new(ge.outputs['Normal'],dt.inputs[1]); return dt.outputs['Value']
    ao=n.new('ShaderNodeAmbientOcclusion'); ao.samples=8; ao.inputs['Distance'].default_value=.018; occ=rng(ao.outputs['AO'],.35,.92); edge=rng(dotn(.0035),.995,.86)
    tar=mth('MAXIMUM',rng(mth('ADD',noi(tc,26,10),mth('MULTIPLY',mth('SUBTRACT',1.,occ),.42)),.52,.74),mth('MULTIPLY',rng(noi(tc,7,8),.48,.70),.55)); tar=mth('MULTIPLY',tar,mth('SUBTRACT',1.,mth('MULTIPLY',edge,.8*wear)))
    col=mix(tar,c,old)
    if green: g=mth('MULTIPLY',rng(noi(tc,15,10),.56,.68),mth('SUBTRACT',1.,occ)); g=mth('MAXIMUM',g,mth('MULTIPLY',rng(noi(tc,38,6),.70,.76),.5)); col=mix(g,col,green)
    met=metal; ro=mix(tar,(rough,)*3,(min(.85,rough+.34),)*3)
    if paint: ch=rng(mth('ADD',mth('MULTIPLY',edge,.32*wear),noi(tc,60,10)),.66,.70); pc=mix(rng(noi(tc,9,8),.35,.75,0,.8),paint,tuple(k*.45 for k in paint)); col=mix(ch,pc,col); ro=mix(ch,(.42,)*3,ro); mv=n.new('ShaderNodeMath'); mv.operation='MULTIPLY'; l.new(ch,mv.inputs[0]); mv.inputs[1].default_value=metal; l.new(mv.outputs[0],b.inputs['Metallic'])
    else: b.inputs['Metallic'].default_value=metal
    d=n.new('ShaderNodeSeparateColor'); d.mode='HSV'; l.new(col,d.inputs[0])
    if HUE: k=n.new('ShaderNodeCombineColor'); k.mode='HSV'; l.new(d.outputs[0],k.inputs[0]); l.new(d.outputs[1],k.inputs[1]); k.inputs[2].default_value=1; e=n.new('ShaderNodeEmission'); o=[q for q in n if q.type=='OUTPUT_MATERIAL'][0]; l.new(k.outputs[0],e.inputs[0]); l.new(e.outputs[0],o.inputs[0]); return m
    l.new(d.outputs[2] if GREY else col,b.inputs['Base Color']); l.new(ro,b.inputs['Roughness'])
    u=n.new('ShaderNodeBump'); u.inputs['Distance'].default_value=.0006; l.new(noi(tc,55,6),u.inputs['Height']); u2=n.new('ShaderNodeBump'); u2.inputs['Distance'].default_value=.0018; l.new(noi(tc,9,2),u2.inputs['Height']); l.new(u2.outputs[0],u.inputs['Normal']); w=n.new('ShaderNodeBump'); w.inputs['Distance'].default_value=.00025; l.new(noi(tc,1.,2,brushed or (900,60,60)),w.inputs['Height']); l.new(u.outputs[0],w.inputs['Normal']); l.new(w.outputs[0],b.inputs['Normal']); return m
BRS=metal('brs',(.80,.56,.22),(.22,.13,.055),(.10,.24,.18)); BRD=metal('brd',(.52,.35,.14),(.12,.075,.035),(.08,.20,.15),.34); STE=metal('ste',(.36,.36,.35),(.12,.085,.06),None,.38); PNT=metal('pnt',(.42,.40,.36),(.16,.10,.06),None,.35,1.3,1.,None,(.050,.105,.100)); ENA=mat('ena',(.80,.76,.64),.30,spec=.5); INKB=mat('inkb',(.020,.018,.016),.5); REDE=mat('rede',(.45,.035,.02),.3); BLK=mat('blk',(.010,.010,.011),.6); PAP=mat('pap',(.86,.86,.86),.9); WOOD=mat('wood',(.20,.075,.028),.32,spec=.5,bump=.0004,scale=60); RUB=mat('rub',(.022,.021,.020),.55); JEW=mat('jew',(.05,.05,.05),.08,spec=.8)
def words(t,M,size,m,font='/usr/share/fonts/X11/Type1/c0648bt_.pfb',ex=.0004,al='CENTER',sp=1.):
    cu=bpy.data.curves.new('t','FONT'); cu.body=t; cu.font=FNT(font); cu.size=size; cu.align_x=al; cu.align_y='CENTER'; cu.extrude=ex; cu.space_character=sp; cu.materials.append(m); o=bpy.data.objects.new('t',cu); C.objects.link(o); o.matrix_world=M@RX(math.pi/2); o['g']='bg'; return o
_f={}
def FNT(p):
    if p not in _f: _f[p]=bpy.data.fonts.load(p)
    return _f[p]
SER=os.environ.get('SER','/usr/share/fonts/truetype/crosextra/Caladea-Bold.ttf')
# ---------- the board: it leans back a little; places on it: across and up from its middle, towards us ----------
BY=1.02; LEAN=.34; BM=T((0,BY,-.352))@RX(-LEAN); at=lambda x,z,y=0:BM@T((x,-y,z))
def bb(b,m,bev=0,g='bg'): return box(b,m,g,bev,BM)
pix=lambda p:[round(p[0]*F/p[1],5),round(HV-p[2]*F/p[1],5)]; J={}
def lay(n,x0,x1,z0,z1,y=0): J[n]=[pix(at(x,z,y).translation) for x,z in((x0,z1),(x1,z1),(x1,z0),(x0,z0))]
def screw(x,z,y=0,r=.0042,a=None): tube(at(x,z,y).translation,at(x,z,y+.0018).translation,r,BRS,n=18,r2=r*.8); a=rnd.uniform(0,3.1) if a is None else a; box((-r*.8,r*.8,-.0021,-.0015,-.0005,.0005),BLK,'bg',0,at(x,z,y)@RY(a))
def ring(M,r0,r1,d,m,n=96,rd=.3,g='bg'):   # a turned ring, lying in the board: from r0 to r1, d high, edges rounded
    e=min(d,r1-r0)*rd; pr=[(r0,0),(r0,d-e),(r0+e*.3,d-e*.3),(r0+e,d),(r1-e,d),(r1-e*.3,d-e*.3),(r1,d-e),(r1,0)]; vs=[(math.cos(a*2*math.pi/n)*r,-h,math.sin(a*2*math.pi/n)*r) for r,h in pr for a in range(n)]; k=len(pr); return put(mesh(vs,[(j*n+a,j*n+(a+1)%n,j*n+n+(a+1)%n,j*n+n+a)[::-1] for j in range(k-1) for a in range(n)],m,True),M,g)
def disc(M,r,d,m,n=96,g='bg'): return tube(V((0,0,0)),V((0,-d,0)),r,m,g,n,M=M)
LEVER=(-.468,-.004); WHEEL=(.468,-.012); LR=.098
def scene():
    # the plate, in three pieces, with a turned edge; the hull goes on to both sides and up
    bb((-1.6,1.6,.0,.05,-.20,.108),PNT,.004); bb((-1.6,1.6,-.012,.05,.104,.126),BRS,.006); [screw(x*.0745,.115,.012,.0052) for x in range(-20,21)]
    bb((-.352,.352,-.006,.01,-.098,.092),BRD,.004); [screw(x,z,.006) for x in(-.343,.343) for z in(-.089,.083)]
    # the depth rule: every letter there is; the page draws letters and pointer
    bb((-.243,.243,-.010,.01,.050,.084),BRS,.003); bb((-.238,.238,-.0112,.0,.0545,.0795),ENA); lay('rule',-.238,.238,.0545,.0795,.0114)
    for s in(-1,1):   # a knob each side: on and back
        x=s*.263; ring(at(x,.067,.006),.0135,.0175,.004,BRS); disc(at(x,.067,.006),.0125,.011,BRS,48); o=put(mesh([(-.0050*s,-.0114,.0062),(.0062*s,-.0114,0),(-.0050*s,-.0114,-.0062)],[(0,1,2),(2,1,0)],INKB),at(x,.067,.006)); lay('on' if s>0 else 'back_',x-.017,x+.017,.050,.084,.012)
    # the recorder: paper behind glass
    x0,x1,z0,z1=-.338,.205,-.090,.040; bb((x0,x1,-.016,.01,z0,z1),BRS,.005); bb((x0+.010,x1-.010,-.0165,-.004,z0+.010,z1-.010),BLK,.002); w=.02
    put(mesh([(x0+.010+(x1-x0-.020)*i/40,-.0168-.0020*math.sin(math.pi*j/6)*0+.0025*(abs(i/20-1)**24),z0+.010+(z1-z0-.020)*j/6) for j in range(7) for i in range(41)],[(j*41+i,j*41+i+1,j*41+42+i,j*41+41+i) for j in range(6) for i in range(40)],PAP,True),BM); lay('paper',x0+.010,x1-.010,z0+.010,z1-.010,.0169)
    [tube(at(x,z0+.004,.013).translation,at(x,z1-.004,.013).translation,.0075,BRD,n=24) for x in(x0+.0085,x1-.0085)]; [bb((x0+.002,x1-.002,-.0205,-.012,z-.004,z+.004),BRS,.002) for z in(z0+.008,z1-.008)]; [screw(x,z,.0205,.003) for x in(x0+.03,x1-.03,(x0+x1)/2) for z in(z0+.008,z1-.008)]
    # like, shuffle, repeat: small lamps with their names, and a button before each
    for i,(n,t) in enumerate((('like','LIKE'),('shuffle','SHUFFLE'),('repeat','REPEAT'))):
        z=.020-i*.0445; bb((.216,.340,-.009,.01,z-.019,z+.019),BRS,.003); disc(at(.236,z,.009),.0125,.0035,BRD,40); ring(at(.236,z,.009),.0095,.0135,.0060,BRS,48); disc(at(.236,z,.009),.0092,.0050,JEW,40); words(t,at(.293,z,.0094),.0135,INKB,SER,sp=1.06); lay(n,.216,.340,z-.019,z+.019,.0095); lay(n+'J',.226,.246,z-.010,z+.010,.014)
    # search and menu, on plates of their own
    for n,t,x in(('find','FIND',-.313),('menu','MENU',.313)): bb((x-.029,x+.029,-.0095,.01,.050,.084),BRS,.003); words(t,at(x,.0665,.0098),.0150,INKB,SER,sp=1.06); lay(n,x-.029,x+.029,.050,.084,.0100)
    # the telegraph
    x,z=LEVER; ring(at(x,z),LR-.004,LR+.012,.024,BRS,128); disc(at(x,z),LR,.012,BRD,96); disc(at(x,z,.012),LR-.006,.0012,ENA,96); LA=[]
    for i,t in enumerate(('BACK','STOP','PLAY','NEXT')):
        a=(-57+38*i)*math.pi/180; LA.append(a); q=.071; words(t,at(x+math.sin(a)*q,z+math.cos(a)*q-.004,.0134)@RY(a),.0145,REDE if i==1 else INKB,SER,sp=1.02); lay(t.lower() if t!='STOP' else 'stop',x+math.sin(a)*q-.022,x+math.sin(a)*q+.022,z+math.cos(a)*q-.026,z+math.cos(a)*q+.022,.014)
        if i<3: b=a+19*math.pi/180; box((-.0008,.0008,-.0135,-.0125,.030,.092),INKB,'bg',0,at(x,z)@RY(b))
    b0=(-57-19)*math.pi/180; [box((-.0008,.0008,-.0135,-.0125,.030,.092),INKB,'bg',0,at(x,z)@RY(s*b0)) for s in(-1,1)]; words('ORDERS',at(x,z-.040,.0134),.0125,INKB,SER,sp=1.2); words('TO THE BAND',at(x,z-.054,.0134),.0070,INKB,SER,sp=1.1); ring(at(x,z,.012),.026,.0285,.0016,INKB); [screw(x+math.cos(k*math.pi/4+.39)*(LR+.0045),z+math.sin(k*math.pi/4+.39)*(LR+.0045),.024,.0030) for k in range(8)]; J['lever']=dict(c=pix(at(x,z,.03).translation),a=[round(k,4) for k in LA])
    lay('tele',x-LR-.012,x+LR+.012,z-LR-.012,z+LR+.012,.012)
    # the valve: how loud; its stem comes out of a flange
    x,z=WHEEL; ring(at(x,z),.030,.052,.010,BRS); disc(at(x,z),.031,.016,BRD); [tube(at(x+math.cos(k*math.pi/3)*.041,z+math.sin(k*math.pi/3)*.041,.010).translation,at(x+math.cos(k*math.pi/3)*.041,z+math.sin(k*math.pi/3)*.041,.017).translation,.0062,BRS,n=6) for k in range(6)]; tube(at(x,z,.0).translation,at(x,z,.045).translation,.010,STE,n=30); ring(at(x,z),LR-.012,LR+.004,.004,BRD,128)
    J['vol']=dict(c=pix(at(x,z,.004).translation),r=round((LR-.004)*F/at(x,z,.004).translation.y,5)); lay('valve',x-LR-.004,x+LR+.004,z-LR-.004,z+LR+.004,.02); words('VOLUME',at(x,z-LR+.004-.010,.0046) if 0 else at(x,z+.0,.0),.001,INKB,SER)
    # pipes along the lower edge and hull to both sides
    for z,r,m in((-.128,.013,BRD),(-.160,.018,PNT)): tube(at(-1.6,z,.016).translation,at(1.6,z,.016).translation,r,m,n=28); [ring(at(x,z,.016)@RZ(math.pi/2),r,r+.006,.012,BRS,36) for x in(-1.1,-.72,-.40,.40,.72,1.1)]
    for s in(-1,1):   # left and right of all this, for wide windows: a gauge and a cage lamp's fixings
        X=s*.80; ring(at(X,.0),.060,.078,.022,BRS,96); disc(at(X,.0),.062,.010,ENA); [box((-.0007,.0007,-.0112,-.010,.047,.056),INKB,'bg',0,at(X,.0)@RY((k-10)*.24)) for k in range(21)]; box((-.0012,.0012,-.016,-.014,-.012,.046),REDE,'bg',0,at(X,.0)@RY(-.9 if s<0 else .5)); disc(at(X,.0,.010),.006,.008,BRS,24); words('AIR' if s<0 else 'DEPTH',at(X,-.030,.0104),.013,INKB,SER); [screw(X+q,w_,.0,.006) for q in(-.10,.10) for w_ in(-.07,.07)]; bb((s*.60-.006,s*.60+.006,-.010,.0,-.10,.104),BRS,.003)
    # the window's frame: a heavy arch over us
    n=90; pr=[(0,0),(-.010,.004),(-.016,.016),(-.012,.030),(0,.036),(.10,.050),(.30,.050)]; vs=[]
    for i in range(n+1):
        a=(i/n-.5)*2*1.0; R=1.75; x=math.sin(a)*R; z=-1.38+math.cos(a)*R; d=V((math.sin(a),0,math.cos(a)))
        for u,h in pr: p=V((x,BY-.02,z))+d*u; vs.append((p.x,p.y-h,p.z))
    k=len(pr); put(mesh(vs,[(i*k+j,i*k+j+1,i*k+k+j+1,i*k+k+j) for i in range(n) for j in range(k-1)],BRD,True))
    for i in range(41): a=(i/40-.5)*1.9; R=1.75+.055; p=V((math.sin(a)*R,BY-.066,-1.38+math.cos(a)*R)); tube(p,p-V((0,.010,0)),.0105,BRS,n=6 if 0 else 24,r2=.0075)
def lever(a):   # it stands out from the dial: an arm from the middle, a grip at its end
    x,z=LEVER; M=at(x,z,.026)@RY(a); disc(M,.0215,.014,BRS,60); ring(M,.0125,.0175,.0175,BRD,48); disc(M,.0085,.020,BRS,6); vs=[]; n=16
    for j in range(13):
        u=j/12; h=.010+.100*u; w=.0088-.0036*math.sin(u*math.pi)**.7*1-.0012*u; y=-.007-.024*u**1.6
        vs+=[(math.cos(q*2*math.pi/n)*w,y+math.sin(q*2*math.pi/n)*w*.55,h) for q in range(n)]
    put(mesh(vs,[(j*n+q,j*n+(q+1)%n,j*n+n+(q+1)%n,j*n+n+q) for j in range(12) for q in range(n)],BRS,True),M)
    pr=((0,.0075),(.004,.0105),(.008,.0085),(.016,.0125),(.030,.0150),(.044,.0135),(.052,.0090),(.056,.0050),(.057,0)); m=28; vs=[(math.cos(q*2*math.pi/m)*r,-.034-h*.30+math.sin(q*2*math.pi/m)*r,.108+h*.94) for h,r in pr for q in range(m)]; k=len(pr); put(mesh(vs,[(j*m+q,j*m+(q+1)%m,j*m+m+(q+1)%m,j*m+m+q) for j in range(k-1) for q in range(m)],WOOD,True),M)
    put(mesh([(0,-.0012+.0,.022),(-.006,-.0012,.010),(.006,-.0012,.010)],[(0,1,2)],REDE),M)
def wheel(a):   # five spokes, a rim with bumps for wet hands
    x,z=WHEEL; M=at(x,z,.046)@RY(a); n=160; m=16; R=LR-.013; vs=[]
    for i in range(n):
        q=i*2*math.pi/n; bump=.0016*max(0,math.cos(q*15))**.5; r=.0105+bump
        vs+=[((R+math.cos(p*2*math.pi/m)*r)*math.cos(q),-.012-math.sin(p*2*math.pi/m)*r,(R+math.cos(p*2*math.pi/m)*r)*math.sin(q)) for p in range(m)]
    put(mesh(vs,[(i*m+p,((i+1)%n)*m+p,((i+1)%n)*m+(p+1)%m,i*m+(p+1)%m) for i in range(n) for p in range(m)],PNT if 0 else REDW,True),M)
    for k in range(5):
        q=k*2*math.pi/5+math.pi/2; d=V((math.cos(q),0,math.sin(q))); s=V((-math.sin(q),0,math.cos(q))); vs=[]
        for j in range(9): u=j/8; w=.0095-.0035*math.sin(u*math.pi); p=d*(.012+(R-.012)*u)+V((0,-.004-.008*u,0)); vs+=[tuple(p+s*math.cos(c*math.pi/6)*w+V((0,-math.sin(c*math.pi/6)*w*.6,0))) for c in range(12)]
        put(mesh(vs,[(j*12+c,j*12+(c+1)%12,j*12+12+(c+1)%12,j*12+12+c) for j in range(8) for c in range(12)],REDW,True),M)
    disc(M,.021,.012,REDW,60); disc(M@T((0,-.012,0)),.0095,.007,BRS,6); disc(M@T((0,-.019,0)),.005,.003,STE,24)
REDW=metal('redw',(.60,.42,.18),(.20,.12,.06),None,.30,1.5,1.,None,(.34,.030,.018))
scene()
# ---------- light: a small caged lamp above on the right, and the sea's own through the window ----------
W_=bpy.data.worlds.new('w'); S.world=W_; W_.use_nodes=True; BG=W_.node_tree.nodes['Background']; BG.inputs[0].default_value=(1,1,1,1) if MODE!='look' else (.6,.7,.8,1); BG.inputs[1].default_value=.0
LK=MODE=='look'; WA=(1,.62,.28) if LK else (1,0,0); CO=(.25,.75,1.) if LK else (0,1,0)
def area(p,to,e,col,sx,sy): L=bpy.data.lights.new('l','AREA'); L.shape='RECTANGLE'; L.size=sx; L.size_y=sy; L.energy=e; L.color=col; o=bpy.data.objects.new('l',L); o.location=p; o.rotation_euler=(V(to)-V(p)).to_track_quat('-Z','Y').to_euler(); C.objects.link(o); return o
def bulb(p,e,col,r=.02): L=bpy.data.lights.new('l','POINT'); L.energy=e; L.color=col; L.shadow_soft_size=r; o=bpy.data.objects.new('l',L); o.location=p; C.objects.link(o)
bulb((.30,.62,.20),5.,WA,.030); area((-.75,.25,.25),(-.2,1.,-.35),1.2,WA,.5,.3); area((0,-.35,.30),(0,1.,-.3),2.2,WA,1.6,.25)
area((0,2.1,.55),(0,1.0,-.30),14.,CO,2.6,1.1)
FR=dict(lever=[-57+3*i for i in range(39)],wheel=[-72/12*i for i in range(12)])
def crop(b): S.render.use_border=True; S.render.use_crop_to_border=True; S.render.border_min_x=b[0]; S.render.border_max_x=b[2]; S.render.border_min_y=1-b[3]; S.render.border_max_y=1-b[1]
q=J['tele']; X=[p[0] for p in q]; Y=[p[1] for p in q]; LB=[min(X)-.012,min(Y)-.075,max(X)+.012,max(Y)-.055]; q=J['valve']; X=[p[0] for p in q]; Y=[p[1] for p in q]; WB=[min(X)-.012,min(Y)-.030,max(X)+.012,max(Y)+.004]
J['levb']=[round(k,5) for k in LB]; J['whb']=[round(k,5) for k in WB]; J['lea']=FR['lever']; json.dump(J,open(OUT+'bell.json','w')); print('ready',len(C.objects),round(time.time()-t0),flush=True)
def shot(n): S.render.filepath=OUT+("bcol" if n=="col" else n); bpy.ops.render.render(write_still=True); print('shot',n,round(time.time()-t0),flush=True)
if ARG=='look': lever(FR['lever'][25]*math.pi/180); wheel(.2)
if PART:
    old=set(C.objects); [setattr(o,'is_holdout',False) or setattr(o,'visible_camera',False) for o in old if o.type!='CAMERA']; B=LB if PART=='lever' else WB; crop([(B[0]+AS/2)/AS,B[1],(B[2]+AS/2)/AS,B[3]])
    for i,a in enumerate(FR[PART]):
        (lever if PART=='lever' else wheel)(a*math.pi/180); new=[o for o in C.objects if o not in old]; shot('%s%02d'%(ARG,i)); [bpy.data.objects.remove(o) for o in new]
else: shot(ARG)
