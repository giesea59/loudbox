# what floats and what stands in the water; then the pictures
NAMED=[(-1.30,1.36,.205),(-.93,1.60,.185),(-1.46,1.79,.205),(-1.04,2.02,.20),(-1.66,2.22,.19),(-.60,1.23,.165),(-.50,2.08,.185),(-.12,2.27,.20),(.27,2.10,.195),(.16,2.50,.165),(.66,2.22,.185),(1.24,1.60,.175),(.98,2.02,.165),(-1.98,1.46,.205),(-2.02,1.98,.20),(-2.46,1.74,.205),(-2.44,2.26,.19),(-2.90,2.02,.205),(-1.86,2.60,.16),(-2.70,1.36,.17)]
STEP=[(.12,1.32,.165),(.50,1.47,.175),(.885,1.63,.165)]
pr=random.Random(17); PADS=[dict(x=x,y=y,r=r*pr.uniform(.97,1.03),named=1,lift=.010+.004*(i%3)) for i,(x,y,r) in enumerate(NAMED)]
def openw(x,y,m=0):
    if land(x,y)>-.05-m or y<1.10+.165*x+m*.6: return False
    if any(math.hypot(x-a,(y-b)*1.05)<c+m+.02 for a,b,c in STEP): return False
    return True
KOIW=[(-.33,1.55,.30),(-.75,1.86,.10),(.62,1.84,.16),(-1.95,1.72,.09),(-.02,1.72,.18)]
n=0
for _ in range(6000):
    a=pr.choice(NAMED); q=pr.random()*math.tau; r=.030+.075*pr.random()**1.5; d=a[2]+r*pr.uniform(.35,1.5)+(.0 if pr.random()<.75 else .15*pr.random()); x,y=a[0]+math.cos(q)*d,a[1]+math.sin(q)*d
    if not openw(x,y,r) or any(math.hypot(x-c[0],y-c[1])<c[2]+r*.6 for c in KOIW): continue
    if any(math.hypot(x-p['x'],y-p['y'])<p['r']+r*(.35 if p['named'] else .80) for p in PADS): continue
    PADS.append(dict(x=x,y=y,r=r,named=0,lift=.003+.004*pr.random())); n+=1
    if n>95: break
PT=[]
for k in range(8):
    q=np.load(f'/home/user/lab/pd/pool/pp{k}.npz'); a,h=q['a'],q['h']; PT.append((img(f'pa{k}',a),img(f'ph{k}',np.repeat(h[...,None],3,2),True)))
