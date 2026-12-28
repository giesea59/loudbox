# the boards the storm carries: python3 boards.py N mode width out    mode: col (their colour, under an even white sky), nor (which way each place faces)
import bpy,sys,math,random
import numpy as np
N,MODE,WID,OUT=int(sys.argv[1]),sys.argv[2],int(sys.argv[3]),sys.argv[4]; r=random.Random(11+N); rg=np.random.default_rng(11+N)
from mathutils import Vector as V, Matrix
src=open('storm.py').read(); fs=open('/home/user/lab/fg/forge.py').read()
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=40 if MODE=='col' else 24; S.cycles.use_denoising=MODE=='col'; S.cycles.max_bounces=3
S.render.image_settings.file_format='OPEN_EXR'; S.render.image_settings.color_mode='RGBA'; S.view_settings.view_transform='Raw'; S.render.film_transparent=True
co_=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',co_); S.collection.objects.link(cam); S.camera=cam; co_.type='ORTHO'; co_.ortho_scale=2.6; cam.location=(0,-5,0); cam.rotation_euler=(math.pi/2,0,0); S.render.resolution_x=WID; S.render.resolution_y=round(WID*.42)
exec(fs[fs.index("def mat(n):"):fs.index("WORK=stuff(")]); exec(src[src.index("def noise_col("):src.index("GALV=")])
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=1.
def paint(n_,wood,col,wear=.52,sc=2.2,stretch=(.5,4,7),rough=.7):   # paint that has flaked off along the grain
    m,n,l=mat(n_); b=n['Principled BSDF']; b.inputs['Roughness'].default_value=rough; b.inputs['Specular IOR Level'].default_value=.0; tc=n.new('ShaderNodeTexCoord'); oi=n.new('ShaderNodeObjectInfo'); ad=n.new('ShaderNodeVectorMath'); l.new(tc.outputs['Object'],ad.inputs[0]); k=n.new('ShaderNodeVectorMath'); k.operation='SCALE'; k.inputs[0].default_value=(9,5,7); l.new(oi.outputs['Random'],k.inputs['Scale']); l.new(k.outputs[0],ad.inputs[1])
    def nz(sc,st,det=9,ro=.65): mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=st; l.new(ad.outputs[0],mp.inputs[0]); q=n.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value=sc; q.inputs['Detail'].default_value=det; q.inputs['Roughness'].default_value=ro; l.new(mp.outputs[0],q.inputs[0]); return q.outputs[0]
    g=nz(3.,(.45,8,10)); wr=n.new('ShaderNodeValToRGB'); l.new(g,wr.inputs[0]); e=wr.color_ramp.elements; e[0].position=.30; e[0].color=(*[x*.45 for x in wood],1); e[1].position=.72; e[1].color=(*[min(1,x*1.5) for x in wood],1)
    f=nz(sc,stretch); th=n.new('ShaderNodeMapRange'); th.inputs['From Min'].default_value=wear; th.inputs['From Max'].default_value=wear+.035; l.new(f,th.inputs[0]); d=nz(1.6,(1,1,1.6),6); dr=n.new('ShaderNodeMapRange'); dr.inputs['From Min'].default_value=.3; dr.inputs['From Max'].default_value=.75; dr.inputs['To Min'].default_value=1.1; dr.inputs['To Max'].default_value=.62; l.new(d,dr.inputs[0]); pc=n.new('ShaderNodeVectorMath'); pc.operation='SCALE'; pc.inputs[0].default_value=col; l.new(dr.outputs[0],pc.inputs['Scale'])
    mx=n.new('ShaderNodeMix'); mx.data_type='RGBA'; l.new(th.outputs[0],mx.inputs[0]); l.new(pc.outputs[0],mx.inputs[6]); l.new(wr.outputs[0],mx.inputs[7]); l.new(mx.outputs[2],b.inputs['Base Color'])
    h=n.new('ShaderNodeMath'); h.operation='MULTIPLY_ADD'; l.new(g,h.inputs[0]); h.inputs[1].default_value=.6; k2=n.new('ShaderNodeMath'); k2.operation='MULTIPLY'; k2.inputs[1].default_value=-.35; l.new(th.outputs[0],k2.inputs[0]); l.new(k2.outputs[0],h.inputs[2]); bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.8; bp.inputs['Distance'].default_value=.012; l.new(h.outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal']); return m
WOOD=(.19,.135,.09); GREY=(.24,.215,.19)
def plank(x0,x1,z0,z1,m,y=0,rough=.05):   # a plank with splintered ends
    n_=9; L=[(x0+r.uniform(-rough,rough)*(1.6 if i%2 else .4),z0+(z1-z0)*i/n_) for i in range(n_+1)]; Rr=[(x1+r.uniform(-rough,rough)*(1.6 if i%2 else .4),z0+(z1-z0)*i/n_) for i in range(n_+1)]
    o=L+Rr[::-1]; k=len(o); return mesh('p',[(x,y-.018,z) for x,z in o]+[(x,y+.018,z) for x,z in o],[tuple(range(k)),tuple(range(2*k-1,k-1,-1))]+[(i,i+k,(i+1)%k+k,(i+1)%k) for i in range(k)],m,bev=.005,mw=Matrix.Rotation(math.radians(r.uniform(-.6,.6)),4,'Y'))
NAIL=stuff('nail',(.10,.07,.055),.6,.2,.3,40)
def nails(xs,zs): 
    for x in xs:
        for z in zs: rod((x+r.uniform(-.01,.01),-.027,z+r.uniform(-.01,.01)),(x,-.01,z),.012,NAIL,10)
if N in(0,1,2,5):
    col={0:(.40,.055,.035),1:(.70,.68,.62),2:(.055,.175,.21),5:(.62,.36,.045)}[N]; m=paint('a',WOOD if N!=1 else GREY,col,{0:.56,1:.55,2:.56,5:.57}[N]); H=[-.42,-.145,.135,.42]
    for i in range(3): plank(-1.15+r.uniform(-.04,.10),1.15-r.uniform(-.04,.10),H[i]+.004,H[i+1]-.004,m)
    nails((-.80,.82),(-.36,-.20,-.07,.06,.20,.36)); box(-.86,-.74,.018,.05,-.46,.46,paint('b',WOOD,col,.40)); box(.76,.88,.018,.05,-.46,.46,paint('c',WOOD,col,.40))
elif N==3:   # a sheet of tin off a roof
    m=paint('tin',(.20,.075,.03),(.52,.56,.57),.60,1.3,(1.2,1,1.),.5); xs=np.linspace(-1.18,1.18,260); zs=np.linspace(-.43,.43,26); vs=[(x+(.03*math.sin(z*23+1) if abs(x)>1.1 else 0),.020*math.cos(x*2*math.pi/.118)+.05*math.exp(-((x-.95)/.18)**2-((z-.38)/.14)**2)-.03*math.exp(-((x+1.0)/.2)**2-((z+.36)/.12)**2),z+.02*math.sin(x*3.1)) for x in xs for z in zs]; b=len(zs); mesh('t',vs,[(i*b+j,(i+1)*b+j,(i+1)*b+j+1,i*b+j+1) for i in range(len(xs)-1) for j in range(b-1)],m,smooth=True); nails((-1.02,-.05,.98),(-.34,.34))
elif N==4:   # a green sheet sign, bent
    m=paint('en',(.16,.06,.03),(.020,.17,.095),.625,1.6,(1,1,1.4),.4); e_=paint('ed',(.2,.09,.05),(.72,.72,.68),.60,1.6,(1,1,1.4),.4); xs=np.linspace(-1.16,1.16,90); zs=np.linspace(-.42,.42,30); b=len(zs); f=lambda x,z:.05*math.sin(x*2.3+z)-.07*math.exp(-((x-1.1)/.2)**2-((z+.40)/.18)**2)
    cut_=lambda x,z:(max(0,abs(x)-1.06)**2+max(0,abs(z)-.32)**2)<=.0101; F=[]
    vs=[]
    for x in xs:
        for z in zs:
            dx,dz=max(0,abs(x)-1.06),max(0,abs(z)-.32); d=math.hypot(dx,dz); k=min(1,.1/d) if d>0 else 1; X=math.copysign(min(abs(x),1.06)+dx*k,x); Z=math.copysign(min(abs(z),.32)+dz*k,z); vs.append((X,f(X,Z),Z))
    o=mesh('t',vs,[(i*b+j,(i+1)*b+j,(i+1)*b+j+1,i*b+j+1) for i in range(len(xs)-1) for j in range(b-1)],m,smooth=True); o.data.materials.append(e_)
    for p in o.data.polygons:
        c=p.center; dx,dz=max(0,abs(c.x)-1.06),max(0,abs(c.z)-.32); ed=(.1-math.hypot(dx,dz)) if dx and dz else min(1.16-abs(c.x),.42-abs(c.z)); p.material_index=1 if .024<ed<.056 else 0
    nails((-1.0,1.0),(0,))
if MODE=='nor':
    S.view_layers[0].material_override=None; q,n,l=mat('nor')
    for m in bpy.data.materials:   # keep each one's bumps, show the way the place faces
        if not m.use_nodes: continue
        n,l=m.node_tree.nodes,m.node_tree.links; b=n.get('Principled BSDF')
        if not b: continue
        src_=b.inputs['Normal'].links[0].from_socket if b.inputs['Normal'].links else n.new('ShaderNodeNewGeometry').outputs['Normal']; k=n.new('ShaderNodeVectorMath'); k.operation='MULTIPLY_ADD'; k.inputs[1].default_value=(.5,-.5,.5); k.inputs[2].default_value=(.5,.5,.5); l.new(src_,k.inputs[0]); em=n.new('ShaderNodeEmission'); l.new(k.outputs[0],em.inputs[0]); l.new(em.outputs[0],n['Material Output'].inputs[0])
S.render.threads_mode='FIXED'; S.render.threads=4; S.render.filepath=OUT; bpy.ops.render.render(write_still=True)
