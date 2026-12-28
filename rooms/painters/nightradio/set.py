# Night Radio, the room that stands still: rack, machine, console, lamp, wall. What moves (cartridges, needles, sliders, digits) is drawn by the page. look <n> [spp] | bake <size>
import sys; exec(open('/home/user/lab/nr/base.py').read())
MODE=sys.argv[1]; HV,EZ,DD=.80,.50,1.25; V=Vector; T=Matrix.Translation; RZ=lambda a:Matrix.Rotation(a,4,'Z'); RX=lambda a:Matrix.Rotation(a,4,'X'); D={}
src=open('/home/user/lab/nr/room.py').read(); exec(src[src.index('def cyl('):src.index('walnut=mat(')])
def worn(m,edge,amt=.8,dust=.10,rad=.0035):   # edges rubbed bare, dust where it can lie
    n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']; inp=b.inputs['Base Color']; old=inp.links[0].from_socket if inp.links else None; c0=tuple(inp.default_value)
    bv=n.new('ShaderNodeBevel'); bv.samples=8; bv.inputs['Radius'].default_value=rad; ge=n.new('ShaderNodeNewGeometry'); dt=n.new('ShaderNodeVectorMath'); dt.operation='DOT_PRODUCT'; l.new(bv.outputs[0],dt.inputs[0]); l.new(ge.outputs['True Normal'],dt.inputs[1])
    ns=n.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=55; ns.inputs['Detail'].default_value=6; tc=n.new('ShaderNodeTexCoord'); l.new(tc.outputs['Object'],ns.inputs[0]); mr=n.new('ShaderNodeMapRange'); mr.inputs[1].default_value=.985; mr.inputs[2].default_value=.80; l.new(dt.outputs['Value'],mr.inputs[0]); mu=n.new('ShaderNodeMath'); mu.operation='MULTIPLY'; l.new(mr.outputs[0],mu.inputs[0]); m2=n.new('ShaderNodeMapRange'); m2.inputs[1].default_value=.38; m2.inputs[2].default_value=.60; m2.inputs[4].default_value=amt; l.new(ns.outputs[0],m2.inputs[0]); l.new(m2.outputs[0],mu.inputs[1])
    mx=n.new('ShaderNodeMix'); mx.data_type='RGBA'; l.new(mu.outputs[0],mx.inputs[0]); mx.inputs[7].default_value=(*edge,1)
    if old: l.new(old,mx.inputs[6])
    else: mx.inputs[6].default_value=c0
    sp=n.new('ShaderNodeSeparateXYZ'); l.new(ge.outputs['Normal'],sp.inputs[0]); m3=n.new('ShaderNodeMapRange'); m3.inputs[1].default_value=.5; m3.inputs[2].default_value=1; m3.inputs[4].default_value=dust; l.new(sp.outputs[2],m3.inputs[0]); m4=n.new('ShaderNodeMath'); m4.operation='MULTIPLY'; l.new(m3.outputs[0],m4.inputs[0]); m5=n.new('ShaderNodeMapRange'); m5.inputs[1].default_value=.35; m5.inputs[2].default_value=.7; m5.inputs[3].default_value=.4; l.new(ns.outputs[0],m5.inputs[0]); l.new(m5.outputs[0],m4.inputs[1]); m6=n.new('ShaderNodeMix'); m6.data_type='RGBA'; l.new(m4.outputs[0],m6.inputs[0]); l.new(mx.outputs[2],m6.inputs[6]); m6.inputs[7].default_value=(.34,.31,.27,1); l.new(m6.outputs[2],inp); return m
walnut=worn(mat('walnut',(.125,.058,.028),.40,wood=(9,9,1.3)),(.36,.22,.12)); walh=worn(mat('walh',(.125,.058,.028),.36,wood=(1.3,9,9)),(.36,.22,.12)); steel=worn(mat('steel',(.085,.096,.088),.46,noise=(140,.09)),(.48,.47,.43),.9,.035); alu=worn(mat('alu',(.50,.49,.46),.34,metal=1),(.7,.69,.65),.5); black=worn(mat('black',(.018,.017,.017),.42),(.16,.15,.14),.6); chrome=mat('chrome',(.75,.74,.72),.12,metal=1); brass=mat('brass',(.62,.42,.17),.28,metal=1); bakel=mat('bakel',(.024,.017,.014),.22); rubber=mat('rubber',(.022,.022,.024),.7)
def pic(name,img,rough=.6): return mat(name,(1,1,1),rough,img=img)
def card(name,lo,hi,m,at=None,rot=0,gid=0,uv=None,y=.0008):   # something flat with a picture on it
    cx,cz=(lo[0]+hi[0])/2,(lo[1]+hi[1])/2; w,h=(hi[0]-lo[0])/2,(hi[1]-lo[1])/2; M=T((cx,at,cz))@Matrix.Rotation(rot,4,'Y'); o=box(name,(-w,-y,-h),(w,0,h),[m,m],0,at=M,seg=1); o['glow']=gid
    if uv:
        for l in o.data.uv_layers['art'].data: l.uv=(uv[0]+(uv[2]-uv[0])*l.uv[0],uv[1]+(uv[3]-uv[1])*l.uv[1])
    return o