def pad(i,p):
    k=i%8; r=random.Random(300+i); f0=r.random(); m=mat(f'pad{i}',.40,im=PT[k][0],bump=PT[k][1],bs=.0045,trans=.22,coat=.10); n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']; s0=b.inputs['Base Color'].links[0].from_socket
    tint=[(.62,.78,.62),(.80,.86,.52),(.50,.72,.60),(1.0,.86,.46),(.66,.84,.50),(.56,.70,.44)][r.randrange(6)]; tint=tuple(c*r.uniform(.72,.98) for c in tint)
    mx=n.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1; l.new(s0,mx.inputs[6]); mx.inputs[7].default_value=(*tint,1); s=mx.outputs[2]
    # old leaves turn bronze from the rim; the underside is wine red
    uv=n.new('ShaderNodeUVMap'); uv.uv_map='u'; sb=n.new('ShaderNodeVectorMath'); sb.operation='DISTANCE'; sb.inputs[1].default_value=(.5,.5,0); l.new(uv.outputs[0],sb.inputs[0]); ns=n.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=5; ns.inputs['Detail'].default_value=6; l.new(uv.outputs[0],ns.inputs[0]); ad=n.new('ShaderNodeMath'); ad.operation='MULTIPLY_ADD'; ad.inputs[1].default_value=.30; l.new(ns.outputs[0],ad.inputs[0]); l.new(sb.outputs['Value'],ad.inputs[2]); mr=n.new('ShaderNodeMapRange'); mr.inputs[1].default_value=.60-.16*f0*f0; mr.inputs[2].default_value=.70; mr.inputs[4].default_value=.85; l.new(ad.outputs[0],mr.inputs[0]); m2=n.new('ShaderNodeMix'); m2.data_type='RGBA'; l.new(mr.outputs[0],m2.inputs[0]); l.new(s,m2.inputs[6]); m2.inputs[7].default_value=(.20,.085,.022,1); s=m2.outputs[2]
    ge=n.new('ShaderNodeNewGeometry'); m3=n.new('ShaderNodeMix'); m3.data_type='RGBA'; l.new(ge.outputs['Backfacing'],m3.inputs[0]); l.new(s,m3.inputs[6]); m3.inputs[7].default_value=(.17,.045,.040,1); s=m3.outputs[2]; l.new(s,b.inputs['Base Color']); [l.new(s,q.inputs[0]) for q in n if q.type=='BSDF_TRANSLUCENT']
    no=r.choice((math.pi*.5,math.pi*.5,.35,math.pi-.35))+r.uniform(-.55,.55) if p['named'] else r.random()*math.tau; gap=.045+.07*r.random(); lip=r.random(); ph=[r.random()*9 for _ in range(4)]; curl=(r.random()<(.30 if p['named'] else .30)); ca=no+math.pi+r.uniform(-1.6,1.6) if not p['named'] else r.choice((.3,2.8,1.6))+r.uniform(-.4,.4); R0=p['r']
    def f(u,v):
        a=no+gap+(math.tau-2*gap)*u; q=v**.8; rr=q*(1+.016*math.sin(3*a+ph[0])+.012*math.sin(7*a+ph[1])+.006*math.sin(17*a+ph[2])); e=min(1,min(u,1-u)*22); rr*=.90+.10*e**.5; o=max(0,(q-.80)/.20)
        z=(.020*math.sin(2*a+ph[3])*q+.014*math.sin(5*a+ph[0])*q**3+(.02+.05*lip*max(0,math.sin(a+ph[1])))*o*o)
        if curl: w=max(0,math.cos(a-ca))**3*max(0,(q-.55)/.45)**2; z+=w*.42; rr*=1-.30*w
        return (rr*math.cos(a),rr*math.sin(a),z)
    ob=grid('pad',150,34,f,m); l_=ob.data.uv_layers[0].data
    for q in ob.data.polygons:
        for j in q.loop_indices: c=ob.data.vertices[ob.data.loops[j].vertex_index].co; l_[j].uv=(min(.999,max(.001,c.x*.5+.5)),min(.999,max(.001,c.y*.5+.5)))
    ob.modifiers.new('s','SOLIDIFY').thickness=.0045/R0*(.6 if R0<.08 else 1); ob.matrix_world=T((p['x'],p['y'],p['lift']))@R(r.uniform(-.018,.018),4,'X')@R(r.uniform(-.018,.018),4,'Y')@Matrix.Scale(R0,4); ob['g']='pad'; ob['pad']=i; p['notch']=no
    if DROPS:
        for _ in range(r.randint(3,9) if p['named'] else r.randint(0,3)):   # rain that stayed on the leaf
            q=.80*math.sqrt(r.random()); t=no+.5+r.random()*(math.tau-1); s=(.0025+.0085*r.random()**2.6); z=p['lift']+R0*(.020*math.sin(2*t+ph[3])*q)+s*.30; o=put(ico('d',3,DROPS),T((p['x']+R0*q*math.cos(t),p['y']+R0*q*math.sin(t),z))@Matrix.Diagonal((s,s*(.8+.4*r.random()),s*.55,1))); o['g']='pad'; o['pad']=i
DROPS=mat('drop',.01,(1,1,1)); b=DROPS.node_tree.nodes['Principled BSDF']; b.inputs['Transmission Weight'].default_value=1; b.inputs['IOR'].default_value=1.33
import time as _t; _t0=_t.time(); print('pads',len(PADS),flush=True)
for i,p in enumerate(PADS): pad(i,p)
print('pads made',_t.time()-_t0,flush=True)
# stepping stones, each with a sign cut into it
from PIL import Image as PI,ImageDraw,ImageFilter
def cut(kind,n=1024):
    im=PI.new('L',(n,n),0); d=ImageDraw.Draw(im); s=n/128; P=lambda *q:[(a*s,b*s) for a,b in q]
    if kind in('back','next'):
        d.polygon(P((86,44),(50,64),(86,84)),fill=255); d.polygon(P((60,44),(24,64),(60,84)),fill=0) if 0 else None; d.rectangle([42*s,44*s,48*s,84*s],fill=255)
        if kind=='next': im=im.transpose(PI.FLIP_LEFT_RIGHT)
    if kind=='play': d.polygon(P((50,40),(88,64),(50,88)),fill=255)
    if kind=='pause': d.rectangle([46*s,42*s,58*s,86*s],fill=255); d.rectangle([70*s,42*s,82*s,86*s],fill=255)
    a=np.asarray(im.filter(ImageFilter.GaussianBlur(5))).astype(float)/255; w=fb(n,n,16,5,4)-.5; return np.clip((a-.5+w*.16)*5+.5,0,1)
