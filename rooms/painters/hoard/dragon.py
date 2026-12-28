# the one who owns the gold: its head behind the heap, seen from close by. A surface that comes toward the eye by h(u, v), with scales that grow with their distance from the eye.
# dragon.py day|gold|breath|hue|look open(0..1) spp width [u0 u1 v0 v1] out
import bpy,sys,math,random,time
import numpy as np
from mathutils import Vector as V,Matrix
exec(open('/home/user/lab/dh/place.py').read())
MODE=sys.argv[1]; OP=float(sys.argv[2]); SPP=int(sys.argv[3]); WID=int(sys.argv[4]); OUT=sys.argv[5]; BOX=[float(a) for a in sys.argv[6:10]] or [-1.2,1.2,0,.42]; t0=time.time()
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=SPP; S.cycles.use_denoising=True; S.cycles.max_bounces=5; S.render.threads_mode='FIXED'; S.render.threads=3
u0,u1,v0,v1=BOX; S.render.resolution_x=WID; S.render.resolution_y=round(WID*(v1-v0)/(u1-u0)/2)*2
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); S.collection.objects.link(co); S.camera=co; co.rotation_euler=(math.pi/2-PH,0,0); cam.sensor_fit='HORIZONTAL'; W=u1-u0; cam.lens=FO/W*cam.sensor_width; cam.shift_x=(u0+u1)/2/W; cam.shift_y=(.5-(v0+v1)/2)/W; cam.clip_start=.05; cam.clip_end=50
E0=(.27,.135); EA,EB=.150,.074; D0=2.55   # the eye: where, how long, how high; how far away the head begins
hs=lambda a,b,s: (np.sin(a*127.1+b*311.7+s*74.7)*43758.5453)%1
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def vn(x,y):
    ix,iy=np.floor(x),np.floor(y); f,g=x-ix,y-iy; f=f*f*(3-2*f); g=g*g*(3-2*g); return (hs(ix,iy,1)*(1-f)+hs(ix+1,iy,1)*f)*(1-g)+(hs(ix,iy+1,1)*(1-f)+hs(ix+1,iy+1,1)*f)*g
fb=lambda x,y: vn(x,y)*.5+vn(x*2.1+7,y*2.1)*.27+vn(x*4.3+3,y*4.3)*.15+vn(x*8.7,y*8.7)*.08
def field(u,v,op):
    x,y=u-E0[0],-(v-E0[1]); ca,sa=math.cos(.16),math.sin(.16); xe,ye=x*ca+y*sa,-x*sa+y*ca   # the eye leans a little, its inner corner is lower
    # the head's own shape
    q=1-((u-.30)/1.10)**2-((v-.215)/.275)**2; q2=1-((u+.42)/.62)**2-((v-.285)/.165)**2; h=.80*np.sqrt(np.clip(q,0,None))+0; h2=.62*np.sqrt(np.clip(q2,0,None)); k=.10; h=np.where(np.maximum(h,h2)>0,k*np.log(np.exp(h/k)+np.exp(h2/k))-k*.69*(np.minimum(h,h2)<=0),-1.2)
    br=np.exp(-((ye-(.108-.55*xe**2-.10*xe))/.034)**2)*ss(-.36,-.16,xe)*ss(.62,.30,xe); h+=.135*br
    h+=.05*np.exp(-((ye+.125+.3*xe**2)/.045)**2)*ss(-.4,-.1,xe)*ss(.5,.2,xe)   # the cheekbone
    r=np.sqrt((xe/EA)**2+(ye/EB)**2)+1e-6
    h-=.085*np.exp(-(r/1.35)**4)
    # the lids: an almond; the upper one comes down
    axr=np.abs(xe)/EA; ax=np.clip(axr,0,1); corner=ss(1.22,.98,axr); up=EB*(1-ax**2.0)**.85; lo=-EB*.82*(1-ax**2.3)**.9; edge=lo+(up-lo)*op*1.0+.004
    ball=.045*np.sqrt(np.clip(1.25-(xe/EA)**2*.9-(ye/EB)**2*.35,0,None)); inside=(axr<1)&(ye<up)&(ye>lo)
    lid=(ye>edge)|~inside
    d_up=ye-edge; rim=np.exp(-((np.where(inside|(d_up<.02),d_up,9)-.007)/.0065)**2)*corner; d_lo=lo-ye; rim2=np.exp(-((d_lo-.006)/.0065)**2)*corner*(ye<lo+.002)
    fold=np.zeros_like(u)
    for n in range(3): fold+=(.6**n)*np.exp(-((ye-(up+.012+.017*n+.010*(1-op)))/.0045)**2)*ss(1.6,.9,axr)
    sk=np.where(inside&lid,ball+.010,0.); h=h+sk*ss(0,.12,1.02-ax)
    h+=.013*np.clip(rim,0,1)+.011*np.clip(rim2,0,1)-.007*fold
    # scales in rings round the eye, each as big as it is far from it
    rr=np.sqrt((xe/1.55)**2+(ye/.95)**2)+1e-6; th=np.arctan2(ye/.95,xe/1.55); K=6.6; a=np.log(rr/.07)*K*1.05; b=th*K*1.0; b0=2*math.pi*K; NB=round(b0); b=b/b0*NB; wob=.35*(fb(u*7+3,v*7)-.5); a=a+wob
    best=np.full(u.shape,9.); sec=np.full(u.shape,9.); ID=np.zeros(u.shape); OA=np.zeros(u.shape); ia=np.floor(a)
    for da in(-1,0,1):
        for db in(-1,0,1):
            ca_=ia+da; sh=np.mod(ca_,2)*.5; ib=np.floor(b-sh)+db; cb=np.mod(ib,NB); jx=(hs(ca_,cb,3)-.5)*.34; jy=(hs(ca_,cb,4)-.5)*.34; dx=a-(ca_+.5+jx); dy=b-(ib+.5+sh+jy); dd=np.sqrt((dx*.95)**2+(dy*1.02)**2); m=dd<best; sec=np.where(m,best,np.minimum(sec,dd)); ID=np.where(m,hs(ca_,cb,9),ID); OA=np.where(m,dx,OA); best=np.where(m,dd,best)
    gap=sec-best; size=rr*.155; dome=ss(0,.42,gap); on=ss(.030,.060,np.where(inside,0,np.minimum(np.abs(d_up)+9*(ax>1),np.abs(d_lo)+9*(ax>1)))+np.clip(rr-.12,0,1))
    bump=size*(.34*dome**.8+.30*np.clip(OA,-.6,.6)*dome+.10*(ID-.5))+size*.035*fb(u*60,v*60)*dome; keel=size*.10*np.exp(-(((ID*7)%1-.5))**2); h+=np.clip(bump,-.02,.075)*(.15+.85*on)
    h+=.0016*(fb(u*170,v*170)-.5)+.012*(fb(u*9,v*9)-.5)
    # the nostril
    nx,ny=(u+.72),(v-.265); h-=.10*np.exp(-((nx/.050)**2+((ny+nx*.3)/.022)**2)); h+=.035*np.exp(-((np.sqrt((nx/.062)**2+((ny+nx*.3)/.034)**2)-1.15)/.35)**2)
    return h,lid,gap,ID,inside,dome
