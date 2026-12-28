s=open('keepold/cab.1.py').read()
def rep(a,b,c=1):
    global s; assert s.count(a)==c,(a[:90],s.count(a)); s=s.replace(a,b)
def cut(a,b,new):
    global s; i=s.index(a); j=s.index(b,i); s=s[:i]+new+s[j:]
rep("MODE in('cup','toy','shot')","MODE in('cup','toy','shot','shades','hood')"); rep("'shot':'cab'}","'shot':'cab','shades':'cab','hood':'cab'}")
rep("vinyl(n_,col,ro=.52","vinyl(n_,col,ro=.62")
rep("math.radians(8.8)","math.radians(10.2)"); rep("PAD=vinyl('pad',(.055,.066,.068))","PAD=vinyl('pad',(.036,.038,.040),.66,620,.45,.30)")
# the shell, set lower and further off: the land gets the window
cut("WX=.80\n","def tube(","WX=.86; DZ=-.175\n")
cut("for s in(-1,1): loft([[(s*(WX+.00)","# ---------- the radio in the dash",'''for s in(-1,1): loft([[(s*(WX+.02)+dx,y,z+dz) for dx,dz in((-.045*s,-.0),(.10*s,-.0),(.10*s,.06),(-.025*s,.05))] for y,z in((1.46,-.50),(1.16,-.02),(.84,.42),(.74,.60))],PAD,bev=.01,smooth=True); tube([(s*(WX-.022),1.42,-.44),(s*(WX-.022),1.14,.0),(s*(WX-.022),.82,.41)],.007,RUB)
box(-1.2,1.2,.30,.86,.46,.56,TAN,bev=.03)
prof=[(1.46,-.312),(1.36,-.302),(1.22,-.292),(1.08,-.288),(.985,-.292),(.945,-.302),(.930,-.318),(.930,-.334),(.940,-.344)]; prof=[(y,z+DZ) for y,z in prof]
def crown(x): return .026*math.exp(-((x+.70)/.27)**4)   # the hump in front of the driver
xs=np.linspace(-1.25,1.25,110); vs=[(x,y-.030*(x/1.2)**2*max(0,min(1,(1.40-y)/.3)),z-.012*(x/1.2)**2+crown(x)*max(0,min(1,(1.40-y)/.2))*(1 if j_>3 or 1 else 1)) for x in xs for j_,(y,z) in enumerate(prof)]; k=len(prof); o=mesh('dash',vs,[(i*k+j,(i+1)*k+j,(i+1)*k+j+1,i*k+j+1) for i in range(len(xs)-1) for j in range(k-1)],PAD,smooth=True); q=o.modifiers.new('s','SUBSURF'); q.levels=q.render_levels=2
for zz in(.004,): tube([(x,prof[4][0]-.030*(x/1.2)**2+.012,prof[4][1]-.012*(x/1.2)**2+crown(x)+.0004) for x in np.linspace(-1.2,1.2,90)],.0011,RUB,6)   # the seam along the edge
box(-1.25,1.25,.935,1.02,-1.15,DZ-.338,FACE,bev=.010); box(-1.25,1.25,.922,.95,DZ-.362,DZ-.351,CHROME,bev=.004)
for x in np.linspace(-.70,.70,11): box(x-.055,x+.055,1.325,1.345,DZ-.3010,DZ-.2965,RUB,bev=.001)
''')
rep("RX,RY,RZ=-.405,.800,-.478; RW,RH=.215,.108","RX,RY,RZ=-.262,.922,DZ-.459; RW,RH=.176,.090")
rep("(-RW+.012,RW-.012,.010,RH-.016,GLASSB","(-RW+.012,RW-.012,.010,RH-.016,GLASSB")
rep("c=(sx*(RW-.044),-.012,-.054)","c=(sx*(RW-.036),-.012,-.047)"); rep("bw=.0405","bw=.0335"); rep("(((-.073,.058),(0,.078),(.073,.058)))","(((-.060,.047),(0,.064),(.060,.047)))"); rep("(x-bw/2,x+bw/2,-.036,-.006","(x-bw/2,x+bw/2,-.033,-.006",2); rep("BARS.append((x,-.021))","BARS.append((x,-.0195))"); rep("(x-w_/2,x+w_/2,-.092,-.050","(x-w_/2,x+w_/2,-.082,-.043",2)
rep("[(0,0),(.034,0),(.034,.004),(.031,.006)]","[(0,0),(.030,0),(.030,.004),(.028,.006)]"); rep("p=[(0,.0),(.026,.0),(.0275,.004),(.0265,.020),(.0245,.0235),(.020,.0245),(.019,.0235),(0,.0235)]","p=[(0,.0),(.0225,.0),(.0238,.004),(.0230,.020),(.0212,.0235),(.0175,.0245),(.0165,.0235),(0,.0235)]"); rep("c[0]+.0268*math.cos(a),c[1],c[2]+.0268*math.sin(a)","c[0]+.0232*math.cos(a),c[1],c[2]+.0232*math.sin(a)"); rep("f(c[0]-.0275,c[0]+.0275,c[2]-.0275,c[2]+.0275","f(c[0]-.0238,c[0]+.0238,c[2]-.0238,c[2]+.0238")
rep("T(x,.806,z)@R_(90,'X'),48)","T(x,.930,z)@R_(90,'X'),48)"); rep("T(x,.806,z)@R_(90,'X'),40)","T(x,.930,z)@R_(90,'X'),40)"); rep("mw=T(x,.800,z+i*rad*.27)","mw=T(x,.924,z+i*rad*.27)")
rep("vent(-.10,-.455,.046); vent(.62,-.455,.046)","vent(-.520,DZ-.428,.040); vent(.78,DZ-.428,.046); vent(-.95,DZ-.428,.046)")
rep("PX,PZ=RX,RZ-.158; box(PX-.205,PX+.205,.794,.812,PZ-.036,PZ+.036,BRUSH,bev=.004); TOG=[(PX-.135,PZ-.004),(PX,PZ-.004),(PX+.135,PZ-.004)]","PX,PZ=RX,RZ-.127; box(PX-.170,PX+.170,.916,.94,PZ-.024,PZ+.024,BRUSH,bev=.004); TOG=[(PX-.112,PZ-.004),(PX,PZ-.004),(PX+.112,PZ-.004)]")
rep("for x in(PX-.193,PX+.193):\n    for z in(PZ-.026,PZ+.026)","for x in(PX-.160,PX+.160):\n    for z in(PZ-.016,PZ+.016)"); rep("T(x,.794,z)@R_(90,'X'),16)","T(x,.916,z)@R_(90,'X'),16)"); rep("T(x,.794,z)@R_(90,'X'),28)","T(x,.916,z)@R_(90,'X'),28)")
rep("J['levers']=[G((x,.785,z))","J['levers']=[G((x,.907,z))"); rep("G(p) for p in((PX-.205,.794,PZ+.036),(PX+.205,.794,PZ+.036),(PX+.205,.794,PZ-.036),(PX-.205,.794,PZ-.036))","G(p) for p in((PX-.170,.916,PZ+.024),(PX+.170,.916,PZ+.024),(PX+.170,.916,PZ-.024),(PX-.170,.916,PZ-.024))")
rep("WC=at(-1.30,.80,.62)","WC=at(-1.06,.90,.76)")
# the atlas on the lap
rep("BC=at(.318,.722,.56); BA=math.radians(57)","BC=at(.408,.775,.56); BA=math.radians(60)"); rep("PW,PH=.247,.250","PW,PH=.187,.198")
rep("cup(-.655,1.03,-.281)","cup(-.30,.86,-.50)") if 0 else None
rep("box(-.040,.040,-.03,.03,0,.0006,CARD,bev=0,mw=T(-.33,.92,-.279)@R_(-24,'Z')); box(-.028,.028,-.06,.06,0,.0005,CARD,bev=0,mw=T(-.47,1.05,-.2795)@R_(38,'Z')@R_(1.5,'X'))","box(-.040,.040,-.03,.03,0,.0006,CARD,bev=0,mw=T(-.060,1.01,DZ-.2880)@R_(-24,'Z')); box(-.028,.028,-.06,.06,0,.0005,CARD,bev=0,mw=T(-.13,1.12,DZ-.2885)@R_(38,'Z')@R_(1.5,'X'))")
rep("T(-.36,.955,-.281)","T(-.085,1.030,DZ-.2865)",2)
rep("T(-.52,1.16,-.232)@R_(9,'Z')@R_(-20,'X')@R_(-4,'Y')","T(-.790,1.10,DZ-.215)@R_(12,'Z')@R_(-16,'X')@R_(5,'Y')@Matrix.Scale(.80,4)")
rep("(x,1.235,-.29)) for x in(-.52,.10)","(x,1.44,DZ-.300)) for x in(-.60,.16)")
rep("MC=at(-.43,.045,.70)","MC=at(-.36,.055,.80)"); rep("box(-1.2,1.2,.62,.80,EZ+.300,EZ+.44,TAN,bev=.03); box(-.62,-.06,.56,.70,EZ+.262,EZ+.285,TAN,bev=.012); box(.10,.66,.56,.70,EZ+.262,EZ+.285,TAN,bev=.012)","box(-1.2,1.2,.66,.86,EZ+.330,EZ+.47,TAN,bev=.03); box(-.80,-.12,.62,.76,EZ+.306,EZ+.324,TAN,bev=.010); box(.10,.76,.62,.76,EZ+.306,EZ+.324,TAN,bev=.010)")
# no lamp: the light comes from the roof. What real chasers carry instead
cut("tube([at(.86,.47,.92)","if MODE.startswith('die')",'''LP=at(.34,-.30,.46); LD=(leaf_(1,-.05,.52)-LP).normalized()
TP=stuff('tp',(.024,.025,.027),.55,0,.10,80,.15,None,.0004); RUBR=stuff('rubr',(.030,.030,.030),.80,0,.10,60,.2,None,.0006)
# a tablet with the radar, in a thick rubber case, on a ball arm that stands on the dash
TC=V((-.330,1.02,DZ-.212)); TM=Matrix.Translation(TC)@R_(-9,'Z')@R_(-14,'X'); TW_,TH_=.118,.076
box(-TW_-.012,TW_+.012,-.004,.014,-TH_-.012,TH_+.012,RUBR,bev=.010,seg=4,mw=TM); box(-TW_-.003,TW_+.003,-.0055,.0,-TH_-.003,TH_+.003,GLASSB,bev=.002,mw=TM)
for x in(-1,1):
    for z in(-1,1): lathe([(0,-.010),(.016,-.010),(.018,-.004),(.018,.010),(.012,.017),(0,.018)],RUBR,TM@T(x*(TW_+.004),.0,z*(TH_+.004))@R_(90,'X'),24)
tube([TM@V((0,.014,-.01)),TM@V((0,.040,-.03)),V((-.318,1.075,DZ-.262)),V((-.318,1.080,DZ-.286))],.0075,TP,14); lathe([(0,0),(.034,0),(.032,.008),(.012,.014),(0,.014)],TP,T(-.318,1.080,DZ-.289),32)
tube([TM@V((TW_*.7,.012,-TH_-.008)),TM@V((TW_*.75,.020,-TH_-.045)),V((-.10,1.03,DZ-.284)),V((.02,1.16,DZ-.286)),V((.10,1.30,DZ-.292))],.0024,RUB,8)
# the CB's microphone on its clip, with a curly cord
MM=T(-.024,.905,DZ-.440)@R_(6,'Y')@R_(-6,'X'); loft([[MM@V((x*w_,y*1.0,z)) for x,y in((-.021,-.012),(-.014,-.020),(.014,-.020),(.021,-.012),(.021,.010),(-.021,.010))] for z,w_ in((-.040,.72),(-.034,.86),(-.010,1.),(.022,1.06),(.036,1.0),(.041,.8))],TP,bev=.003)
for i in range(7): box(-.012,.012,-.0212,-.0195,-.002+i*.0044,.0002+i*.0044,BLACK,bev=.0004,mw=MM)
box(.0205,.0245,-.012,.006,-.012,.016,IVORY,bev=.0015,mw=MM); box(-.010,.010,.010,.018,.0,.030,CHROME,bev=.002,mw=MM)
cs=[]; A0,A1=MM@V((0,0,-.040)),V((-.128,.915,RZ-.082))
for i in range(900): t=i/899; p=A0.lerp(A1,t); p.z-=.42*t*(1-t)*.45; a=t*2*math.pi*46; q=.0062*min(1,t*14,(1-t)*14); cs.append(p+V((math.cos(a)*q*.75,math.sin(a)*q,math.cos(a)*q*.55)))
tube(cs,.0014,RUB,6)
# the driver's gauges, lit from inside; a small camera on the glass
for x,q in((-.70,.043),(-.585,.043)): lathe([(0,0),(q*.92,0),(q,.006),(q*1.05,-.002)],CHROME,T(x,.905,DZ-.312)@R_(80,'X'),40); lathe([(0,.001),(q*.9,.001)],GLASSB,T(x,.905,DZ-.312)@R_(80,'X'),40)
cm=Matrix.Translation(at(-.085,.030,1.0))@R_(6,'X'); box(-.040,.040,-.030,.010,-.018,.018,TP,bev=.006,mw=cm); lathe([(0,.0),(.013,.0),(.013,.012),(.0,.012)],GLASSB,cm@T(-.018,.012,0)@R_(-90,'X'),24); box(-.012,.012,.0,.03,.018,.05,TP,bev=.004,mw=cm); box(.020,.026,-.0312,-.029,.004,.010,glow('red',(1,.03,.02),7),bev=.001,mw=cm); tube([cm@V((.038,0,.004)),cm@V((.055,.02,.06)),cm@V((.06,.04,.30))],.0022,RUB,8)
# sunglasses thrown on the dash
def shades():
    M=T(-.575,1.10,DZ-.2700)@R_(190,'Z'); F_=stuff('sg',(.015,.014,.014),.22,0,.05,20,.05,None,.0002,coat=.6); L_=stuff('sl',(.010,.008,.006),.05,0,.02,4,.0,None,.0001,coat=1.)
    for sx in(-1,1): e=[M@V((sx*.033+.026*math.cos(a)*(1+.10*math.cos(2*a)),0.004*math.sin(a),.0185*math.sin(a)+.004)) for a in[i*2*math.pi/28 for i in range(28)]]; tube(e+[e[0]],.0022,F_,8,cap=False); mesh('le',e,[tuple(range(28))],L_); tube([M@V((sx*.059,0,.012)),M@V((sx*.064,.012,.013)),M@V((sx*.058,.11,.004)),M@V((sx*.054,.135,-.010))],.0021,F_,8)
    tube([M@V((-.010,0,.010)),M@V((0,-.002,.014)),M@V((.010,0,.010))],.0022,F_,8)
named('shades',shades)
# the hood outside: old white paint that hail has been at
def hood():
    m,n,l=mat('hoodp'); b=n['Principled BSDF']; b.inputs['Base Color'].default_value=(.42,.43,.42,1); b.inputs['Roughness'].default_value=.30; b.inputs['Coat Weight'].default_value=.7; b.inputs['Coat Roughness'].default_value=.10; tc=n.new('ShaderNodeTexCoord'); vo=n.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value=7.5; vo.inputs['Randomness'].default_value=1; l.new(tc.outputs['Object'],vo.inputs[0]); mr=n.new('ShaderNodeMapRange'); mr.interpolation_type='SMOOTHSTEP'; mr.inputs['From Min'].default_value=.0; mr.inputs['From Max'].default_value=.26; l.new(vo.outputs['Distance'],mr.inputs[0]); bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.55; bp.inputs['Distance'].default_value=.012; l.new(mr.outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal'])
    no=n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=5; no.inputs['Detail'].default_value=11; no.inputs['Roughness'].default_value=.7; l.new(tc.outputs['Object'],no.inputs[0]); rp=n.new('ShaderNodeValToRGB'); l.new(no.outputs[0],rp.inputs[0]); e=rp.color_ramp.elements; e[0].position=.38; e[0].color=(.11,.085,.060,1); e[1].position=.60; e[1].color=(.30,.31,.30,1); l.new(rp.outputs[0],b.inputs['Base Color'])
    xs=np.linspace(-1.02,1.02,60); ys=np.linspace(1.50,2.95,40); z=lambda x,y: -.560-.045*((y-1.5)/1.45)**2-.05*(abs(x)/1.02)**4+.030*math.exp(-((abs(x)-.52)/.07)**2)*(1-.5*(y-1.5)/1.45)-.022*(abs(x)<.44)*0
    vs=[(x*(1-.10*(y-1.5)/1.45),y,z(x,y)) for x in xs for y in ys]; k=len(ys); o=mesh('hood',vs,[(i*k+j,(i+1)*k+j,(i+1)*k+j+1,i*k+j+1) for i in range(len(xs)-1) for j in range(k-1)],m,smooth=True); q=o.modifiers.new('s','SUBSURF'); q.levels=q.render_levels=1
    box(-1.1,1.1,1.44,1.505,-.60,-.572,RUB,bev=.004)
    tube([(-.86,2.86,-.62),(-.862,2.88,-.30),(-.868,2.90,.35)],.0045,BLACK,8)
named('hood',hood)
''')
rep("T(-.36,.955,-.281)@R_(206,'Z')","T(.055,1.075,DZ-.2865)@R_(206,'Z')") if 0 else None
rep("box(-.88,","box(-.88,") if 0 else None
rep("if BARE:\n    for q in NAMED.values():","if BARE:\n    for q in NAMED.values():")
rep("J['mirror']=G(MC);","J['mirror']=G(MC); J['gauges']=[[G(T(x,.905,DZ-.312)@R_(80,'X')@V(p)) for p in((-q,q,.002),(q,q,.002),(q,-q,.002),(-q,-q,.002))] for x,q in((-.70,.039),(-.585,.039))]; J['mir']=[G(mm@V(p)) for p in((-.094,-.0105,.022),(.094,-.0105,.022),(.094,-.0105,-.022),(-.094,-.0105,-.022))]; J['radar']=[G(TM@V(p)) for p in((-TW_,-.0058,TH_),(TW_,-.0058,TH_),(TW_,-.0058,-TH_),(-TW_,-.0058,-TH_))];")
# ---------- light: the evening itself through the glass, the sun low on the left, one lamp in the roof over the atlas
cut("w=bpy.data.worlds.new('w')","if MODE=='head': S.render.use_border",'''w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; n,l=w.node_tree.nodes,w.node_tree.links; bg=n['Background']
def lamp(kind,loc,to,e,col,size,**k): l_=bpy.data.lights.new('q',kind); o=bpy.data.objects.new('q',l_); S.collection.objects.link(o); o.location=loc; o.rotation_euler=(V(to)-V(loc)).normalized().to_track_quat('-Z','Y').to_euler(); l_.energy=e; l_.color=col; [setattr(l_,a,b) for a,b in k.items()]; (setattr(l_,'angle',size) if kind=='SUN' else setattr(l_,'shadow_soft_size',size) if kind=='SPOT' else setattr(l_,'size',size)); return l_
if MODE!='flash':
    ev=np.load('/home/user/lab/cb/r/env.npy'); im=bpy.data.images.new('env',1024,512,float_buffer=True); im.colorspace_settings.name='Non-Color'; q=np.ones((512,1024,4),np.float32); q[...,:3]=ev[::-1]; im.pixels.foreach_set(q.ravel()); im.update(); te=n.new('ShaderNodeTexEnvironment'); te.image=im; tc=n.new('ShaderNodeTexCoord'); mp=n.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value=(0,0,math.radians(-90)); l.new(tc.outputs['Generated'],mp.inputs[0]); l.new(mp.outputs[0],te.inputs[0]); l.new(te.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=1.05
    lamp('SPOT',LP,LP+LD,6.0,(1,.80,.56),.020,spot_size=math.radians(58),spot_blend=.9); lamp('SUN',(0,0,0),(.80,-.50,-.30),3.4,(1,.63,.34),.03); lamp('AREA',tuple(FR@V((0,-.03,.05))),tuple(FR@V((0,-.5,.03))),.05,(1,.55,.18),.10); lamp('AREA',tuple(TM@V((0,-.012,0))),tuple(TM@V((0,-.6,-.1))),.07,(.45,1,.70),.12); lamp('AREA',(.1,-.25,.12),(.0,.9,-.50),.42,(.80,.90,1.),.5)
else:
    bg.inputs[0].default_value=(.10,.12,.15,1); bg.inputs[1].default_value=1.; lamp('SUN',(0,0,0),(-.35,-.90,-.42),5,(.78,.87,1),.06)
''')
rep("S.render.border_min_y,S.render.border_max_y=.29,.40,.50,.68" if 0 else "S.render.border_min_x,S.render.border_max_x,S.render.border_min_y,S.render.border_max_y=.29,.40,.50,.68","S.render.border_min_x,S.render.border_max_x,S.render.border_min_y,S.render.border_max_y=.42,.62,.36,.60")
open('cab.py','w').write(s)
