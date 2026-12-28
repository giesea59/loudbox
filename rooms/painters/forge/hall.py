# the hall behind the forge: python3 hall.py MODE spp width out   MODE: hall, wheel, gear
import sys; src=open('/home/user/lab/fg/forge.py').read().split('\n'); exec('\n'.join(src[1:41]).replace("PITCH=math.radians(31)","PITCH=math.radians(14)").replace("S.render.film_transparent=True","S.render.film_transparent=MODE!='hall'"))
def tint(n_,c1,c2,ro,sc,di,metal=0): return stuff(n_,c1,ro,metal,1.,sc,.5,c2,di)
ROCK=tint('rock',(.055,.058,.066),(.13,.13,.14),.85,.55,.5); FLOOR=tint('floor',(.05,.05,.055),(.11,.105,.10),.45,.6,.2); OAK=tint('oak',(.085,.048,.026),(.17,.10,.055),.7,2.2,.05); FE=tint('fe',(.055,.052,.05),(.13,.10,.08),.5,4,.03,.7); BLK=plain=tint('blk',(.03,.026,.024),(.06,.05,.045),.8,4,.02)
q=random.Random(5)
def beam(a,b,w,m=OAK,h=None):
    a,b=V(a),V(b); d=b-a; E=d.to_track_quat('X','Z').to_matrix().to_4x4(); return mesh('bm',boxm(d.length/2,w/2,(h or w)/2),BF,m,bev=w*.06,mw=Matrix.Translation((a+b)/2)@E)
def cogs(R0,N,wd,dp,m,mw,spokes=6):
    out=[]; 
    for k in range(N):
        for f,rr in((0,R0),(.22,R0*1.0),(.30,R0*1.10),(.62,R0*1.10),(.70,R0)): a=(k+f)*2*math.pi/N; out.append((rr*math.cos(a),rr*math.sin(a)))
    inn=[(R0*.82*math.cos(2*math.pi*i/len(out)),R0*.82*math.sin(2*math.pi*i/len(out))) for i in range(len(out))]; n_=len(out); vs=[(x,y,z) for z in(-dp,dp) for x,y in out]+[(x,y,z) for z in(-dp,dp) for x,y in inn]
    fs=[(k,(k+1)%n_,n_+(k+1)%n_,n_+k) for k in range(n_)]+[(2*n_+k,3*n_+k,3*n_+(k+1)%n_,2*n_+(k+1)%n_) for k in range(n_)]+[(n_+k,n_+(k+1)%n_,3*n_+(k+1)%n_,3*n_+k) for k in range(n_)]+[(k,2*n_+k,2*n_+(k+1)%n_,(k+1)%n_) for k in range(n_)]; mesh('cog',vs,fs,m,mw=mw)
    for k in range(spokes): a=k*2*math.pi/spokes; mesh('sp',boxm(R0*.42,R0*.050,dp*.7),BF,m,bev=R0*.01,mw=mw@Matrix.Rotation(a,4,'Z')@Matrix.Translation((R0*.44,0,0)))
    lathe([(0,-dp*1.5),(R0*.17,-dp*1.5),(R0*.17,dp*1.5),(0,dp*1.5)],m,mw,32); lathe([(R0*.70,-dp*1.05),(R0*.74,-dp*1.05),(R0*.74,dp*1.05),(R0*.70,dp*1.05)],m,mw,64)
FACE=Matrix.Rotation(math.pi/2,4,'X')
if MODE in('wheel','gear'):
    PITCH=0; cam.rotation_euler=(math.pi/2,0,0); co_.type='ORTHO'; co_.ortho_scale=2.5; S.render.resolution_x=S.render.resolution_y=WID; mw=Matrix.Translation((0,8,0))@FACE
    if MODE=='gear': cogs(1.08,22,.1,.10,FE,mw,6)
    else:
        for z in(-.16,.16):
            lathe([(.86,-.022),(1.0,-.022),(1.0,.022),(.86,.022)],OAK,mw@Matrix.Translation((0,0,z)),12*4); lathe([(.46,-.018),(.54,-.018),(.54,.018),(.46,.018)],OAK,mw@Matrix.Translation((0,0,z)),48); lathe([(.985,-.030),(1.012,-.030),(1.012,.030),(.985,.030)],FE,mw@Matrix.Translation((0,0,z)),64)
            for k in range(12): mesh('s',boxm(.45,.038,.026),BF,OAK,bev=.005,mw=mw@Matrix.Translation((0,0,z*1.12))@Matrix.Rotation(k*math.pi/6,4,'Z')@Matrix.Translation((.48,0,0)))
        for k in range(24): mesh('p',boxm(.130,.018,.17),BF,OAK,bev=.004,mw=mw@Matrix.Rotation(k*math.pi/12,4,'Z')@Matrix.Translation((1.06,0,0))@Matrix.Rotation(.42,4,'Z'))
        lathe([(0,-.24),(.10,-.24),(.10,.24),(0,.24)],FE,mw,32)
    w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.10,.15,.24,1); w.node_tree.nodes['Background'].inputs[1].default_value=.8
    def ar(p,e,c,s): a=bpy.data.lights.new('a','AREA'); o=bpy.data.objects.new('a',a); S.collection.objects.link(o); a.energy=e; a.color=c; a.size=s; o.location=p; o.rotation_euler=(V((0,8,0))-V(p)).to_track_quat('-Z','Y').to_euler()
    ar((0,11,2.5),420,(.45,.65,1),3); ar((-2,5.5,-1.6),90,(1,.42,.12),1.2)