def step(i,kind):
    x,y,s=STEP[i]; r=random.Random(80+i); o=V((r.random()*40,r.random()*40,3)); ph=[r.random()*6 for _ in range(3)]; name=f'st{i}{kind}'; a=cut(kind); im=img(name,np.repeat(a[...,None],3,2),True)
    m=stone(name,400+i,1,0,col=[(.255,.250,.225)]*2,moss=0,sub=2).materials[0]; n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']; s0=b.inputs['Base Color'].links[0].from_socket; uv=n.new('ShaderNodeUVMap'); uv.uv_map='u'; t=n.new('ShaderNodeTexImage'); t.image=im; t.extension='EXTEND'; l.new(uv.outputs[0],t.inputs[0]); mx=n.new('ShaderNodeMix'); mx.data_type='RGBA'; mu=n.new('ShaderNodeMath'); mu.operation='MULTIPLY'; mu.inputs[1].default_value=.97; l.new(t.outputs[0],mu.inputs[0]); l.new(mu.outputs[0],mx.inputs[0]); l.new(s0,mx.inputs[6]); mx.inputs[7].default_value=(.012,.016,.008,1); l.new(mx.outputs[2],b.inputs['Base Color'])
    bu=n.new('ShaderNodeBump'); bu.invert=True; bu.inputs['Strength'].default_value=1; bu.inputs['Distance'].default_value=.05; l.new(t.outputs[0],bu.inputs['Height']); l.new(b.inputs['Normal'].links[0].from_socket,bu.inputs['Normal']); l.new(bu.outputs[0],b.inputs['Normal'])
    ge=n.new('ShaderNodeTexCoord'); sp=n.new('ShaderNodeSeparateXYZ'); l.new(ge.outputs['Object'],sp.inputs[0]); wet=n.new('ShaderNodeMapRange'); wet.inputs[1].default_value=.02; wet.inputs[2].default_value=.16; wet.inputs[3].default_value=.32; wet.inputs[4].default_value=1; l.new(sp.outputs[2],wet.inputs[0]); m4=n.new('ShaderNodeMix'); m4.data_type='RGBA'; m4.blend_type='MULTIPLY'; m4.inputs[0].default_value=1; l.new(b.inputs['Base Color'].links[0].from_socket,m4.inputs[6]); l.new(wet.outputs[0],m4.inputs[7]); l.new(m4.outputs[2],b.inputs['Base Color'])   # dark where the water licks it
    top=.058/s
    def f(c):
        a=math.atan2(c.y,c.x); q=math.hypot(c.x,c.y); w=1+.07*math.sin(2*a+ph[0])+.05*math.sin(3*a+ph[1])+.03*math.sin(5*a+ph[2]); e=(1-min(1,abs(c.z))**2.6)**.5*w; k=e/q if q>1e-6 else 0; z=c.z*1.6; z=z*.62-.62+top if c.z<.5 else top; zz=(top-.0) if c.z>.42 else top-(.42-c.z)**1.5*.9
        r2=q if q>1e-6 else 0; prof=min(1.,q/.62) if c.z>.42 else 1.+.12*(1-max(0,(c.z+.2)/.62))
        nx,ny=(c.x/q,c.y/q) if q>1e-6 else (0,0); rr=(prof**1.0)*w*(1 if c.z<=.42 else .97); edge=max(0,(prof-.90)/.10) if c.z>.42 else 0; p=V((nx*rr,ny*rr,zz-.05*edge*edge)); d=N.noise(p*2.2+o)*.05+N.noise(p*7+o)*.018; return V((p.x,p.y,p.z+d*(.7 if c.z>.42 else 1))) if c.z>.42 else V((p.x*(1+d),p.y*(1+d),p.z))
    me=ico(name,6,m,f); lu=me.uv_layers.new(name='u').data
    for q in me.polygons:
        for j in q.loop_indices: c=me.vertices[me.loops[j].vertex_index].co; lu[j].uv=(c.x*.46+.5,c.y*.40+.5) if c.z>top-.12 else (0,0)
    ob=put(me,T((x,y,0))@R(-.10+.06*i,4,'Z')@Matrix.Scale(s,4)); ob['g']='step'; ob['step']=i; ob['kind']=kind; return ob
