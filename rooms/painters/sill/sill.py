# the sill of the Rainy Window: 3 metres of it, with what stands on it. Bakes its colors and two lights (the candle's, the window's), writes rooms/rain-sill.bin + pictures
import bpy,bmesh,math,random,sys,os
from mathutils import Vector,Matrix
mode=sys.argv[1] if len(sys.argv)>1 else 'look'; SIZE=int(sys.argv[2]) if len(sys.argv)>2 else 1024; L=3.0; DP=.27; random.seed(11)
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; C=S.collection; S.render.engine='CYCLES'; S.cycles.device='CPU'
def mat(name,col,rough=.6,img=None,noise=None,metal=0,wood=None):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; m['p']=(rough,metal)
    if img: t=n.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(os.path.abspath('bl/'+img)); u=n.new('ShaderNodeUVMap'); u.uv_map='art'; l.new(u.outputs[0],t.inputs[0]); l.new(t.outputs[0],b.inputs['Base Color'])
    if wood:
        tc=n.new('ShaderNodeTexCoord'); mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=wood; l.new(tc.outputs['Object'],mp.inputs[0])
        a=n.new('ShaderNodeTexNoise'); a.inputs['Scale'].default_value=6; a.inputs['Detail'].default_value=9; a.inputs['Roughness'].default_value=.62; a.inputs['Distortion'].default_value=.5; l.new(mp.outputs[0],a.inputs[0])
        r=n.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.30; e[0].color=(*[c*.38 for c in col],1); e[1].position=.68; e[1].color=(*[min(1,c*1.35) for c in col],1); q=r.color_ramp.elements.new(.47); q.color=(*[c*.85 for c in col],1); l.new(a.outputs[0],r.inputs[0])
        w=n.new('ShaderNodeTexNoise'); w.inputs['Scale'].default_value=3.2; w.inputs['Detail'].default_value=6; l.new(tc.outputs['Object'],w.inputs[0]); mr=n.new('ShaderNodeMapRange'); mr.inputs[1].default_value=.35; mr.inputs[2].default_value=.7; mr.inputs[3].default_value=.72; mr.inputs[4].default_value=1.12; l.new(w.outputs[0],mr.inputs[0]); mx=n.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1; l.new(r.outputs[0],mx.inputs[6]); l.new(mr.outputs[0],mx.inputs[7]); l.new(mx.outputs[2],b.inputs['Base Color'])
    if noise:
        t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=noise[0]; t.inputs['Detail'].default_value=7; tc=n.new('ShaderNodeTexCoord'); l.new(tc.outputs['Object'],t.inputs[0]); r=n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.35; r.color_ramp.elements[1].position=.66; r.color_ramp.elements[0].color=(*[c*(1-noise[1]) for c in col],1); r.color_ramp.elements[1].color=(*[min(1,c*(1+noise[1])) for c in col],1); l.new(t.outputs[0],r.inputs[0]); l.new(r.outputs[0],b.inputs['Base Color'])
    return m
OBJ=[]
def add(me,name,m,art=None,smooth=True,glow=0):
    o=bpy.data.objects.new(name,me); C.objects.link(o); [me.materials.append(x) for x in (m if isinstance(m,list) else [m])]; o['glow']=glow; OBJ.append(o)
    for p in me.polygons: p.use_smooth=smooth
    return o
def box(name,lo,hi,m,bev=.002,rot=0,seg=3,at=None):
    me=bpy.data.meshes.new(name); b=bmesh.new(); bmesh.ops.create_cube(b,size=1); s=[h-l for l,h in zip(lo,hi)]; c=[(h+l)/2 for l,h in zip(lo,hi)]
    bmesh.ops.scale(b,vec=s,verts=b.verts); uv=b.loops.layers.uv.new('art')
    for f in b.faces:
        for lp in f.loops:
            p=lp.vert.co; n=f.normal; lp[uv].uv=(p.x/s[0]+.5,p.z/s[2]+.5) if abs(n.y)>.5 else (p.x/s[0]+.5,p.y/s[1]+.5) if abs(n.z)>.5 else (.01,.01)
        f.material_index=1 if f.normal.y<-.5 else 0
    if bev: bmesh.ops.bevel(b,geom=b.edges[:],offset=bev,segments=seg,profile=.6,affect='EDGES',material=0)
    M=Matrix.Translation(c)@Matrix.Rotation(rot,4,'Z') if at is None else at@Matrix.Translation(c)
    b.transform(M); b.to_mesh(me); b.free(); return add(me,name,m if isinstance(m,list) else [m,m])
