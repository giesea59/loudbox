# Koi Pond: everything the pond is made of, seen from above. pads | koi | lotus | bed | rim | deck | bits   (x right, y up the window, z toward the eye)
import bpy,bmesh,math,random,sys,os,numpy as np
from mathutils import Vector as V,Matrix,noise as N
WHAT=sys.argv[1]; SPP=int(sys.argv[2]) if len(sys.argv)>2 else 48; OUT='/home/user/lab/pd/out/'; T=Matrix.Translation; R=Matrix.Rotation
def fresh(w,h,scale,spp=SPP,sky=(.62,.74,.95),sun=3.2,fill=.75,alpha=True):
    global S,C
    bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; C=S.collection; S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=spp; S.cycles.use_denoising=True; S.render.film_transparent=alpha; S.render.resolution_x=w; S.render.resolution_y=h; S.view_settings.view_transform='Standard'; S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'; S.render.image_settings.color_depth='16'
    cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=scale; co=bpy.data.objects.new('c',cam); co.location=(0,0,5); C.objects.link(co); S.camera=co
    W=bpy.data.worlds.new('w'); S.world=W; W.use_nodes=True; b=W.node_tree.nodes['Background']; b.inputs[0].default_value=(*sky,1); b.inputs[1].default_value=fill
    if sun: l=bpy.data.lights.new('sun','SUN'); l.energy=sun; l.angle=math.radians(2.2); l.color=(1,.93,.80); o=bpy.data.objects.new('sun',l); o.rotation_euler=(math.radians(-34),math.radians(-30),0); C.objects.link(o)
def shot(name): S.render.filepath=OUT+name+'.png'; bpy.ops.render.render(write_still=True)
def img(name,a,data=False):   # a: h,w,3|4 in 0..1 (sRGB unless data)
    h,w=a.shape[:2]; im=bpy.data.images.new(name,w,h,float_buffer=False,alpha=True); q=np.ones((h,w,4),np.float32); q[...,:a.shape[2]]=a; im.colorspace_settings.name='Non-Color' if data else 'sRGB'; im.pixels.foreach_set(q[::-1].ravel()); im.pack(); return im
def fb(w,h,sc,seed=0,oc=5,asp=1.):   # soft noise, 0..1
    r=np.random.RandomState(seed); o=np.zeros((h,w)); amp=1; tot=0
    from PIL import Image
    for i in range(oc):
        n=max(2,int(sc*2**i)); g=r.rand(max(2,int(n*h/w*asp))+3,n+3).astype(np.float32); o+=amp*np.asarray(Image.fromarray(g).resize((w,h),3)); tot+=amp; amp*=.55
    o/=tot; return np.clip((o-.5)*1.9+.5,0,1)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); mix=lambda a,b,t:np.asarray(a)*(1-t[...,None])+np.asarray(b)*t[...,None]
def mat(name,rough=.5,col=(.5,.5,.5),im=None,bump=None,bs=.02,bd=1.,sss=0,trans=0,spec=.5,coat=0,alpha=False):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Specular IOR Level'].default_value=spec; b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.08
    if sss: b.inputs['Subsurface Weight'].default_value=sss; b.inputs['Subsurface Radius'].default_value=(.02,.03,.008); b.inputs['Subsurface Scale'].default_value=1
    if im: t=n.new('ShaderNodeTexImage'); t.image=im; l.new(t.outputs[0],b.inputs['Base Color']); (l.new(t.outputs[1],b.inputs['Alpha']) if alpha else 0)
    if bump: t=n.new('ShaderNodeTexImage'); t.image=bump; bu=n.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=bd; bu.inputs['Distance'].default_value=bs; l.new(t.outputs[0],bu.inputs['Height']); l.new(bu.outputs[0],b.inputs['Normal'])
    if trans:   # light comes through
        d=n.new('ShaderNodeBsdfTranslucent'); mx=n.new('ShaderNodeMixShader'); mx.inputs[0].default_value=trans; o=n['Material Output']; l.new(b.outputs[0],mx.inputs[1]); l.new(d.outputs[0],mx.inputs[2]); l.new(mx.outputs[0],o.inputs[0]); src=b.inputs['Base Color'].links[0].from_socket if im else None
        if src: l.new(src,d.inputs[0])
        else: d.inputs[0].default_value=(*col,1)
    return m