SX=[step(0,'back'),step(1,'pause'),step(2,'next'),step(1,'play')]; SX[3].hide_render=True
print('steps made',_t.time()-_t0,flush=True); light()
if MODE=='look':
    w=grid('water',1,1,lambda u,v:(-9+16*u,-1+7*v,0),mat('w',.02,(.02,.05,.04))); b=w.data.materials[0].node_tree.nodes['Principled BSDF']; b.inputs['Transmission Weight'].default_value=1; b.inputs['IOR'].default_value=1.33; n=w.data.materials[0].node_tree.nodes; l=w.data.materials[0].node_tree.links; t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=5; tc=n.new('ShaderNodeTexCoord'); l.new(tc.outputs['Object'],t.inputs[0]); bu=n.new('ShaderNodeBump'); bu.inputs['Distance'].default_value=.02; bu.inputs['Strength'].default_value=.12; l.new(t.outputs[0],bu.inputs['Height']); l.new(bu.outputs[0],b.inputs['Normal']); b.inputs['Base Color'].default_value=(.42,.62,.46,1); w.visible_shadow=False
    S.render.film_transparent=False; S.render.image_settings.file_format='PNG'; S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'; S.render.image_settings.color_depth='8'; shotx('look')
def clipwater():   # for the picture in the water: what is under it doesn't count
    for m in bpy.data.materials:
        if not m.use_nodes or not m.node_tree: continue
        n=m.node_tree.nodes; l=m.node_tree.links; o=n.get('Material Output')
        if not o or not o.inputs[0].links: continue
        s=o.inputs[0].links[0].from_socket; mx=n.new('ShaderNodeMixShader'); tr=n.new('ShaderNodeBsdfTransparent'); g=n.new('ShaderNodeNewGeometry'); sp=n.new('ShaderNodeSeparateXYZ'); l.new(g.outputs['Position'],sp.inputs[0]); c=n.new('ShaderNodeMath'); c.operation='LESS_THAN'; c.inputs[1].default_value=0; l.new(sp.outputs[2],c.inputs[0]); lp=n.new('ShaderNodeLightPath'); mu=n.new('ShaderNodeMath'); mu.operation='MULTIPLY'; l.new(c.outputs[0],mu.inputs[0]); l.new(lp.outputs['Is Camera Ray'],mu.inputs[1]); l.new(mu.outputs[0],mx.inputs[0]); l.new(s,mx.inputs[1]); l.new(tr.outputs[0],mx.inputs[2]); l.new(mx.outputs[0],o.inputs[0])
ALL={o.get('g') for o in C.objects}-{None}; flame=bpy.data.objects.get('flame')
def lampon(): light(0,0); flame.data.energy=2.2
def res(w): S.render.resolution_x=w; S.render.resolution_y=round(w/AS/2)*2
def box_of(P,pad=.004):   # the part of the picture that holds these points, as a border
    q=[pix(p) for p in P]; x0=min(a for a,_ in q); x1=max(a for a,_ in q); y0=min(b for _,b in q); y1=max(b for _,b in q); f=lambda x:(x-XL)/AS; return (max(0,f(x0-pad)),min(1,f(x1+pad)),max(0,1-(y1+pad)),min(1,1-(y0-pad)))
if MODE in('bank','lamp'):
    hold(); vis({'pad','step','pebbles','canopy'},cam_=False)
    if MODE=='lamp': lampon()
    shotx(MODE)
if MODE in('bedsun','bedsky'):
    light(1,0) if MODE=='bedsun' else light(0,1); vis({'pad','canopy','green','lantern','spout','sign','deck','buds'},cam_=False); vis({'deck'},all_=True)
    if MODE=='bedsky': bpy.context.view_layer.use_pass_z=True; S.render.image_settings.media_type='MULTI_LAYER_IMAGE' if hasattr(S.render.image_settings,'media_type') else None; S.render.image_settings.file_format='OPEN_EXR_MULTILAYER'; S.render.image_settings.color_depth='32'
    shotx(MODE)
if MODE in('refl','refllamp'):
    clipwater(); vis({'pad','pebbles','deck'},cam_=False); co.location=(0,0,-H); co.rotation_euler=(math.pi/2+PITCH,0,0); S.render.film_transparent=False
    if MODE=='refllamp': lampon()
    shotx(MODE)
