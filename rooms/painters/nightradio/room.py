# Night Radio: the wall of cartridges, the machine that plays them, the console with its meters, and the light. look <suffix> [samples]
exec(open('/home/user/lab/nr/base.py').read())
W0,HV,EZ,DD=1.44,.80,.50,1.25; V=Vector; T=Matrix.Translation; RZ=lambda a:Matrix.Rotation(a,4,'Z'); RX=lambda a:Matrix.Rotation(a,4,'X')
def emis(name,col,e,img=None):
    m=mat(name,(0,0,0),.3); n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']; b.inputs['Emission Strength'].default_value=e; b.inputs['Emission Color'].default_value=(*col,1)
    if img: t=n.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(os.path.abspath('nr/'+img)); u=n.new('ShaderNodeUVMap'); u.uv_map='art'; l.new(u.outputs[0],t.inputs[0]); l.new(t.outputs[0],b.inputs['Emission Color'])
    return m
def cyl(name,a,b,r,m,n=20,r2=None):
    a=V(a);b=V(b);d=b-a; me=bpy.data.meshes.new(name); bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=n,radius1=r,radius2=r if r2 is None else r2,depth=d.length); bm.loops.layers.uv.new('art'); bm.transform(T((a+b)/2)@d.to_track_quat('Z','Y').to_matrix().to_4x4()); bm.to_mesh(me); bm.free(); return add(me,name,m)
walnut=mat('walnut',(.125,.058,.028),.38,wood=(9,9,1.3)); walh=mat('walh',(.125,.058,.028),.34,wood=(1.3,9,9)); steel=mat('steel',(.055,.062,.060),.42,noise=(60,.25)); alu=mat('alu',(.50,.49,.46),.34,metal=1); black=mat('black',(.018,.017,.017),.38); rubber=mat('rubber',(.02,.02,.02),.75); chrome=mat('chrome',(.75,.74,.72),.12,metal=1); brass=mat('brass',(.62,.42,.17),.28,metal=1)
# the wall: painted boards of soft stuff with holes in them, as studios have
wallm=mat('wall',(.135,.105,.082),.92,noise=(9,.12)); box('wall',(-.6,.10,-.2),(2.1,.14,1.3),wallm,0)
hole=mat('hole',(.02,.016,.013),.95); 
me=bpy.data.meshes.new('holes'); v=[];f=[]
for i in range(int(1.6/.0125)):
    for j in range(int(.42/.0125)):
        x=.94+i*.0125; z=.42+j*.0125
        if x>1.62 or (i%24==0) or (j%24==0): continue
        k=len(v); v+=[(x+math.cos(q/8*math.tau)*.0026,.0995,z+math.sin(q/8*math.tau)*.0026) for q in range(8)]; f.append(tuple(range(k,k+8)))
me.from_pydata(v,[],f); me.uv_layers.new(name='art'); add(me,'holes',hole)
for i in range(5):
    x=.94+i*.30-.003; box(f'seam{i}',(x,.0985,.2),(x+.0035,.1003,1.),hole,0)