dymo=pic('dymo','dymo.png',.28); DY=['BACK','PLAY/PAUSE','NEXT','LIKE','SHUFFLE','REPEAT','MUTE','VOLUME','POSITION']
def tag(t,x,z,y,w=.052,rot=None,H=.0054): i=DY.index(t); card('tag_'+t,(x-w/2,z-H),(x+w/2,z+H),dymo,at=y,rot=random.uniform(-.03,.03) if rot is None else rot,uv=(.5-.5*w/.072,1-(i+1)/9+.004,.5+.5*w/.072,1-i/9-.004))
def screw(x,y,z,r=.0036): cyl('screw',(x,y,z),(x,y-.0012,z),r,chrome,16); a=random.uniform(0,3); q=V((math.cos(a),0,math.sin(a)))*r*.75; cyl('slot',V((x,y-.0013,z))-q,V((x,y-.0013,z))+q,.0004,black,4)
# the wall
XL,XR=-1.62,1.66; wallm=mat('wall',(.150,.112,.084),.94,noise=(7,.16)); w0=box('wall',(XL,.10,-.02),(XR,.12,.86),wallm,0); w0['small']=1; hole=mat('hole',(.018,.014,.012),.95)
me=bpy.data.meshes.new('holes'); v=[];f=[]; P=.0135
for i in range(int(.66/P)):
    for j in range(int(.40/P)):
        x=.957+i*P; z=.47+j*P; k=len(v); v+=[(x-math.cos(q/7*math.tau)*.0028,.0994,z+math.sin(q/7*math.tau)*.0028) for q in range(7)]; f.append(tuple(range(k,k+7)))