else:
    import bmesh
    def rough(vs,fs,m,sub,amp,sc,seed):   # a sheet of rock, broken up by noise
        o=mesh('rk',vs,fs,m,smooth=False); b=o.modifiers.new('s','SUBSURF'); b.subdivision_type='SIMPLE'; b.levels=b.render_levels=sub
        for k,(a_,s_) in enumerate(((amp,sc),(amp*.35,sc*.28))): t=bpy.data.textures.new('t%d%d'%(seed,k),'VORONOI' if k==0 else 'CLOUDS'); t.noise_scale=s_; d=o.modifiers.new('d','DISPLACE'); d.texture=t; d.strength=a_; d.mid_level=.5; d.texture_coords='GLOBAL'
    F0=-7.5
    rough([(-60,6,F0),(60,6,F0),(60,120,F0),(-60,120,F0)],[(0,1,2,3)],FLOOR,7,.7,3,1)
    rough([(-21,8,F0-2),(-17,60,F0-2),(-15,60,26),(-19,8,26)],[(0,1,2,3)],ROCK,7,5.,5,2); rough([(21,8,F0-2),(19,8,26),(15,60,26),(17,60,F0-2)],[(0,1,2,3)],ROCK,7,5.,5,3)
    rough([(-17,58,F0-2),(-5.2,66,F0-2),(-3.4,66,14),(-17,58,26)],[(0,1,2,3)],ROCK,7,4.,4,4); rough([(17,58,F0-2),(17,58,26),(4.6,66,14),(6.0,66,F0-2)],[(0,1,2,3)],ROCK,7,4.,4,5); rough([(-30,8,13),(30,8,13),(30,70,10),(-30,70,10)],[(3,2,1,0)],ROCK,7,6.,5,6)
    mesh('day',[(-12,95,-12),(12,95,-12),(12,95,22),(-12,95,22)],[(0,1,2,3)],glow('day',(.34,.60,1.),3.2))
    # the great frames of the hall: pairs of posts, a beam over them, braces, iron
    for y,x in((23,8.4),(33,8.8),(45,9.2),(57,9.4)):
        for s in(-1,1):
            beam((s*x,y,F0-1),(s*x,y,9),1.25); beam((s*x,y,3.2),(s*(x-3.4),y,6.8),.7)
            for z in(-3.5,1.6): mesh('i',boxm(.70,.70,.22),BF,FE,bev=.03,mw=Matrix.Translation((s*x,y,z)))
        beam((-x-1.5,y,7.4),(x+1.5,y,7.4),1.3)
    # a gallery along the left wall with a rail, a bridge of stone far in, steps
    beam((-13.5,18,-2.6),(-12.5,58,-2.6),4.2,OAK,.35)
    for y in range(20,58,3): beam((-10.6,y,-2.6),(-10.6,y,-1.2),.16); beam((-10.6,y,-2.8),(-12.8,y,-6),.3)
    beam((-10.6,18,-1.25),(-10.4,58,-1.25),.14)
    n_=26; ring=[(-9+18*k/n_,-3.0-3.4*(abs(2*k/n_-1))**2.2) for k in range(n_+1)]; pts=[(x,50,z) for x,z in ring]+[(9,50,-1.9),(-9,50,-1.9)]; m_=len(pts); mesh('br',pts+[(x,53,z) for x,_,z in pts],[tuple(range(m_)),tuple(range(2*m_-1,m_-1,-1))]+[(k,k+m_,(k+1)%m_+m_,(k+1)%m_) for k in range(m_)],ROCK,bev=.05)
    for x in range(-8,9,2): mesh('p',boxm(.28,.28,.55),BF,ROCK,bev=.05,mw=Matrix.Translation((x,50.1,-1.4)))
    # the second fire: a hearth with a hood, an anvil, two who work at it
    HX,HY=-3.6,29.; mesh('h',boxm(1.7,1.1,1.0),BF,ROCK,bev=.12,mw=Matrix.Translation((HX,HY+1.4,F0+5.7))); mesh('hs',boxm(2.2,1.5,2.4),BF,ROCK,bev=.12,mw=Matrix.Translation((HX,HY+1.5,F0+3.0)))
    loft([[(HX+sx*w,HY+1.5+sy*w*.7,z) for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1))] for w,z in((1.7,.7),(1.6,1.1),(.75,3.0),(.7,9))],FE); mesh('co',boxm(1.35,.8,.12),BF,glow('co',(1,.36,.06),7),mw=Matrix.Translation((HX,HY+1.0,-.65)))
    mesh('pl',boxm(4.2,3.6,.4),BF,ROCK,bev=.1,mw=Matrix.Translation((HX+.6,HY,F0+4.4)))
    def smith(x,y,z,s,arm,lean,m=BLK):
        T=Matrix.Translation((x,y,z))@Matrix.Scale(s,4); P=lambda a,b,r1,r2: loft([[tuple(V(a)+(V(b)-V(a))*t+V((math.cos(g)*lerp_(r1,r2,t),math.sin(g)*lerp_(r1,r2,t)*.8,0))) for g in np.linspace(0,2*math.pi,13)[:-1]] for t in np.linspace(0,1,5)],m,mw=T)
        P((-.17,0,0),(-.13,0,.62),.10,.13); P((.17,0,0),(.13,0,.62),.10,.13); P((0,0,.55),(lean,0,1.18),.22,.30); lathe([(0,-.14),(.10,-.11),(.145,0),(.12,.10),(0,.15)],m,T@Matrix.Translation((lean*1.25,-.03,1.42)),18); lathe([(.02,-.30),(.09,-.16),(.12,-.02)],m,T@Matrix.Translation((lean*1.35,-.10,1.36)),12)
        sh=V((lean+.24,0,1.12)); e=sh+V(arm[0]); h=e+V(arm[1]); rl=lambda a,b,w: loft([[tuple(p_+V((0,math.cos(g)*w,math.sin(g)*w))) for g in np.linspace(0,2*math.pi,11)[:-1]] for p_ in(a,b)],m,mw=T); rl(sh,e,.085); rl(e,h,.065); k=h+(h-e).normalized()*.38; rl(h,k,.022); mesh('hh',boxm(.09,.09,.16),BF,FE,bev=.02,mw=T@Matrix.Translation(k)); s2=V((lean-.22,0,1.10)); rl(s2,s2+V((.16,-.05,-.36)),.08); rl(s2+V((.16,-.05,-.36)),s2+V((.48,-.05,-.42)),.06)
    lerp_=lambda a,b,t: a+(b-a)*t
    zf=F0+4.8; smith(HX+2.2,HY-.8,zf,1.35,((.20,0,.24),(-.12,0,.36)),.05); smith(HX-2.6,HY-1.2,zf,1.3,((.24,0,-.10),(.30,0,.06)),.10); mesh('an',boxm(.62,.26,.14),BF,FE,bev=.03,mw=Matrix.Translation((HX+3.7,HY-.8,zf+1.02))); mesh('as',boxm(.30,.24,.46),BF,OAK,bev=.03,mw=Matrix.Translation((HX+3.7,HY-.8,zf+.45))); mesh('ho',boxm(.40,.07,.04),BF,glow('ho',(1,.42,.08),9),mw=Matrix.Translation((HX+3.8,HY-.8,zf+1.2)))
    # the ladle that pours, its chains, the mould under it
    PX,PY=3.6,36.; lathe([(0,-1.0),(.75,-.9),(1.0,-.2),(1.1,.75),(1.0,.75),(.9,-.1),(0,-.7)],FE,Matrix.Translation((PX,PY,1.0))@Matrix.Rotation(math.radians(38),4,'Y'),32); lathe([(0,.45),(.95,.5)],glow('m',(1,.42,.08),5),Matrix.Translation((PX,PY,1.0))@Matrix.Rotation(math.radians(38),4,'Y'),32)
    loft([[(x+w*math.cos(g),PY+w*math.sin(g),z) for g in np.linspace(0,2*math.pi,11)[:-1]] for x,z,w in((PX+.95,1.05,.14),(PX+1.22,.7,.12),(PX+1.32,0,.10),(PX+1.36,-1,.09),(PX+1.36,-2.8,.08))],glow('po',(1,.46,.10),9)); mesh('mo',boxm(1.8,.9,.45),BF,ROCK,bev=.08,mw=Matrix.Translation((PX+1.4,PY,-3.0))); mesh('mp',boxm(1.45,.55,.02),BF,glow('mp',(1,.36,.05),5),mw=Matrix.Translation((PX+1.4,PY,-2.53)))
    def chain(x,y,z0,z1,w):
        z=z1; k=0
        while z>z0: lathe([(w*.62,-w*.14),(w*.86,0),(w*.62,w*.14)],FE,Matrix.Translation((x,y,z))@Matrix.Rotation(math.pi/2*(k%2),4,'Z')@FACE@Matrix.Diagonal((.7,1.15,1,1)),10,False); z-=w*1.55; k+=1
    chain(PX-1.0,PY,1.6,9,.34); chain(PX+1.0,PY,1.6,9,.34)
    for x,y,z in((-6.6,22,-.5),(6.4,20,1.2),(1.0,25,3.2),(-1.6,40,2.0)): chain(x,y,z,9,.30)
    lathe([(0,-.5),(.10,-.45),(.16,-.1),(.10,0)],FE,Matrix.Translation((6.4,20,.9)),12)
    # trough and house of the wheel (the wheel itself is turned by the page)
    beam((21,44,3.6),(12.6,44,3.0),1.2,OAK,.5); beam((12.6,46.5,-7),(12.6,46.5,1),.8); beam((9.2,46.5,-1.0),(21,46.5,-1.0),.8)
    beam((-16,31,-1.2),(-9.6,31,-1.2),.7); beam((-12.8,31.6,-8),(-12.8,31.6,5),1.0)
    # lanterns, and fires far off
    for x,y,z in((-8.2,33,.2),(8.2,45,.4),(-5,50,-.6),(5,50,-.6),(8,24,-3.4)): lathe([(0,-.22),(.14,-.2),(.14,.2),(0,.24)],glow('la',(1,.48,.13),12),Matrix.Translation((x,y-.8,z)),10); l_=bpy.data.lights.new('l','POINT'); l_.energy=45; l_.color=(1,.45,.14); l_.shadow_soft_size=.2; o=bpy.data.objects.new('l',l_); S.collection.objects.link(o); o.location=(x,y-1.1,z)
    for (x,y,z),e in(((HX,HY-.6,.3),420),((HX+3.8,HY-1.4,zf+1.9),110),((PX+1.4,PY-1.6,-1.8),230),((PX,PY-1.5,2.4),90)): l_=bpy.data.lights.new('l','POINT'); l_.energy=e; l_.color=(1,.40,.11); l_.shadow_soft_size=.5; o=bpy.data.objects.new('l',l_); S.collection.objects.link(o); o.location=(x,y,z)
    a=bpy.data.lights.new('a','SPOT'); o=bpy.data.objects.new('a',a); S.collection.objects.link(o); a.energy=5200000; a.color=(.50,.72,1); a.spot_size=math.radians(34); a.spot_blend=.5; a.shadow_soft_size=1.5; o.location=(3,104,30); o.rotation_euler=(V((-1,34,-6))-V(o.location)).to_track_quat('-Z','Y').to_euler()
    w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; n,l=w.node_tree.nodes,w.node_tree.links; n['Background'].inputs[0].default_value=(.12,.20,.34,1); n['Background'].inputs[1].default_value=.35
    m,n,l=mat('fog'); n.clear(); o_=n.new('ShaderNodeOutputMaterial'); v=n.new('ShaderNodeVolumeScatter'); v.inputs['Color'].default_value=(.75,.85,1,1); v.inputs['Density'].default_value=.017; v.inputs['Anisotropy'].default_value=.45; l.new(v.outputs[0],o_.inputs['Volume']); mesh('fog',boxm(40,56,24),BF,m,mw=Matrix.Translation((0,60,8)))
    S.cycles.max_bounces=6; S.cycles.volume_bounces=1; S.render.use_border=True; S.render.use_crop_to_border=False; S.render.border_min_x,S.render.border_max_x=0,1; S.render.border_max_y=1; S.render.border_min_y=1-(.40+.17)/TALL
S.render.threads_mode='FIXED'; S.render.threads=4
S.render.filepath='/home/user/lab/fg/'+OUT; bpy.ops.render.render(write_still=True); print('shot',round(time.time()-t0,1))