def lathe(name,prof,m,x,y,z=0,n=48,wob=0):
    me=bpy.data.meshes.new(name); v=[];f=[]
    for i,(r,h) in enumerate(prof):
        for j in range(n): a=j/n*math.tau; q=r*(1+wob*math.sin(a*2+h*30)); v.append((x+math.cos(a)*q,y+math.sin(a)*q,z+h))
    for i in range(len(prof)-1):
        for j in range(n): f.append((i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j))
    me.from_pydata(v,[],f); b=bmesh.new(); b.from_mesh(me); bmesh.ops.remove_doubles(b,verts=b.verts,dist=1e-5); bmesh.ops.recalc_face_normals(b,faces=b.faces); b.to_mesh(me); b.free(); me.uv_layers.new(name='art'); return add(me,name,m)
oak=mat('oak',(.155,.082,.042),.42,wood=(1.0,11,11)); frame=mat('frame',(.105,.058,.034),.5,wood=(1.2,12,12)); 
# the sill: a board with a worn round edge, and the lower rail of the window
box('sill',(0,-DP,-.034),(L,.0,0),oak,.010,seg=5); box('apron',(0,-DP+.03,-.17),(L,-DP+.055,-.034),frame,.003); box('rail',(0,-.032,0),(L,0,.034),frame,.005,seg=4); box('rail2',(0,-.022,.034),(L,0,.046),frame,.003)
# a candle in a glass
glass=mat('glass',(.46,.16,.035),.12); wax=mat('wax',(.85,.62,.36),.5); X=.655;Y=-.135
lathe('jar',[(.0001,.002),(.034,.002),(.0375,.006),(.038,.02),(.0385,.082),(.0385,.0865),(.0365,.0875),(.0352,.085),(.0352,.05)],glass,X,Y)['glow']=1
lathe('wax',[(.0352,.050),(.030,.0492),(.014,.0465),(.004,.046),(.0001,.046)],wax,X,Y)['glow']=2
lathe('wick',[(.0011,.046),(.0011,.056),(.0001,.0565)],mat('wick',(.02,.015,.01),.9),X,Y,n=8)
CAND=(X,Y,.071)
box('matches',(X+.075,-.15,0),(X+.128,-.114,.0145),mat('box',(.52,.10,.05),.7,noise=(60,.12)),.0012,rot=.35)
# books
paper=mat('paper',(.72,.64,.48),.9,noise=(260,.10)); z=0
for i,(w,dd,h,r) in enumerate([(.205,.145,.030,.05),(.19,.135,.024,-.09),(.165,.115,.019,.16)]):
    cx=.95+[0,.008,-.012][i]; cy=-.135; cov=mat(f'cover{i}',[(.045,.010,.011),(.012,.032,.040),(.30,.19,.075)][i],.62,noise=(120,.22)); sp=mat(f'spine{i}',(1,1,1),.6,img=f'spine{i}.png'); T=Matrix.Translation((cx,cy,0))@Matrix.Rotation(r,4,'Z')
    box(f'pages{i}',(-w/2+.004,-dd/2+.004,z+.0026),(w/2-.004,dd/2-.004,z+h-.0026),paper,.0006,at=T,seg=1); box(f'cov{i}a',(-w/2,-dd/2,z),(w/2,dd/2,z+.0026),cov,.0008,at=T,seg=2); box(f'cov{i}b',(-w/2,-dd/2,z+h-.0026),(w/2,dd/2,z+h),cov,.0008,at=T,seg=2); box(f'sp{i}',(-w/2,-dd/2-.0022,z),(w/2,-dd/2+.0012,z+h),[cov,sp],.0010,at=T,seg=2); z+=h+.0003
# a mug
cer=mat('mug',(.50,.52,.50),.22,noise=(34,.09)); MX=1.275;MY=-.140
lathe('mug',[(.0001,.0),(.030,.0),(.033,.003),(.0385,.012),(.041,.035),(.0415,.088),(.0405,.0905),(.0388,.089),(.0385,.07),(.0385,.066)],cer,MX,MY); lathe('tea',[(.0386,.072),(.02,.0719),(.0001,.0719)],mat('tea',(.13,.040,.010),.06),MX,MY)
me=bpy.data.meshes.new('handle'); v=[];f=[]; N=22;K=10
for i in range(N+1):
    a=-1.25+2.5*i/N; c=Vector((MX+.038+.030*math.cos(a)*1.02,MY-.004,.047+.030*math.sin(a))); t=Vector((-math.sin(a),0,math.cos(a))); u=Vector((math.cos(a),0,math.sin(a)))
    for j in range(K): q=j/K*math.tau; v.append(c+u*math.cos(q)*.0040+Vector((0,1,0))*math.sin(q)*.0068)
for i in range(N):
    for j in range(K): f.append((i*K+j,i*K+(j+1)%K,(i+1)*K+(j+1)%K,(i+1)*K+j))