if MODE=='pads':
    hold(); vis(ALL-{'pad'},cam_=False); order=sorted(range(len(PADS)),key=lambda i:-PADS[i]['r']); batches=[]; R_=lambda p:[(p['x']+a*p['r']*1.12,p['y']+b*p['r']*1.12,z) for a in(-1,1) for b in(-1,1) for z in(0,p['r']*.45*(1 if p['named'] else .8)+.012)]
    for p in PADS: q=[pix(c) for c in R_(p)]; p['b']=(min(a for a,_ in q),min(b for _,b in q),max(a for a,_ in q),max(b for _,b in q))
    for i in order:
        b=PADS[i]['b']
        for B in batches:
            if all(b[0]>PADS[j]['b'][2]+.003 or b[2]<PADS[j]['b'][0]-.003 or b[1]>PADS[j]['b'][3]+.003 or b[3]<PADS[j]['b'][1]-.003 for j in B): B.append(i); break
        else: batches.append([i])
    json.dump(dict(pads=PADS,batches=batches),open(OUT+'pads.json','w')); print('batches',[len(b) for b in batches],flush=True)
    for k,B in enumerate(batches):
        for o in C.objects:
            if o.get('g')=='pad': o.visible_camera=o['pad'] in B
        shotx(f'pads{k}')
if MODE=='steps':
    hold(); vis(ALL-{'step'},cam_=False); info=[]
    for k,o in enumerate(SX):
        for q in SX: q.hide_render=(q['step']==o['step'] and q is not o) or (q['kind']=='play' and o['kind']!='play'); q.visible_camera=q is o
        x,y,s=STEP[o['step']]; b=box_of([(x+a*s*1.3,y+c*s*1.3,z) for a in(-1,1) for c in(-1,1) for z in(-.02,.085)]); shotx('step_'+o['kind'],b); info.append([o['kind'],b])
    json.dump(info,open(OUT+'steps.json','w'))
if MODE=='bits':   # the flower as it opens, the leaf that sails, the wooden tags
    vis(ALL,cam_=False); vis({'canopy'},all_=False); x,y=-.93,1.60; info={}
    LF=16
    b=box_of([(x+a*.15,y+c*.15,z) for a in(-1,1) for c in(-1,1) for z in(-.01,.155)]); info['lotus']=[b,x,y]
    for k in range(LF):
        o=flower(k/(LF-1),T((x,y,.004))@Matrix.Scale(.24,4),9); shotx(f'lotus{k:02d}',b); [bpy.data.objects.remove(q) for q in o]
    s0=-.06; p=DK(s0,CT:=-.062,.030); before=set(C.objects); m=mat('leaf',.42,(.55,.035,.014),trans=.35); vm=mat('lv',.5,(.70,.18,.06)); vs=[];fs=[]
    for a,L,w in [(0,1.,.15),(.78,.86,.14),(-.78,.86,.14),(1.55,.60,.11),(-1.55,.60,.11),(2.3,.32,.07),(-2.3,.32,.07)]:
        l=L*.46
        grid('l',24,24,lambda u,v:((lambda s,hw:(math.cos(a+1.57)*l*v-math.sin(a+1.57)*s*hw,math.sin(a+1.57)*l*v+math.cos(a+1.57)*s*hw-.06,.02+.16*v*v+.05*abs(s)+.004*math.sin(v*20)))((u-.5)*2,w*.72*(math.sin(math.pi*min(1,(v+.16)/1.16)**.85)**.9)*(1+.10*math.cos(v*44)))),m)
        grid('v',2,10,lambda u,v:(math.cos(a+1.57)*l*v*.94-math.sin(a+1.57)*(u-.5)*.008*(1.1-v),math.sin(a+1.57)*l*v*.94+math.cos(a+1.57)*(u-.5)*.008*(1.1-v)-.06,.024+.16*v*v),vm)
    grid('st',2,8,lambda u,v:((u-.5)*.014+.05*v*v,-.06-.36*v,.03+.03*v),vm); A=T(p)@R(1.0,4,'Z')@Matrix.Scale(.078,4)
    for o in set(C.objects)-before: o.matrix_world=A@o.matrix_world
    b=box_of([tuple(p+V((a*.05,c*.05,z))) for a in(-1,1) for c in(-1,1) for z in(-.01,.02)]); info['leaf']=[b,s0]; shotx('leaf',b); json.dump(info,open(OUT+'bits.json','w'))
json.dump(DATA,open(OUT+'data.json','w'))