def grid(name,nu,nv,f,m,uv=lambda u,v:(u,v),smooth=True,closed=False):   # a sheet: f(u,v)->xyz
    vs=[f(i/(nu),j/(nv)) for j in range(nv+1) for i in range(nu+1)]; fs=[(j*(nu+1)+i,j*(nu+1)+i+1,(j+1)*(nu+1)+i+1,(j+1)*(nu+1)+i) for j in range(nv) for i in range(nu)]; me=bpy.data.meshes.new(name); me.from_pydata(vs,[],fs); l=me.uv_layers.new(name='u').data
    for p in me.polygons:
        p.use_smooth=smooth
        for k in p.loop_indices: q=me.loops[k].vertex_index; l[k].uv=uv((q%(nu+1))/nu,(q//(nu+1))/nv)
    o=bpy.data.objects.new(name,me); C.objects.link(o); me.materials.append(m); return o
def ico(name,sub,m,f=None):
    me=bpy.data.meshes.new(name); b=bmesh.new(); bmesh.ops.create_icosphere(b,subdivisions=sub,radius=1)
    if f:
        for v in b.verts: v.co=f(v.co.copy())
    b.to_mesh(me); b.free(); [setattr(p,'use_smooth',True) for p in me.polygons]; me.materials.append(m); return me
def put(me,M,name='o'): o=bpy.data.objects.new(name,me); o.matrix_world=M; C.objects.link(o); return o

# ---------- lily pads ----------
def padpic(k,n=1024):
    r=np.random.RandomState(40+k); yy,xx=np.mgrid[0:n,0:n]; x=(xx+.5)/n*2-1; y=1-(yy+.5)/n*2; rad=np.hypot(x,y); th=np.arctan2(y,x); wob=fb(n,n,5,k)-.5
    base=mix((.19,.35,.11),(.30,.47,.15),fb(n,n,3,10+k)); base=mix(base,(.13,.27,.09),.26*ss(.45,.8,fb(n,n,9,20+k))); base=mix(base,(.52,.56,.20),.28*ss(.60,.9,fb(n,n,2.4,30+k)))
    hgt=fb(n,n,40,k+3)*.10+fb(n,n,12,k+4)*.25; nv=19+k%4; a0=r.rand()*6; vein=np.zeros((n,n))
    for i in range(nv):
        a=a0+i*math.tau/nv+(r.rand()-.5)*.10; sp=(r.rand()-.5)*.16
        for s,(r0,r1,bend) in enumerate(((0.,.62,0.),(.50,.97,.085),(.50,.97,-.085),(.74,.99,.15),(.74,.99,-.15))):
            aa=a+sp*rad*rad+bend*ss(r0,r1+.1,rad)*1.25+wob*.05; d=np.abs(np.angle(np.exp(1j*(th-aa))))*np.maximum(rad,.02); w=(.011 if s==0 else .007)*(1.05-rad*.65); vein=np.maximum(vein,np.exp(-(d/w)**2)*ss(r0-.03,r0+.05,rad)*(1-ss(r1-.06,r1,rad))*(1 if s<3 else .6))
    base=mix(base,(.55,.68,.32),vein*.62); hgt+=vein*.8; edge=ss(.94,1.,rad+wob*.05); base=mix(base,(.40,.26,.10),edge*.5)
    for _ in range(r.randint(3,9)):   # spots, a bite
        cx,cy=r.uniform(-.8,.8,2); q=r.uniform(.008,.05); d=np.hypot(x-cx,y-cy)+wob*.02; base=mix(base,(.30,.19,.08),(1-ss(q*.6,q,d))*.8); base=mix(base,(.55,.50,.20),(1-ss(q,q*1.8,d))*.35)
    return np.clip(base*(.92+.16*fb(n,n,60,k+7))[...,None],0,1),np.clip(hgt,0,1.5)/1.5
def pads(n=8):
    for k in range(n):
        fresh(640,640,1.10); a,h=padpic(k); m=mat('pad',.34,im=img('a',a),bump=img('h',np.repeat(h[...,None],3,2),True),bs=.012,sss=.0,trans=.16,coat=.25); r=random.Random(k+3); no=(-1.1,-.9,-1.35,-2.1,-1.6,-.6,-2.5,-1.9)[k]; gap=.055+.05*r.random(); lip=.6*r.random(); ph=[r.random()*9 for _ in range(4)]
        def f(u,v):
            open_=gap+.10*r.random()*0; a=no+open_*(1.0+0*v)+(math.tau-2*open_)*u; q=v**.8; rr=q*.5*(1+.018*math.sin(3*a+ph[0])+.012*math.sin(7*a+ph[1])+.006*math.sin(17*a+ph[2])); e=min(1,min(u,1-u)*22); rr*=.90+.10*e**.5
            z=.008*math.sin(2*a+ph[3])*q+.006*math.sin(5*a+ph[0])*q*q+(.012+.030*lip*max(0,math.sin(a+ph[1])))*max(0,(q-.86)/.14)**2+.004; return (rr*math.cos(a),rr*math.sin(a),z)
        o=grid('pad',220,46,f,m); me=o.data; l=me.uv_layers[0].data
        for p in me.polygons:
            for i in p.loop_indices: c=me.vertices[me.loops[i].vertex_index].co; l[i].uv=(c.x+.5,c.y+.5)
        w=mat('drop',.02,(1,1,1)); b=w.node_tree.nodes['Principled BSDF']; b.inputs['Transmission Weight'].default_value=1; b.inputs['IOR'].default_value=1.33
        for _ in range(r.randint(3,10)):   # water that stands on the leaf
            q=.42*math.sqrt(r.random()); t=no+.5+r.random()*(math.tau-1); s=.004+.014*r.random()**2.4; put(ico('d',3,w),T((q*math.cos(t),q*math.sin(t),.010))@Matrix.Diagonal((s,s*(.8+.4*r.random()),s*.55,1)))
        shot(f'pad{k}')
# ---------- koi, seen from above, lying straight: head to the right ----------
KINDS=['kohaku','sanke','showa','ogon','asagi','tancho']
def koipic(kind,seed,w=1536,h=768):   # u along the body (0 tail … 1 nose), v round it (.5 the back)
    yy,xx=np.mgrid[0:h,0:w]; u=(xx+.5)/w; v=(yy+.5)/h; side=np.abs(v-.5)*2; r=np.random.RandomState(seed); n1=fb(w,h,4,seed,3,.9); n2=fb(w,h,6,seed+9,3,.9); white=mix((.93,.90,.85),(.86,.80,.74),fb(w,h,6,seed+1)); red=mix((.90,.25,.04),(.78,.14,.02),fb(w,h,9,seed+2)); ink=mix((.05,.05,.06),(.12,.12,.14),fb(w,h,9,seed+3))
    p=lambda n,t,s=.012:ss(t-s,t+s,n+(.10-.34*side**2))
    if kind=='kohaku': c=mix(white,red,p(n1,.50))
    elif kind=='sanke': c=mix(white,red,p(n1,.53)); c=mix(c,ink,p(n2,.70,.02)*(1-ss(.78,.82,u)))
    elif kind=='showa': c=mix(ink,red,p(n1,.52)); c=mix(c,white,p(n2,.60,.02))
    elif kind=='ogon': c=mix((.93,.66,.20),(.80,.47,.10),fb(w,h,5,seed)); c=mix(c,(.98,.86,.50),(1-side)*ss(.5,1,1-side)*.5)
    elif kind=='asagi': c=mix((.34,.44,.55),(.52,.62,.70),fb(w,h,5,seed)); c=mix(c,(.80,.30,.12),ss(.62,.80,side)); c=mix(c,(.80,.82,.82),ss(.80,.86,u)*.8)
    else: c=white.copy(); d=np.hypot((u-.885)*1.0,(v-.5)*.62)+(n1-.5)*.02; c=mix(c,red,1-ss(.036,.044,d))
    # scales: rows that lie over each other
    sx,sy=62,46; row=np.floor(v*sy); uu=u*sx+(row%2)*.5; cx=uu-np.floor(uu); cy=v*sy-row; d=np.hypot((cx-.95)*1.05,(cy-.5)*1.0); sc=ss(.42,.60,d); body=(1-ss(.76,.80,u)); net=sc*body; c=c*(1-(.30 if kind=='asagi' else .13)*net[...,None]); hgt=(1-sc)*.5*body+.25*(1-body)
    c=mix(c,c*.55,(np.exp(-((u-(.795-.05*side**2))/.0045)**2)*(side<.9)*.8))   # the gill's edge
    return np.clip(c,0,1),np.clip(hgt,0,1)
def koi():
    prof=[(0,.010,.035),(.05,.016,.045),(.14,.031,.075),(.28,.058,.115),(.45,.084,.150),(.62,.096,.160),(.74,.094,.150),(.83,.084,.125),(.90,.069,.094),(.955,.047,.060),(.99,.022,.028),(1.,.003,.004)]
    def at(u):
        for (a,w,h),(b,w2,h2) in zip(prof,prof[1:]):
            if u<=b: t=(u-a)/(b-a); t=t*t*(3-2*t)*.5+t*.5; return w+(w2-w)*t,h+(h2-h)*t
        return .003,.004
    for k,kind in enumerate(KINDS):
        fresh(1280,512,1.25,sun=2.4,fill=.9); a,h=koipic(kind,(11,23,37,5,8,3)[k]); m=mat('koi',.26,im=img('a',a),bump=img('h',np.repeat(h[...,None],3,2),True),bs=.004,sss=.08,coat=.5)
        def f(u,v): w,hh=at(u); q=(v-.5)*math.tau; x=-.36+u*.92; return (x,math.sin(q)*w,math.cos(q)*hh*(.8 if abs(q)>1.57 else 1)*.8)
        grid('body',160,64,f,m)
        ey=mat('eye',.05,(.01,.01,.01),coat=1); iris=mat('iris',.2,(.75,.60,.28))
        for s in(-1,1): x=-.36+.915*.92; w,_=at(.915); put(ico('e',3,iris),T((x,s*w*.86,.030))@Matrix.Diagonal((.014,.010,.014,1))); put(ico('e',3,ey),T((x,s*(w*.86+.004),.033))@Matrix.Diagonal((.0095,.0085,.0095,1)))
        fc={'kohaku':(.92,.86,.80),'sanke':(.90,.86,.82),'showa':(.30,.28,.30),'ogon':(.95,.74,.32),'asagi':(.85,.62,.48),'tancho':(.94,.92,.90)}[kind]
        fw,fh=256,256; yy,xx=np.mgrid[0:fh,0:fw]; fu=(xx+.5)/fw; fv=1-(yy+.5)/fh; ray=.5+.5*np.cos(fu*math.tau*17); e=1-ss(.90,1.,fv+.05*np.cos(fu*math.tau*17)); al=np.clip((.70-.34*fv+.22*ray)*e,0,1); fa=np.dstack([np.repeat((np.asarray(fc)[None,None]*(.80+.25*ray[...,None])),1,2),al]); fm=mat('fin',.3,im=img('f',np.clip(fa,0,1)),trans=.45,alpha=True)
        def fan(x,y,a0,a1,L,lift,sw=0): grid('fan',28,14,lambda u,v:(x+math.cos(a0+(a1-a0)*u)*L*v*(1-.55*abs(u-.25)**1.4),y+math.sin(a0+(a1-a0)*u)*L*v*(1-.55*abs(u-.25)**1.4),-.02+lift*v*v+.008*math.sin(u*9)*v),fm,uv=lambda u,v:(u,v))
        for s in(-1,1): fan(-.36+.735*.92,s*.078,s*1.72,s*2.75,.165,-.010); fan(-.36+.42*.92,s*.066,s*2.1,s*2.85,.095,-.015)
        for s,b in((1,.30),(-1,.26)): grid('tail',22,16,lambda u,v:(-.35-v*(.20+.03*abs(u-.5)*2)*(.72+.56*abs(u-.5)),(u-.5)*(.020+.215*v**1.1)*1.+.0,.02+.02*math.sin(u*7+v*3)),fm,uv=lambda u,v:(u,v)) if s>0 else None
        grid('dorsal',40,8,lambda u,v:(-.36+(.30+.36*u)*.92-.035*v,.012*math.sin(u*8)*v+.018*v,at(.30+.36*u)[1]*.8-.004+.055*v*(1-.6*u)*min(1,u*8+.3)),fm,uv=lambda u,v:(u,v*.9))
        if kind!='x':
            bw=mat('barb',.4,(.8,.7,.55))
            for s in(-1,1):
                cu=bpy.data.curves.new('b','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.0022; sp=cu.splines.new('NURBS'); sp.points.add(3); sp.use_endpoint_u=True
                for q,pp in zip(sp.points,((.545,s*.020,.0),(.556,s*.032,-.004),(.552,s*.046,-.008),(.540,s*.054,-.010))): q.co=(*pp,1)
                o=bpy.data.objects.new('b',cu); C.objects.link(o); cu.materials.append(bw)
        shot('koi'+str(k))
# ---------- the lotus: from the bud to wide open ----------
def lotus(n=16):
    pw,ph=256,512; yy,xx=np.mgrid[0:ph,0:pw]; pu=(xx+.5)/pw; pv=1-(yy+.5)/ph; vein=.5+.5*np.cos((pu-.5)*math.tau*9*(1.2-.5*pv)); c=mix((.97,.93,.86),(.95,.52,.66),ss(.25,1.02,pv)**1.2); c=mix(c,(.86,.28,.48),ss(.84,1.,pv)*.55); c=c*(1-.07*vein[...,None]*ss(.1,.5,pv)[...,None]); pic=np.clip(c,0,1)
    for k in range(n):
        o_=k/(n-1); fresh(448,448,1.06,sun=2.9,fill=.85); r=random.Random(9); pm=mat('petal',.42,im=img('p',pic),trans=.38,spec=.35); cen=mat('cen',.5,(.62,.62,.10)); st=mat('st',.5,(.95,.70,.12))
        for w,(cnt,L,wd,o0,o1,ph0) in enumerate(((9,.47,.165,.10,1.42,0),(9,.45,.165,.06,1.16,.35),(8,.41,.15,.04,.90,.1),(7,.35,.13,.02,.62,.5),(5,.27,.10,.01,.36,.2))):
            op=o0+(o1-o0)*max(0,min(1,(o_*1.35-.07*w)))**1.15
            for i in range(cnt):
                a=ph0+i*math.tau/cnt+r.uniform(-.09,.09); t=op+r.uniform(-.07,.07)*(.3+o_); l=L*r.uniform(.93,1.05); base=.018+.010*(4-w)
                def f(u,v):
                    s=(u-.5)*2; prof=math.sin(min(1,v*1.02)**.72*math.pi)**.75 if v<1 else 0; hw=wd*.5*(prof*.96+.05*(1-v)); cup=.42*(1-.45*o_); y=s*hw; bend=t*(.42+.75*v)-.18*v*v*o_*2; # the way out along the petal, bent
                    n_=10; rr=base; z=0
                    for q in range(int(v*n_)): b=t*(.55+.62*q/n_)-.34*(q/n_)**2*(.4+.6*o_)-(1-o_)*.55*(q/n_)**1.5; rr+=math.sin(b)*l/n_; z+=math.cos(b)*l/n_
                    fr=v*n_-int(v*n_); b=t*(.55+.62*v)-.34*v*v*(.4+.6*o_)-(1-o_)*.55*v**1.5; rr+=math.sin(b)*l/n_*fr; z+=math.cos(b)*l/n_*fr; c2=cup*(s*s)*hw*1.5; rr-=c2*math.cos(b); z+=c2*math.sin(b); return (rr*math.cos(a)-y*math.sin(a),rr*math.sin(a)+y*math.cos(a),z+.02*(4-w))
                grid('p',10,20,f,pm)
        if o_>.25:
            put(ico('c',3,cen,lambda c:V((c.x,c.y,min(c.z,.35)))),T((0,0,.10))@Matrix.Diagonal((.050,.050,.10,1)))
            for i in range(11): q=0 if i==0 else .030; t=i*math.tau/10; put(ico('s',2,mat('sd',.5,(.35,.40,.06))),T((q*math.cos(t),q*math.sin(t),.136))@Matrix.Diagonal((.0055,.0055,.004,1)))
            for i in range(90): t=r.random()*math.tau; q=.058+.045*r.random()*o_; h=.10+.05*r.random(); put(ico('s',1,st),T((q*math.cos(t),q*math.sin(t),h))@R(t,4,'Z')@R(.5,4,'Y')@Matrix.Diagonal((.0045,.0045,.020,1)))
        shot(f'lotus{k:02d}')
# ---------- stones ----------
def stone(name,seed,flat=.62,rough=.16,moss=0,col=None,sub=5):
    r=random.Random(seed); o=V((r.random()*50,r.random()*50,r.random()*50)); ax=(r.uniform(.78,1.2),r.uniform(.78,1.2))
    def f(c): d=1+rough*(N.noise(c*1.1+o)*1.5+N.noise(c*2.6+o)*.55+N.noise(c*6+o)*.18); return V((c.x*d*ax[0],c.y*d*ax[1],c.z*d*flat))
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']; b.inputs['Roughness'].default_value=.55; tc=n.new('ShaderNodeTexCoord'); oi=n.new('ShaderNodeObjectInfo'); add=n.new('ShaderNodeVectorMath'); add.operation='ADD'; l.new(tc.outputs['Object'],add.inputs[0]); mu=n.new('ShaderNodeVectorMath'); mu.operation='SCALE'; mu.inputs[0].default_value=(37,91,53); l.new(oi.outputs['Random'],mu.inputs['Scale']); l.new(mu.outputs[0],add.inputs[1]); t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=2.1; t.inputs['Detail'].default_value=10; t.inputs['Roughness'].default_value=.62; l.new(add.outputs[0],t.inputs[0])
    ramp=n.new('ShaderNodeValToRGB'); e=ramp.color_ramp.elements; e[0].position=0; pal=col or [(.16,.15,.13),(.30,.27,.22),(.10,.11,.11),(.38,.33,.25),(.22,.21,.20),(.27,.18,.12),(.44,.42,.38),(.13,.16,.14)]; e[0].color=(*pal[0],1); e[1].position=(len(pal)-1)/len(pal); e[1].color=(*pal[-1],1)
    for i,p in enumerate(pal[1:-1]): q=e.new((i+1)/len(pal)); q.color=(*p,1)
    ramp.color_ramp.interpolation='CONSTANT'; l.new(oi.outputs['Random'],ramp.inputs[0]); mr=n.new('ShaderNodeMapRange'); mr.inputs[1].default_value=.3; mr.inputs[2].default_value=.7; mr.inputs[3].default_value=.55; mr.inputs[4].default_value=1.45; l.new(t.outputs[0],mr.inputs[0]); mx=n.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1; l.new(ramp.outputs[0],mx.inputs[6]); l.new(mr.outputs[0],mx.inputs[7]); out=mx.outputs[2]
    t2=n.new('ShaderNodeTexNoise'); t2.inputs['Scale'].default_value=26; t2.inputs['Detail'].default_value=6; l.new(add.outputs[0],t2.inputs[0]); sp=n.new('ShaderNodeMapRange'); sp.inputs[1].default_value=.62; sp.inputs[2].default_value=.70; sp.inputs[4].default_value=.35; l.new(t2.outputs[0],sp.inputs[0]); m2=n.new('ShaderNodeMix'); m2.data_type='RGBA'; l.new(sp.outputs[0],m2.inputs[0]); l.new(out,m2.inputs[6]); m2.inputs[7].default_value=(.45,.43,.38,1); out=m2.outputs[2]; bu=n.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=.35; bu.inputs['Distance'].default_value=.05; l.new(t2.outputs[0],bu.inputs['Height']); l.new(bu.outputs[0],b.inputs['Normal'])
    if moss:
        g=n.new('ShaderNodeNewGeometry'); s=n.new('ShaderNodeSeparateXYZ'); l.new(g.outputs['Normal'],s.inputs[0]); a=n.new('ShaderNodeMath'); a.operation='MULTIPLY_ADD'; a.inputs[1].default_value=.55; l.new(s.outputs[2],a.inputs[0]); l.new(t.outputs[0],a.inputs[2]); q=n.new('ShaderNodeMapRange'); q.inputs[1].default_value=1.02-moss*.2; q.inputs[2].default_value=1.12-moss*.2; l.new(a.outputs[0],q.inputs[0]); m3=n.new('ShaderNodeMix'); m3.data_type='RGBA'; l.new(q.outputs[0],m3.inputs[0]); l.new(out,m3.inputs[6]); cr=n.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color=(.035,.075,.012,1); cr.color_ramp.elements[1].color=(.17,.25,.035,1); cr.color_ramp.elements[0].position=.35; cr.color_ramp.elements[1].position=.68; l.new(t2.outputs[0],cr.inputs[0]); l.new(cr.outputs[0],m3.inputs[7]); out=m3.outputs[2]
    l.new(out,b.inputs['Base Color']); return ico(name,sub,m,f)
def bed():
    WM,HM=3.2,1.35; fresh(3072,1296,WM,sun=0,fill=1.05,alpha=False); r=random.Random(4); gm=mat('ground',.9,(.055,.050,.036)); grid('g',2,2,lambda u,v:((u-.5)*3.6,(v-.5)*1.8,-.03),gm); M=[stone(f's{i}',i,.45+.3*r.random(),.12+.10*r.random(),sub=4) for i in range(9)]
    def lay(cnt,lo,hi,z,pw=1.):
        for _ in range(cnt): s=lo+(hi-lo)*r.random()**pw; put(r.choice(M),T(((r.random()-.5)*3.5,(r.random()-.5)*1.65,z+s*.12*r.random()))@R(r.random()*6.3,4,'Z')@R(r.uniform(-.25,.25),4,'X')@Matrix.Scale(s,4))
    lay(2600,.007,.016,-.020); lay(1500,.016,.034,-.018,1.4); lay(330,.034,.070,-.022,1.5); lay(46,.075,.135,-.045,1.6); shot('bed')
def frond(m,L,seed,droop=.5):   # one fern leaf, out along +x
    r=random.Random(seed); vs=[];fs=[]; n=34; w0=L*.26
    for i in range(n):
        t=i/n; x=L*t; z=L*(.34*t-droop*t*t); l=w0*math.sin(math.pi*min(1,(t*.92+.08))**.62)*(1-t*.25)
        for s in(-1,1):
            a=1.12-.30*t; dx,dy=math.cos(a),math.sin(a)*s; wd=L/n*.62; k=len(vs); tip=l*(.95+.1*r.random()); q=6
            for j in range(q+1): h=j/q; ww=wd*(1-h)**.6*(.55+.45*abs(math.cos(h*9))); px,py=x+dx*tip*h,dy*tip*h; zz=z-.10*tip*h*h+.004*math.sin(h*8); vs+=[(px-dy*s*ww*.5*s,py+dx*ww*.5*s*s,zz),(px+dy*s*ww*.5*s,py-dx*ww*.5*s*s,zz+.0015)]
            fs+=[(k+2*j,k+2*j+1,k+2*j+3,k+2*j+2) for j in range(q)]
    me=bpy.data.meshes.new('fr'); me.from_pydata(vs,[],fs); me.materials.append(m); [setattr(p,'use_smooth',True) for p in me.polygons]; return me
def rim(side):
    fresh(1024,2048,1.40,sun=3.0,fill=.8); r=random.Random(21 if side<0 else 34); X=lambda d:side*(.35-d); M=[stone(f'm{i}',60+i,.62,.22,moss=.6+.5*r.random(),sub=6) for i in range(6)]
    y=-.78
    while y<.80:   # the big ones along the edge
        s=.085+.075*r.random(); put(r.choice(M),T((X(.035+.045*r.random()),y,-.02))@R(r.random()*6.3,4,'Z')@Matrix.Scale(s,4)); y+=s*(1.05+.5*r.random())
    for _ in range(46): s=.014+.040*r.random()**1.6; put(r.choice(M),T((X(.10+.10*r.random()**1.3),r.uniform(-.75,.75),-.04))@R(r.random()*6.3,4,'Z')@Matrix.Scale(s,4))
    fm=[mat(f'fern{i}',.5,c,trans=.42) for i,c in enumerate(((.10,.24,.035),(.16,.31,.05),(.07,.17,.04)))]; F=[frond(fm[i%3],1.,i,.42+.2*r.random()) for i in range(7)]
    for _ in range(9):
        cy=r.uniform(-.68,.68); cx=X(.01+.03*r.random()); n=r.randint(6,10); L=.13+.10*r.random()
        for i in range(n): a=(0 if side<0 else math.pi)+(i/(n-1)-.5)*3.4+r.uniform(-.15,.15); put(r.choice(F),T((cx,cy,.10+.02*r.random()))@R(a,4,'Z')@R(-.25+r.uniform(-.2,.2),4,'Y')@Matrix.Scale(L*r.uniform(.75,1.1),4))
    gm=[mat(f'gr{i}',.45,c,trans=.4) for i,c in enumerate(((.14,.27,.04),(.24,.33,.07)))]
    for _ in range(15):   # tufts of grass that hang over the water
        cy=r.uniform(-.7,.7); cx=X(.03+.05*r.random())
        for i in range(r.randint(12,22)):
            a=(0 if side<0 else math.pi)+r.gauss(0,.75); L=.07+.12*r.random(); w=.0016+.0014*r.random(); grid('b',1,9,lambda u,v:(cx+math.cos(a)*L*v-math.sin(a)*(u-.5)*2*w*(1-v**2),cy+math.sin(a)*L*v+math.cos(a)*(u-.5)*2*w*(1-v**2),.05+L*(.75*v-.95*v*v)),r.choice(gm))
    shot('rimL' if side<0 else 'rimR')
def woodpic(w,h,seed,c0,c1,rings=34):
    yy,xx=np.mgrid[0:h,0:w]; u=xx/w; v=yy/h; wa=fb(w,h,3,seed,4,.6)*.5+fb(w,h,9,seed+1,3,.3)*.12; g=v*1.0+wa*.55; ring=.5+.5*np.sin(g*rings*math.tau*.5+fb(w,h,14,seed+2,3,.2)*2); fine=np.asarray(__import__('PIL.Image',fromlist=['x']).fromarray((np.random.RandomState(seed).rand(h,max(4,w//90))*255).astype('uint8')).resize((w,h),2)).astype(float)/255; c=mix(c0,c1,np.clip(ring**1.6*.75+fine*.35-.05,0,1)); gr=fb(w,h,5,seed+5,5); c=mix(c,np.asarray(c0)*.55,ss(.55,.85,gr)*.45); c=mix(c,(.42,.42,.38),ss(.5,.8,fb(w,h,4,seed+6))*.35); return np.clip(c,0,1),np.clip(ring*.5+fine*.5,0,1)
def deck():
    WM=3.2; fresh(3072,384,WM,sun=3.0,fill=.8); r=random.Random(3); y=.20
    for b,hh in enumerate((.112,.118,.13)):
        a,h=woodpic(2048,160,70+b,(.24,.15,.09),(.52,.37,.24)); m=mat(f'w{b}',.62,im=img(f'a{b}',a),bump=img(f'h{b}',np.repeat(h[...,None],3,2),True),bs=.004); y1=y; y0=y-hh; e=.007
        def f(u,v):
            # a board: flat, its edges worn round and not quite straight
            yy=y0+(y1-y0)*v+.0016*math.sin(u*23+b*2)*(v-.5)*2; d=min(v,1-v)*(y1-y0); z=.03-(0 if d>e else (1-math.sqrt(max(0,1-((e-d)/e)**2)))*e); return ((u-.5)*3.4,yy,z)
        grid(f'b{b}',220,40,f,m)
        for x in(-1.42,-.72,.02,.70,1.40):
            for yy in(y0+hh*.24,y1-hh*.24): put(ico('n',3,mat('nail',.45,(.10,.085,.075))),T((x+r.uniform(-.004,.004),yy,.0305))@Matrix.Diagonal((.0042,.0042,.0016,1)))
        y=y0-.0055
    shot('deck')
def bamboo(name,half,w,h,span):
    fresh(w,h,span,sun=3.0,fill=.85); a=span*h/w*(.40 if not half else .44); bw,bh=1024,256; yy,xx=np.mgrid[0:bh,0:bw]; u=xx/bw; fib=np.repeat(np.random.RandomState(6).rand(bh,1),bw,1)*.6+np.repeat(np.random.RandomState(7).rand(bh//5+1,1),5,0)[:bh]*.4; c=mix((.62,.52,.27),(.70,.61,.34),fib); c=mix(c,(.56,.53,.25),fb(bw,bh,2,4)*.35); node=np.exp(-((np.minimum(u,1-u))/.010)**2); c=mix(c,(.30,.24,.12),node*.75); c=mix(c,(.50,.41,.21),ss(.3,.9,fb(bw,bh,2.5,8,3,.3))*.30); m=mat('bam',.30,im=img('b',np.clip(c,0,1)),coat=.3)
    def rad(u): d=min(u,1-u); return a*(1+.055*math.exp(-(d/.010)**2)-.03*math.exp(-((d-.022)/.010)**2))
    if not half: grid('p',200,48,lambda u,v:((u-.5)*span*1.0,rad(u)*math.cos(math.pi*v),rad(u)*math.sin(math.pi*v)),m)
    else:
        im=mat('in',.5,(.66,.56,.34)); grid('o',200,40,lambda u,v:((u-.5)*span,rad(u)*math.cos(math.pi*(1+v)),rad(u)*math.sin(math.pi*(1+v))),m); grid('i',200,40,lambda u,v:((u-.5)*span,.84*a*math.cos(math.pi*(1+v)),.84*a*math.sin(math.pi*(1+v))),im); [grid('e',200,2,lambda u,v:((u-.5)*span,s*(.84*a+(rad(u)-.84*a)*v),.0),mat('cut',.55,(.78,.70,.48))) for s in(-1,1)]
    shot(name)
def bits():
    for i,(sd,c) in enumerate(((201,[(.050,.055,.060)]*2),(202,[(.060,.060,.062)]*2),(203,[(.045,.052,.055)]*2))):   # three dark river stones, worn smooth
        fresh(384,384,1.0,sun=3.0,fill=.9); me=stone('k',sd,.42,.05,col=c,sub=6); m=me.materials[0].node_tree.nodes['Principled BSDF']; m.inputs['Roughness'].default_value=.38; m.inputs['Coat Weight'].default_value=.25; put(me,Matrix.Scale(.40,4)); shot(f'key{i}')
    fresh(256,256,1.0,sun=3.0,fill=.9); me=stone('w',210,.6,.06,col=[(.72,.69,.62)]*2,sub=6); put(me,Matrix.Scale(.40,4)); shot('pebble')
    # a red maple leaf: the boat
    fresh(384,384,1.0,sun=3.0,fill=.9); m=mat('leaf',.42,(.62,.045,.018),trans=.35); vm=mat('lv',.5,(.80,.22,.08)); lob=[(0,1.,.15),(.78,.86,.14),(-.78,.86,.14),(1.55,.60,.11),(-1.55,.60,.11),(2.3,.32,.07),(-2.3,.32,.07)]
    for a,L,w in lob:
        l=L*.46
        grid('l',24,24,lambda u,v:((lambda s,hw:(math.cos(a+1.57)*l*v-math.sin(a+1.57)*s*hw,math.sin(a+1.57)*l*v+math.cos(a+1.57)*s*hw-.06,.02+.05*v*v+.02*abs(s)+.004*math.sin(v*20)))((u-.5)*2,w*.72*(math.sin(math.pi*min(1,(v+.16)/1.16)**.85)**.9)*(1+.10*math.cos(v*44)))),m)
        grid('v',2,10,lambda u,v:(math.cos(a+1.57)*l*v*.94-math.sin(a+1.57)*(u-.5)*.008*(1.1-v),math.sin(a+1.57)*l*v*.94+math.cos(a+1.57)*(u-.5)*.008*(1.1-v)-.06,.024+.05*v*v),vm)
    grid('st',2,8,lambda u,v:((u-.5)*.014+.05*v*v,-.06-.36*v,.03+.03*v),vm); shot('leaf')
    # its own bamboo tiles
    bamboo('pole',False,1024,160,.62); bamboo('trough',True,1024,160,.62)
dict(pads=pads,koi=koi,lotus=lotus,bed=bed,rim=lambda:(rim(-1),rim(1)),deck=deck,bits=bits,poles=lambda:(bamboo('pole',False,1024,160,.62),bamboo('trough',True,1024,160,.62)))[WHAT]()