me.from_pydata(v,[],f); me.uv_layers.new(name='art'); add(me,'holes',hole); board=worn(mat('board',(.185,.150,.112),.9,noise=(30,.10)),(.30,.25,.19),.5); box('tile',(.948,.0995,.462),(1.64,.108,.86),board,.001)
# the rack: seven columns of eight; the three on the right are what an ordinary window shows
X0,PX,NC,NL,Z0,PZ,NR=.035,.2993,3,-4,.272,.0525,8; CW,CH,CD=.274,.0445,.082; lx=lambda c:X0+c*PX; D.update(rack=[X0,PX,NC,NL,Z0,PZ,NR],cart=[CW,CH,CD])
box('rackback',(lx(NL)-.02,.084,Z0-.03),(lx(NC)+.012,.10,Z0+NR*PZ+.03),mat('dark',(.016,.015,.014),.8),0)['small']=1
for c in range(NL,NC+1): x=lx(c)-.0125; box(f'up{c}',(x-.0055,-.009,Z0-.012),(x+.0055,.09,Z0+NR*PZ+.006),steel,.0014)
rails=mat('rails',(.075,.082,.076),.5,noise=(120,.09))
for r in range(NR+1): z=Z0+r*PZ-.0032; box(f'rail{r}',(lx(NL)-.012,-.006,z-.0012),(lx(NC)-.012,.085,z+.0004),rails,.0004,seg=1)
EX=lx(NC)-.018; box('side1',(EX+.002,-.016,Z0-.036),(EX+.024,.095,Z0+NR*PZ+.030),walnut,.0035); box('racktop',(lx(NL)-.034,-.018,Z0+NR*PZ+.006),(EX+.024,.095,Z0+NR*PZ+.030),walh,.0035); box('rackfoot',(lx(NL)-.034,-.020,Z0-.036),(EX+.024,.095,Z0-.012),walh,.0035); D['top']=Z0+NR*PZ+.030
stick=pic('sticker','sticker.png',.45); card('sticker',(.035,Z0-.0345),(.0835,Z0-.0137),stick,at=-.0205,rot=.02)
# the machine
M0,M1,N0,N1=.982,1.392,.214,.462; box('deck',(M0,-.050,N0),(M1,.095,N1),[walnut,pic('plate','plate.png',.36)],.003); box('decktop',(M0-.013,-.058,N1),(M1+.013,.095,N1+.013),walh,.0035); [box(f'ds{i}',(x,-.057,N0-.004),(x+.013,.095,N1+.004),walnut,.0035) for i,x in enumerate((M0-.013,M1))]
sx=(M0+M1)/2; sz=.349; box('slotrim',(sx-CW/2-.012,-.057,sz-.0295),(sx+CW/2+.012,-.047,sz+.0295),chrome,.003); box('slot',(sx-CW/2-.004,-.0585,sz-.0245),(sx+CW/2+.004,-.0495,sz+.0245),mat('gap',(.006,.006,.006),.9),.001); D['slot']=[sx,-.100,sz-.0218]
KEYS=[]; cap=mat('cap',(.62,.56,.44),.24)
def key(gid,x,z,w,h,y): box(f'kr{gid}',(x-w-.005,y-.007,z-h-.005),(x+w+.005,y+.002,z+h+.005),black,.002); o=box(f'k{gid}',(x-w,y-.0145,z-h),(x+w,y-.002,z+h),cap,.0036); o['glow']=gid; KEYS.append([gid,x,z,w,h,y-.0145])
for i,t in enumerate(('BACK','PLAY/PAUSE','NEXT')): x=sx+(i-1)*.128; key(4+i,x,.2705,.035,.0205,-.050); tag(t,x+random.uniform(-.003,.003),.2325,-.0505,w=.062,H=.0066)
tapem=mat('tape',(.62,.54,.36),.5); card('note0',(1.300,.404),(1.366,.4655),pic('note0','note0.png',.85),at=-.0512,rot=-.07); card('log',(1.424,.268),(1.60,.393),pic('log','log.png',.85),at=.0985,rot=.03)
card('notep',(.9455,.624),(1.0135,.7205),pic('poster','poster.png',.8),at=.0985,rot=-.035); [cyl('pin',(x,.0975,z),(x,.0925,z),.0026,mat('pinm',(.55,.05,.03),.25),12) for x,z in((.9495,.7165),(1.0065,.7135))]
# the console
box('desk',(XL,-.4,-.03),(XR,.12,0),walh,.004)['small']=1; BY=-.085; box('bridge',(XL,BY,.0),(XR,.02,.205),steel,.004); box('btop',(XL,BY-.014,.203),(XR,.03,.215),walh,.0045)
VU=[]
for i,x in enumerate((.165,.367)):
    z=.108; box(f'vr{i}',(x-.098,BY-.013,z-.069),(x+.098,BY+.002,z+.069),black,.005); card(f'vu{i}',(x-.084,z-.056),(x+.084,z+.056),pic(f'vu{i}',f'vu{i}.png',.6),at=BY-.0132,gid=1+i,y=.0004); box(f'vf{i}',(x-.086,BY-.0195,z-.062),(x+.086,BY-.008,z-.044),black,.003); VU.append([x,z,.084,.056,BY-.0138]); [screw(x+a*.091,BY-.013,z+b*.062,.0032) for a in(-1,1) for b in(-1,1)]