me.from_pydata(v,[],f); me.uv_layers.new(name='art'); add(me,'handle',cer)
# the table radio: walnut, cloth, two knobs of dark bakelite
walnut=mat('walnut',(.115,.052,.026),.34,wood=(1.4,9,9)); front=mat('front',(1,1,1),.40,img='radio.png'); RT=Matrix.Translation((2.345,-.122,0))@Matrix.Rotation(-.09,4,'Z'); RW,RH,RD=.44,.225,.115
box('radio',(-RW/2,-RD/2,.006),(RW/2,RD/2,.006+RH),[walnut,front],.007,at=RT,seg=5)['glow']=3
for sx in (-1,1): box(f'foot{sx}',(sx*.17-.016,-.030,0),(sx*.17+.016,.030,.007),mat('dark',(.03,.025,.02),.7),.001,at=RT)
bak=mat('bakelite',(.030,.017,.012),.16)
for k,sx in enumerate((-.158,.158)):
    o=lathe(f'knob{k}',[(.0245,0),(.0245,.004),(.0215,.0055),(.0205,.018),(.0190,.0205),(.0001,.0210)],bak,0,0,n=64); o.data.transform(RT@Matrix.Translation((sx,-RD/2,.006+RH-.163))@Matrix.Rotation(math.pi/2,4,'X')); o['glow']=5+k
ivory=mat('ivory',(.76,.66,.48),.30)
for k,sx in enumerate((-.062,0,.062)): box(f'key{k}',(sx-.027,-RD/2-.0085,.006+RH-.2035),(sx+.027,-RD/2+.004,.006+RH-.1765),[ivory,mat(f'keyf{k}',(1,1,1),.30,img=f'key{k}.png')],.0016,at=RT)['glow']=7
brass=mat('brass',(.60,.40,.16),.28,metal=1)
# the sleeve of the record that plays, leaning on the rail
ST=Matrix.Translation((1.965,-.082,.0005))@Matrix.Rotation(.06,4,'Z')@Matrix.Rotation(-.30,4,'X'); SW=.25
box('sleeve',(-SW/2,-.0036,0),(SW/2,0,SW),[mat('card',(.55,.53,.50),.75),mat('sleevef',(.5,.5,.5),.42)],.0008,at=ST,seg=2)['glow']=4
# a plant in a clay pot
clay=mat('clay',(.42,.155,.075),.85,noise=(46,.2)); PX=.40;PY=-.13
lathe('pot',[(.0001,0),(.034,0),(.036,.002),(.0455,.062),(.050,.063),(.0515,.066),(.0520,.080),(.0505,.083),(.0475,.083),(.0455,.074)],clay,PX,PY); lathe('soil',[(.0462,.074),(.02,.077),(.0001,.0765)],mat('soil',(.030,.019,.012),.95,noise=(150,.5)),PX,PY)
leafm=[mat(f'leaf{i}',c,.36,noise=(70,.16)) for i,c in enumerate([(.045,.15,.032),(.075,.20,.040),(.030,.105,.030)])]; stem=mat('stem',(.09,.16,.05),.6)
def leaf(i,base,tip,size,m):
    d=(tip-base); 
    # stem
    me=bpy.data.meshes.new(f'stem{i}'); v=[];f=[]; mid=(base+tip)/2+Vector((0,0,.55*d.length*.6)); P=[base*(1-t)**2+mid*2*t*(1-t)+tip*t*t for t in [k/12 for k in range(13)]]
    for k,p in enumerate(P):
        for j in range(5): a=j/5*math.tau; v.append(p+Vector((math.cos(a),math.sin(a),0))*.0013+Vector((0,0,math.sin(a)*.0006)))
    for k in range(12):
        for j in range(5): f.append((k*5+j,k*5+(j+1)%5,(k+1)*5+(j+1)%5,(k+1)*5+j))
    me.from_pydata(v,[],f); me.uv_layers.new(name='art'); add(me,f'stem{i}',stem)
    out=(P[-1]-P[-2]).normalized(); out=(out+Vector((0,0,-.35))).normalized(); side=out.cross(Vector((0,0,1))).normalized(); up=side.cross(out).normalized(); roll=random.uniform(-.5,.5); side,up=side*math.cos(roll)+up*math.sin(roll),up*math.cos(roll)-side*math.sin(roll)
    me=bpy.data.meshes.new(f'leaf{i}'); v=[];f=[];NU=14;NV=8
    for a in range(NU+1):
        t=a/NU; wd=size*.40*(math.sin(math.pi*min(1,t**.62))**.8)*(1.05-.25*t) if t<1 else 0; back=-.16*size*(1-t)**4
        for bq in range(-NV,NV+1):
            s=bq/NV; p=tip+out*(size*t+back*abs(s)*2.0)+side*(s*wd)+up*(abs(s)**1.5*wd*.42-size*.30*t*t+math.sin(t*9+s*3+i)*size*.012); v.append(p)
    R=2*NV+1
    for a in range(NU):
        for b_ in range(R-1): f.append((a*R+b_,a*R+b_+1,(a+1)*R+b_+1,(a+1)*R+b_))
    me.from_pydata(v,[],f); me.uv_layers.new(name='art'); o=add(me,f'leaf{i}',m); o['two']=1; md=o.modifiers.new('s','SOLIDIFY'); md.thickness=.0007