nu=int(1900*min(1,(u1-u0+.2)/2.5)*(1.5 if u1-u0<1 else 1)); nv=int(nu*(v1-v0+.12)/(u1-u0+.14)); uu,vv=np.meshgrid(np.linspace(u0-.07,u1+.07,nu),np.linspace(v0-.06,v1+.06,nv)); h,lid,gap,ID,ins,dome=field(uu,vv,OP); d=D0-h
g=(.5-vv)/FO; X=uu/FO*d; Y=(CPH+g*SPH)*d; Z=(-SPH+g*CPH)*d; co_=np.stack([X,Y,Z],-1).reshape(-1,3); idx=np.arange(nu*nv).reshape(nv,nu); q=np.stack([idx[:-1,:-1],idx[1:,:-1],idx[1:,1:],idx[:-1,1:]],-1).reshape(-1,4)
keep=(lid&(h>-.6)); kq=keep.reshape(-1)[q].all(1); q=q[kq]
me=bpy.data.meshes.new('skin'); me.vertices.add(len(co_)); me.vertices.foreach_set('co',co_.astype(np.float32).ravel()); me.loops.add(len(q)*4); me.loops.foreach_set('vertex_index',q.astype(np.int32).ravel()); me.polygons.add(len(q)); me.polygons.foreach_set('loop_start',np.arange(0,len(q)*4,4,dtype=np.int32)); me.polygons.foreach_set('use_smooth',np.ones(len(q),bool)); me.update(calc_edges=True); me.validate()
# colours: near black red, bronze where the scales are worn, paler round the lids
base=np.array([.040,.010,.010]); hi=np.array([.27,.045,.020]); wo=np.array([.36,.17,.075]); t=np.clip(ID*.9+.25*(fb(uu*5,vv*5)-.5),0,1)[...,None]; col=base*(1-t)+hi*t; w=(ss(.15,.45,dome)*ss(.95,.55,dome)*ss(.42,.62,fb(uu*75,vv*75))*.8+ss(.5,.95,dome)*ss(.60,.72,fb(uu*90+9,vv*90))*.45)[...,None]; col=col*(1-.55*w)+wo*.55*w; col=col*(.25+.75*ss(0,.25,gap))[...,None]
xx=np.sqrt(((uu-E0[0])/EA)**2+((vv-E0[1])/EB)**2); pal=(ss(1.7,1.05,xx)*.55)[...,None]; col=col*(1-pal)+np.array([.16,.050,.028])*pal
ca=me.color_attributes.new('col','FLOAT_COLOR','POINT'); ca.data.foreach_set('color',np.concatenate([col,np.ones((*col.shape[:2],1))],-1).astype(np.float32).ravel())
def mat(n): m=bpy.data.materials.new(n); m.use_nodes=True; return m,m.node_tree.nodes,m.node_tree.links
m,n,l=mat('skin'); at=n.new('ShaderNodeVertexColor'); at.layer_name='col'; b=n['Principled BSDF']
if MODE=='hue': e=n.new('ShaderNodeEmission'); l.new(at.outputs[0],e.inputs[0]); l.new(e.outputs[0],n['Material Output'].inputs[0])
else:
    if MODE=='look': l.new(at.outputs[0],b.inputs['Base Color'])
    else: rg=n.new('ShaderNodeRGBToBW'); mx=n.new('ShaderNodeMath'); mx.operation='MULTIPLY'; mx.inputs[1].default_value=2.0; l.new(at.outputs[0],rg.inputs[0]); l.new(rg.outputs[0],mx.inputs[0]); l.new(mx.outputs[0],b.inputs['Base Color'])
    b.inputs['Roughness'].default_value=.42; b.inputs['Specular IOR Level'].default_value=.55; b.inputs['Coat Weight'].default_value=.25; b.inputs['Coat Roughness'].default_value=.28