def panel(n,x0,x1,z0=.012,z1=.194): box(n,(x0,BY-.0042,z0),(x1,BY+.002,z1),alu,.0022); box(n+'i',(x0+.004,BY-.0056,z0+.004),(x1-.004,BY-.002,z1-.004),pan,.0015); [screw(x,BY-.0056,z) for x in(x0+.011,x1-.011) for z in(z0+.011,z1-.011)]
pan=worn(mat('pan',(.066,.080,.074),.5,noise=(150,.08)),(.45,.44,.40),.8,.05); mk=mat('mk',(.66,.62,.50),.6); panel('p0',.482,1.098); panel('p1',1.118,1.366); FY=BY-.0056
P0,P1,PZ_=.522,1.058,.066; box('groove',(P0-.006,FY-.0008,PZ_-.0022),(P1+.006,FY+.001,PZ_+.0022),mat('gr',(.004,.004,.004),.9),0); [box(f'm{k}',(P0+(P1-P0)*k/40-.0005,FY-.0006,PZ_+.011),(P0+(P1-P0)*k/40+.0005,FY+.0005,PZ_+(.021 if k%5==0 else .015)),mk,0,seg=1) for k in range(41)]; tag('POSITION',.790,.030,FY,w=.071); D['pos']=[P0,P1,PZ_,FY]
box('ledrim',(.504,BY-.011,.110),(.732,BY+.002,.172),black,.004); card('led',(.511,.117),(.725,.165),mat('ledg',(.02,.012,.008),.12),at=BY-.0112,gid=12,y=.0004); D['led']=[.511,.117,.725,.165,BY-.0116]
for i,t in enumerate(('LIKE','SHUFFLE','REPEAT')): x=.796+i*.098; key(8+i,x,.150,.026,.0165,FY); tag(t,x,.1185,FY,w=.068 if i else .050,H=.0062)
V0,V1,VX=.050,.170,1.180; box('vgroove',(VX-.0024,FY-.0008,V0-.006),(VX+.0024,FY+.001,V1+.006),bpy.data.materials['gr'],0); [box(f'v{k}',(VX-.030,FY-.0006,V0+(V1-V0)*k/20-.0005),(VX-(.014 if k%5==0 else .020),FY+.0005,V0+(V1-V0)*k/20+.0005),mk,0,seg=1) for k in range(21)]; tag('VOLUME',VX+.004,.0285,FY,w=.062); D['vol']=[VX,V0,V1,FY]; key(11,1.292,.120,.028,.0185,FY); tag('MUTE',1.292,.084,FY,w=.046)
D['keys']=KEYS; D['vu']=VU
# more of the console for wide windows: switches in rows, plugs, a loop of cable
prof=[(.0205,0),(.0205,.004),(.0175,.0055),(.0160,.020),(.0145,.0225),(.0001,.0230)]; tick=mat('tick',(.8,.76,.66),.5)
for i in range(14):
    x=-.075-.105*(i//2); z=.150 if i%2 else .066; lathe(f'kn{i}',prof,mat(f'knr{i}',(.30,.03,.02),.3) if i%5==0 else bakel,0,0,n=40).data.transform(T((x,BY,z))@RX(math.pi/2)); a=random.uniform(.4,2.7); d=V((math.cos(a),0,math.sin(a))); c=V((x,BY-.0233,z)); cyl(f'tk{i}',c+d*.005,c+d*.0145,.0009,tick,6)
def cable(n,pts,r,m):
    cu=bpy.data.curves.new(n,'CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=3; cu.resolution_u=20; s=cu.splines.new('NURBS'); s.points.add(len(pts)-1); s.use_endpoint_u=True; s.order_u=4
    for q,p in zip(s.points,pts): q.co=(*p,1)
    c=bpy.data.objects.new(n+'c',cu); C.objects.link(c); me=bpy.data.meshes.new_from_object(c.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(c)
    if me.uv_layers: me.uv_layers[0].name='art'
    else: me.uv_layers.new(name='art')
    return add(me,n,m)
cable('cord',[(1.385,.06,.480),(1.45,.06,.49),(1.47,.05,.40),(1.455,-.02,.30),(1.44,-.04,.235),(1.47,-.03,.222),(1.62,0,.225)],.0032,rubber); cable('cord2',[(.945,.08,.30),(.962,.05,.262),(.955,-.02,.226),(.90,-.06,.219),(.84,-.05,.2185),(.82,-.02,.2185),(.86,.01,.2185)],.0028,mat('cordr',(.22,.025,.018),.55)); cyl('plug',(.86,.01,.2188),(.885,.012,.2188),.0052,chrome,16)
cyl('pencil',(.52,-.062,.2190),(.655,-.076,.2190),.0036,mat('pencil',(.62,.33,.05),.45),6); cyl('pencilt',(.655,-.076,.2190),(.668,-.0773,.2190),.0036,mat('wood2',(.55,.40,.24),.7),6,.0006); cyl('pencile',(.508,-.0608,.2190),(.52,-.062,.2190),.0037,mat('eraser',(.55,.20,.16),.8),12)
# masking tape along the top, for what's written there; the page writes on it
# a ring somebody's coffee left, and a drop beside it
stain=mat('stain',(.030,.014,.007),.25)
def ring(n,cx,cy,r0,wd,a0=0,a1=math.tau):
    v=[];f=[]; N=64
    for i in range(N+1):
        a=a0+(a1-a0)*i/N; w=wd*(.55+.45*math.sin(a*3.1+cx*40)*math.sin(a*1.3+1)); v+=[(cx+math.cos(a)*(r0-w),cy+math.sin(a)*(r0-w),.2153),(cx+math.cos(a)*(r0+w),cy+math.sin(a)*(r0+w),.2153)]
        if i: k=2*i; f.append((k-2,k-1,k+1,k))
    m=bpy.data.meshes.new(n); m.from_pydata(v,[],f); m.uv_layers.new(name='art'); add(m,n,stain)
ring('ring',.300,-.050,.036,.0022,.4,6.0); ring('ring2',.322,-.036,.036,.0012,2.0,4.4); ring('drop',.368,-.062,.0012,.0012)
# the clock: its hands are drawn by the page, they show the real time
CKX,CKZ,CKR=1.030,.548,.052; o=lathe('ckrim',[(CKR+.0002,.0),(CKR+.006,.0),(CKR+.0075,.010),(CKR+.004,.017),(CKR-.001,.0165),(CKR-.0015,.009)],black,0,0,n=72); o.data.transform(T((CKX,.0990,CKZ))@RX(math.pi/2)); card('ckface',(CKX-CKR,CKZ-CKR),(CKX+CKR,CKZ+CKR),pic('clock','clock.png',.5),at=.0905,gid=14,y=.0004); D['clock']=[CKX,CKZ,CKR]
# the lamp
pts=[V((1.372,.045,.476)),V((1.400,.035,.55)),V((1.408,-.02,.686)),V((1.26,-.09,.706)),V((1.110,-.110,.674))]; cable('neck',pts,.0050,brass); cyl('foot',(1.372,.045,.475),(1.372,.045,.484),.036,brass,48); cyl('footk',(1.372,.045,.484),(1.372,.045,.492),.010,brass,24)
sh=worn(mat('shade',(.012,.090,.052),.20),(.40,.37,.30),.8,.16); inn=mat('inner',(.80,.76,.66),.5); SHM=T((1.096,-.110,.660))@Matrix.Rotation(math.radians(38),4,'Y')@RX(math.radians(14)); sp=[(.010,.022),(.020,.020),(.028,.010),(.050,-.018),(.064,-.052),(.066,-.056)]
o=lathe('shade',sp,sh,0,0,n=64); o.data.transform(SHM); o=lathe('shadein',[(r-.0016,h-.001) for r,h in sp],inn,0,0,n=64); o.data.transform(SHM); o['glow']=13
o=lathe('bulb',[(.0001,-.052),(.012,-.049),(.018,-.038),(.016,-.024),(.009,-.010),(.0001,-.008)],mat('bulbm',(.9,.8,.6),.3),0,0,n=24); o.data.transform(SHM); o['glow']=3; BP=SHM@V((0,0,-.040)); D['lamp']=[*BP]; D['lampd']=[*(SHM.to_3x3()@V((0,0,-1)))]
box('airbox',(1.118,.052,.494),(1.330,.10,.574),black,.004); card('air',(1.126,.5015),(1.322,.5665),pic('onairm','onair.png',.25),at=.0518,gid=7,y=.0006); D['air']=[1.224,.05,.534]; [screw(x,.0518,z,.003) for x in(1.1225,1.3255) for z in(.498,.570)]
src2=src[src.index('def lamp('):src.index("b=SHM@")]; exec(src2)
L1=lamp('bulbl',BP,6.2,None,(1,1,1)); L2=lamp('air',(1.224,.03,.534),.32,(.19,.06),(1,1,1),(math.radians(90),0,0)); L3=[lamp('room',(.2,-1.5,1.1),4.2,(1.6,1.),(1,1,1),(math.radians(58),0,math.radians(-8))),lamp('moon',(2.3,-.7,.8),2.6,(.6,1.1),(1,1,1),(math.radians(80),0,math.radians(66)))]+[lamp(f'vul{i}',(x,BY-.02,.108),.07,(.15,.09),(1,1,1),(math.radians(90),0,0)) for i,x in enumerate((.165,.367))]
[setattr(q.data,'color',c) for q,c in zip(L3,((1,.74,.50),(.36,.55,1),(1,.68,.3),(1,.68,.3)))]
W=bpy.data.worlds.new('w'); S.world=W; W.use_nodes=True; W.node_tree.nodes['Background'].inputs[0].default_value=(0,0,0,1)
print('objects',len(OBJ),'faces',sum(len(o.data.polygons) for o in OBJ),flush=True)
if MODE=='look':
    L1.data.color=(1,.66,.34); L2.data.color=(1,.07,.03); cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); C.objects.link(co); cam.sensor_fit='VERTICAL'; cam.angle_y=2*math.atan(HV/2/DD); co.location=(1.425-HV*16/9/2,-DD,EZ); co.rotation_euler=(math.radians(90),0,0); cam.shift_y=(.38-EZ)/HV; S.camera=co; S.render.resolution_x=1600; S.render.resolution_y=900; S.cycles.samples=int(sys.argv[3]); S.cycles.use_denoising=True; S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'; S.view_settings.exposure=1.0; S.render.filepath=f'/home/user/lab/out/nr{sys.argv[2]}.png'; bpy.ops.render.render(write_still=True); sys.exit()
SIZE=int(sys.argv[2]); exec(open('/home/user/lab/nr/bake.py').read())