# the rack
X0,PX,NC,Z0,PZ,NR=.035,.2245,4,.272,.0505,8; Y=.0
cart=[mat('ivory',(.60,.53,.40),.36,noise=(40,.08)),mat('smoke',(.10,.095,.09),.30),mat('grey',(.26,.27,.26),.36),mat('blue',(.05,.10,.16),.34)]; lab=mat('labels',(1,1,1),.62,img='labels.png')
box('rackback',(X0-.02,.085,Z0-.03),(X0+NC*PX+.012,.10,Z0+NR*PZ+.03),steel,.001)
for c in range(NC+1): x=X0-.0085+c*PX; box(f'up{c}',(x-.0045,-.008,Z0-.012),(x+.0045,.09,Z0+NR*PZ+.008),steel,.0012)
box('side0',(X0-.034,-.014,Z0-.034),(X0-.013,.095,Z0+NR*PZ+.030),walnut,.003); box('side1',(X0+NC*PX-.004,-.014,Z0-.034),(X0+NC*PX+.017,.095,Z0+NR*PZ+.030),walnut,.003); box('racktop',(X0-.034,-.016,Z0+NR*PZ+.008),(X0+NC*PX+.017,.095,Z0+NR*PZ+.030),walh,.003); box('rackfoot',(X0-.034,-.018,Z0-.034),(X0+NC*PX+.017,.095,Z0-.012),walh,.003)
CARTS=[]
for c in range(NC):
    for r in range(NR+1): z=Z0+r*PZ-.0030; box(f'rail{c}_{r}',(X0+c*PX-.004,-.006,z-.0012),(X0+(c+1)*PX-.013,.085,z+.0004),steel,.0004,seg=1)
    for r in range(NR):
        k=c*NR+r
        if k in (13,): continue   # the one that plays is in the machine
        x=X0+c*PX+.0022; z=Z0+r*PZ-.0022; out=random.uniform(-.004,.006)+(.012 if random.random()<.08 else 0); M=T((x+.1015+random.uniform(-.0016,.0016),-.002-out,z))@RZ(random.uniform(-.012,.012)); body=random.choice([cart[0]]*3+[cart[1]]*3+cart[2:])
        box(f'cart{k}',(-.1015,0,0),(.1015,.082,.0425),body,.0026,at=M,seg=2); o=box(f'lab{k}',(-.0945,-.0009,.0040),(.0945,.0002,.0388),[lab,lab],.0002,at=M,seg=1); o['glow']=1; i=k%36; uv=o.data.uv_layers['art'].data
        for l in uv: l.uv=((min(max(l.uv[0],.004),.996)+i%4)/4,(min(max(l.uv[1],.004),.996)+8-i//4)/9)
        CARTS.append((k,M))
# the machine that plays them
MX0,MX1,MZ0,MZ1=.985,1.385,.215,.460; plate=mat('plate',(1,1,1),.36,img='plate.png'); box('deck',(MX0,-.050,MZ0),(MX1,.095,MZ1),[walnut,plate],.004); box('decktop',(MX0-.008,-.055,MZ1),(MX1+.008,.095,MZ1+.012),walh,.003); [box(f'deckside{i}',(x,-.055,MZ0-.004),(x+.012,.095,MZ1+.004),walnut,.003) for i,x in enumerate((MX0-.012,MX1))]
sx=(MX0+MX1)/2; sz=.342; box('slotrim',(sx-.114,-.056,sz-.030),(sx+.114,-.046,sz+.030),chrome,.003); box('slot',(sx-.107,-.058,sz-.0245),(sx+.107,-.049,sz+.0245),black,.001)
M=T((sx,-.094,sz-.0213)); box('playcart',(-.1015,0,0),(.1015,.05,.0425),cart[0],.0026,at=M,seg=2); o=box('playlab',(-.0945,-.0009,.0040),(.0945,.0002,.0388),[lab,lab],.0002,at=M,seg=1); o['glow']=2
for l in o.data.uv_layers['art'].data: l.uv=((min(max(l.uv[0],.004),.996)+1)/4,(min(max(l.uv[1],.004),.996)+8-3)/9)
for i,(x,c,e) in enumerate(((470/2220,(1,.50,.13),.30),(.5,(.10,1,.30),.85),(1750/2220,(1,.50,.13),.30))):
    x=MX0+(MX1-MX0)*x; box(f'keyrim{i}',(x-.040,-.056,MZ0+.030),(x+.040,-.046,MZ0+.083),black,.003); m=emis(f'lit{i}',c,e); m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(*[q*.5 for q in c],1); box(f'key{i}',(x-.035,-.064,MZ0+.034),(x+.035,-.050,MZ0+.079),m,.0045)['glow']=4+i
# the console
box('desk',(-.5,-.9,-.03),(2.0,.12,0),walh,.004); BY=-.085
box('bridge',(-.10,BY,.0),(1.56,.02,.205),steel,.006); box('bridgetop',(-.11,BY-.012,.203),(1.57,.03,.214),walh,.004)
for i,x in enumerate((.36,.565)):
    z=.112; box(f'vurim{i}',(x-.094,BY-.010,z-.064),(x+.094,BY+.002,z+.064),black,.005); vm=emis(f'vu{i}',(1,.60,.24),.42,img=f'vu{i}.png'); box(f'vu{i}',(x-.084,BY-.0112,z-.054),(x+.084,BY-.0085,z+.056),[black,vm],.0005,seg=1)['glow']=7
    a=math.radians(90+(18,8)[i]); p=V((x,BY-.0135,z-.058)); cyl(f'needle{i}',p,p+V((math.cos(a)*.098,0,math.sin(a)*.098)),.0009,black,8); box(f'vufoot{i}',(x-.086,BY-.018,z-.060),(x+.086,BY-.008,z-.040),black,.003)
knobs=[(.09,.150),(.17,.150),(.09,.070),(.17,.070),(.735,.150),(.815,.150),(.735,.070),(.815,.070)]+[]
prof=[(.0205,0),(.0205,.004),(.0175,.0055),(.0160,.020),(.0145,.0225),(.0001,.0230)]
for i,(x,z) in enumerate(knobs):
    big=1. if i<8 else .82; o=lathe(f'knob{i}',[(r*big,h) for r,h in prof],black if i%5 else mat(f'kred{i}',(.30,.03,.02),.3),0,0,n=48); M=T((x,BY,z))@RX(math.pi/2); o.data.transform(M); a=random.uniform(.4,2.7); d=V((math.cos(a),0,math.sin(a))); c=V((x,BY-.0232*1.,z)); cyl(f'tick{i}',c+d*.005,c+d*.0145*big,.0009,mat('tick',(.8,.76,.66),.5) if i==0 else bpy.data.materials['tick'],6); lathe(f'skirt{i}',[(.0235*big,0),(.0235*big,.0014),(.0001,.0015)],alu,0,0,n=48).data.transform(M)
# the faders, standing in the bridge: the red one is the volume
strip=mat('strip',(1,1,1),.6,img='strip.png'); box('pan',(.915,BY-.004,.014),(1.410,BY+.002,.196),alu,.003); box('pan2',(.919,BY-.0052,.018),(1.406,BY-.002,.192),mat('panel',(.040,.046,.045),.48,noise=(70,.2)),.002); box('scribble',(.925,BY-.0064,.020),(1.400,BY-.005,.038),[strip,strip],.0002,seg=1)
for i in range(5):
    x=.966+i*.098; h=[.62,.78,.70,.15,.45,.12][i]; box(f'groove{i}',(x-.0022,BY-.0062,.050),(x+.0022,BY-.0050,.160),black,0); z=.054+h*.100
    for k in range(9): box(f'mark{i}_{k}',(x-.019,BY-.0060,.0545+k*.0125),(x-(.009 if k%4==0 else .013),BY-.0050,.0555+k*.0125),mat('mk',(.70,.66,.55),.6) if i+k==0 else bpy.data.materials['mk'],0,seg=1)
    cap=mat('capr',(.42,.030,.018),.3) if i==0 else mat(f'cap{i}',[(.62,.57,.46),(.045,.045,.045)][i%2],.34); box(f'cap{i}',(x-.0125,BY-.024,z-.0095),(x+.0125,BY-.0055,z+.0095),cap,.0036); box(f'capl{i}',(x-.0126,BY-.0246,z-.0007),(x+.0126,BY-.0230,z+.0007),mat('capw',(.85,.82,.74),.4) if i==0 else bpy.data.materials['capw'],0)
    c=(.12,1,.32) if i<3 else (1,.45,.06); on=i in(0,1,2,4); cyl(f'led{i}',(x,BY,.177),(x,BY-.009,.177),.0040,emis(f'led{i}',c,2.2 if on else .05),16)
# the lamp: a green shade on a bent neck, standing on the machine; it is what lights the wall
LX,LZ=1.045,.655; pts=[V((1.375,.045,.472)),V((1.40,.035,.62)),V((1.41,-.02,.80)),V((1.24,-.10,.80)),V((1.112,-.115,.728))]
cu=bpy.data.curves.new('neck','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.0052; cu.bevel_resolution=5; cu.resolution_u=24; sp_=cu.splines.new('NURBS'); sp_.points.add(len(pts)-1); sp_.use_endpoint_u=True; sp_.order_u=4
for q,p in zip(sp_.points,pts): q.co=(*p,1)
co_=bpy.data.objects.new('neckc',cu); C.objects.link(co_); me=bpy.data.meshes.new_from_object(co_.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(co_); (me.uv_layers.new(name='art') if not me.uv_layers else setattr(me.uv_layers[0],'name','art')); add(me,'neck',brass)
cyl('foot',(1.375,.045,.472),(1.375,.045,.481),.036,brass,48)
sh=mat('shade',(.015,.10,.060),.18); inn=mat('inner',(.80,.76,.66),.5); SHM=T((1.10,-.115,.716))@Matrix.Rotation(math.radians(38),4,'Y')@RX(math.radians(14)); sp=[(.010,.022),(.020,.020),(.028,.010),(.050,-.018),(.064,-.052),(.066,-.056)]
o=lathe('shade',sp,sh,0,0,n=64); o.data.transform(SHM); o=lathe('shadein',[(r-.0016,h-.001) for r,h in sp],inn,0,0,n=64); o.data.transform(SHM)
bulb=emis('bulb',(1,.70,.36),42); o=lathe('bulb',[(.0001,-.052),(.012,-.049),(.018,-.038),(.016,-.024),(.009,-.010),(.0001,-.008)],bulb,0,0,n=24); o.data.transform(SHM); o['glow']=3
# ON AIR
onm=emis('onair',(1,.1,.05),1.15,img='onair.png'); box('airbox',(1.105,.055,.520),(1.315,.10,.600),black,.004); box('air',(1.112,.052,.527),(1.308,.058,.593),[black,onm],.001,seg=1)['glow']=8
# headphones hung on the rack's side would hide names: they lie on the console
def lamp(name,loc,e,size,col,rot=None,spot=None):
    l=bpy.data.lights.new(name,'SPOT' if spot else 'AREA' if size else 'POINT'); l.energy=e; l.color=col
    if spot: l.spot_size=spot; l.spot_blend=.75; l.shadow_soft_size=.02
    elif size: l.shape='RECTANGLE'; l.size,l.size_y=size
    else: l.shadow_soft_size=.014
    o=bpy.data.objects.new(name,l); o.location=loc
    if rot: o.rotation_euler=rot
    C.objects.link(o); return o
b=SHM@V((0,0,-.040)); lamp('bulbl',b,6.2,None,(1,.66,.34)); lamp('air',(1.21,.03,.56),.20,(.19,.06),(1,.07,.03),(math.radians(90),0,0)); [lamp(f'vul{i}',(x,BY-.02,.112),.10,(.15,.09),(1,.68,.32),(math.radians(90),0,0)) for i,x in enumerate((.36,.565))]
lamp('room',(.2,-1.5,1.1),3.6,(1.4,1.),(1,.72,.48),(math.radians(58),0,math.radians(-8))); lamp('moon',(2.3,-.5,.9),3.5,(.5,1.1),(.38,.56,1),(math.radians(75),0,math.radians(72)))
W=bpy.data.worlds.new('w'); S.world=W; W.use_nodes=True; W.node_tree.nodes['Background'].inputs[0].default_value=(.004,.005,.008,1)
print('objects',len(OBJ),'faces',sum(len(o.data.polygons) for o in OBJ))
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); C.objects.link(co); cam.sensor_fit='VERTICAL'; cam.angle_y=2*math.atan(HV/2/DD); co.location=(W0/2-.01,-DD,EZ); co.rotation_euler=(math.radians(90),0,0); cam.shift_y=(.38-EZ)/HV; S.camera=co; cam.dof.use_dof=True; cam.dof.focus_distance=DD; cam.dof.aperture_fstop=5.6
S.render.resolution_x=1600; S.render.resolution_y=900; S.cycles.samples=int(sys.argv[3]) if len(sys.argv)>3 else 48; S.cycles.use_denoising=True; S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'; S.view_settings.exposure=1.0; S.render.filepath=f'/home/user/lab/out/nr{sys.argv[2]}.png'; bpy.ops.render.render(write_still=True)