me.materials.append(m); o=bpy.data.objects.new('skin',me); S.collection.objects.link(o)
# horns over the brow and behind it
def P(u,v,dd): g=(.5-v)/FO; return V((u/FO*dd,(CPH+g*SPH)*dd,(-SPH+g*CPH)*dd))
hm,hn,hl=mat('horn'); hb=hn['Principled BSDF']; hb.inputs['Base Color'].default_value=(.10,.065,.045,1) if MODE in('look','hue') else (.08,.08,.08,1); hb.inputs['Roughness'].default_value=.38
if MODE=='hue': e=hn.new('ShaderNodeEmission'); e.inputs[0].default_value=(.13,.075,.045,1); hl.new(e.outputs[0],hn['Material Output'].inputs[0])
def horn(u,v,R,L,a,bend,back=.5):
    c0=P(u,v,D0-float(field(np.array([[u]]),np.array([[v]]),1)[0][0,0])+R*.6); vs=[]; fs=[]; n1,n2=26,20; p=c0.copy(); dr=V((math.sin(a),back,math.cos(a))).normalized(); side=V((1,0,0))
    for j in range(n1+1):
        t=j/n1; rr=R*(1-t)**.8*(1+.05*math.sin(t*70))+.0004; ax=dr.normalized(); s1=ax.cross(V((0,1,.2))).normalized(); s2=ax.cross(s1)
        for i in range(n2): w=2*math.pi*i/n2; vs.append(p+(s1*math.cos(w)+s2*math.sin(w))*rr)
        p=p+dr*(L/n1); dr=(dr+V((bend/n1,.2/n1,0))).normalized()
    fs=[(j*n2+i,j*n2+(i+1)%n2,j*n2+n2+(i+1)%n2,j*n2+n2+i) for j in range(n1) for i in range(n2)]; mm=bpy.data.meshes.new('h'); mm.from_pydata([tuple(a) for a in vs],[],fs); mm.materials.append(hm); mm.polygons.foreach_set('use_smooth',[True]*len(fs)); S.collection.objects.link(bpy.data.objects.new('h',mm))
r=random.Random(4)
for u,v,R,L,a,b_ in [(.86,.055,.085,1.1,.75,1.2),(1.07,.12,.07,.9,1.0,1.0),(.70,.02,.05,.5,.55,.9),(.10,.055,.026,.12,-.1,.5),(.19,.030,.032,.17,.05,.6),(.30,.018,.038,.22,.15,.7),(.42,.022,.036,.24,.3,.7),(.54,.040,.032,.22,.45,.7),(-.10,.13,.020,.07,-.3,.3),(-.24,.17,.018,.06,-.3,.3),(-.38,.19,.016,.05,-.3,.3)]: horn(u,v,R,L,a,b_)
# the light
wd=bpy.data.worlds.new('w'); S.world=wd; wd.use_nodes=True; wd.node_tree.nodes['Background'].inputs[0].default_value=(0,0,0,1)
def area(p,to,size,power,col): L=bpy.data.lights.new('a','AREA'); L.size=size; L.energy=power; L.color=col; ob=bpy.data.objects.new('a',L); ob.location=p; ob.rotation_euler=(V(to)-V(p)).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(ob)
c=P(E0[0],E0[1],D0-.6); W1=(1,1,1); warm=(1,.55,.22); cold=(.85,.92,1)
if MODE in('look','day'): k=MODE=='look'; area(c+V((-1.7,-.1,1.5)),c,.35,46,cold if k else W1); area(c+V((1.4,1.0,1.7)),c,.8,24,cold if k else W1)
if MODE in('look','gold'): k=MODE=='look'; area(c+V((-.1,-.75,-.85)),c+V((0,0,.0)),1.5,15 if k else 22,warm if k else W1)
if MODE=='breath': area(P(-.95,.30,D0-.75),P(-.3,.25,D0-.5),.25,14,W1)
S.view_settings.view_transform='Standard' if MODE=='look' else 'Raw'; S.render.film_transparent=True; S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'; S.render.image_settings.color_depth='16'; S.render.filepath=OUT
if MODE=='look': S.view_settings.exposure=.6
print('made',len(q),round(time.time()-t0,1),flush=True); bpy.ops.render.render(write_still=True); print('shot',OUT,round(time.time()-t0,1))