n=0
for ring,(cnt,rad,hh) in enumerate([(5,.026,.150),(7,.062,.118),(6,.085,.066)]):
    for k in range(cnt):
        a=k/cnt*math.tau+ring*.6+random.uniform(-.25,.25); r=rad*random.uniform(.8,1.15); tip=Vector((PX+math.cos(a)*r*1.2,PY+math.sin(a)*r*.62-.012,hh*random.uniform(.85,1.12))); tip.y=min(tip.y,-.050); leaf(n,Vector((PX+math.cos(a)*.012,PY+math.sin(a)*.012,.075)),tip,random.uniform(.050,.074),random.choice(leafm)); n+=1
# cassettes
dark=mat('shell',(.030,.028,.030),.35); z=0
for i,(r,ox) in enumerate([(.10,0),(-.14,.006),(.32,-.004)]):
    T=Matrix.Translation((1.575+ox,-.150,z))@Matrix.Rotation(r,4,'Z'); lab=mat(f'tape{i}',(1,1,1),.45,img=f'tape{i}.png'); o=box(f'tape{i}',(-.0502,-.0319,0),(.0502,.0319,.0118),[dark,dark],.0012,at=T,seg=2)
    me=o.data; me.materials[1]=lab
    for p in me.polygons: p.material_index=1 if p.normal.z>.9 else 0
    z+=.0121
# one leaning against the rail
T=Matrix.Translation((1.49,-.052,.0))@Matrix.Rotation(.18,4,'Z')@Matrix.Rotation(-.30,4,'X'); lab=mat('tape3',(1,1,1),.45,img='tape0.png'); box('tape3',(-.0502,-.0118,0),(.0502,0,.0638),[dark,lab],.0012,at=T,seg=2)
# ---- light: the glass is a big soft lamp, the candle a small one, the room is nearly dark
def lamp(name,loc,e,size,col,rot=None):
    l=bpy.data.lights.new(name,'AREA' if size else 'POINT'); l.energy=e; l.color=col
    if size: l.shape='RECTANGLE'; l.size,l.size_y=size
    else: l.shadow_soft_size=.0065
    o=bpy.data.objects.new(name,l); o.location=loc
    if rot: o.rotation_euler=rot
    C.objects.link(o); return o
win=lamp('win',(L/2,.004,.62),22,(L*3,1.15),(1,1,1),(-math.pi/2,0,0)); room=lamp('room',(L/2,-1.4,1.3),3.2,(3,2),(1,1,1),(math.radians(48),0,0)); cands=[lamp(f'c{k}',(CAND[0]+k*L,CAND[1],CAND[2]+.012),.55,None,(1,1,1)) for k in (-1,0,1)]
for o in OBJ:
    if o.name in('jar',): o.visible_shadow=False
W=bpy.data.worlds.new('w'); S.world=W; W.use_nodes=True; W.node_tree.nodes['Background'].inputs[0].default_value=(0,0,0,1)
dial=lamp('dial',(RT@Vector((0,-RD/2-.004,.006+RH-.059))),.26,(.36,.07),(1,1,1),(math.pi/2,0,-.09+math.pi)); dial.rotation_euler=(math.radians(90),0,-.09)
# neighbours, so that the light goes on over the ends
for o in list(OBJ):
    for k in (-1,1): q=bpy.data.objects.new(o.name+f'_{k}',o.data); q.location=(k*L,0,0); C.objects.link(q); q.visible_shadow=o.visible_shadow
print('objects',len(OBJ),'faces',sum(len(o.data.polygons) for o in OBJ))
if mode=='look':
    dial.data.color=(1,.6,.25); win.data.color=(.75,.62,.72); [setattr(c.data,'color',(1,.5,.18)) for c in cands]; cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); C.objects.link(co); cam.angle_y=.62; cam.sensor_fit='VERTICAL'; cx=float(sys.argv[3]); co.location=(cx,-1.25,.42); co.rotation_euler=(math.radians(72),0,0); S.camera=co; S.render.resolution_x=1400; S.render.resolution_y=520; S.cycles.samples=40; S.cycles.use_denoising=True; S.view_settings.view_transform='AgX'; S.view_settings.exposure=1.2; S.render.filepath=f'/home/user/lab/out/sill{sys.argv[4]}.png'; bpy.ops.render.render(write_still=True); sys.exit()
exec(open('/home/user/lab/bl/bake.py').read())
