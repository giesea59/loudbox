# The sunken city outside the bell. x right, y away, z up, metres, the eye at 0. sea2.py look|amb|nor|col|depth|data [spp] [width]: like sea.py; the lamp is worked out in the page
import os
os.environ.setdefault('OUTD','/home/user/lab/ds2/out/')
A=open('/home/user/lab/ds/sea.py').read(); exec(A[:A.index("# ---------- the sea's floor and the steps")].replace("HV=.52; G0=-1.8","HV=.45; G0=-1.3")); exec(A[A.index("def jar("):A.index("CLAY=mat(")].replace("CLAY",""));
CLAY=mat('clay',((.32,.14,.07),(.52,.27,.15),(.14,.18,.10)),bump=.006,scale=4.,algae=.4); exec(A[A.index("def fan("):A.index("fan(-2.55,")]); rnd=random.Random(12)
quad=lambda M,w,h,d: [[round(c,4) for c in M@V((a*w/2,d,b*h/2))] for a,b in((-1,1),(1,1),(1,-1),(-1,-1))]
nx,ny=170,120; vs=[]
for j in range(ny+1):
    y=2.4+70*(j/ny)**2.2
    for i in range(nx+1): x=(i/nx-.5)*2*(3.2+1.25*y); vs.append((x,y,G0+.12*N.noise(V((x*.5,y*.5,1)))+.05*N.noise(V((x*1.6,y*1.3,4)))+.10*max(0,abs(x)-5)**1.05*.5))
put(mesh(vs,[(j*(nx+1)+i,j*(nx+1)+i+1,(j+1)*(nx+1)+i+1,(j+1)*(nx+1)+i) for j in range(ny) for i in range(nx)],SAND,True))
SIGN=[]; K=F
def at(u,v,y): return V((u*y/K,y,(HV-v)*y/K))
def name(u,v,w,y,yaw=0,roll=0,lean=0,more=(.16,.14),deep=.5,line=0,seed=1,down=0,sq=.355):   # a stone with a name on its face
    W=w*y/K; H=W*sq; M=T(at(u,v,y))@RZ(yaw)@RX(-lean)@RY(roll); mx,mz=more; rock((-W/2-mx,W/2+mx,0,deep,-H/2-mz-down,H/2+mz),SLAB,.010,min(.09,W/22),M,seed,.075); SIGN.append(dict(q=quad(M,W,H,-.014),line=line)); return M,W,H
def wall(x0,x1,y,z0,z1,d,bw,bh,seed,miss=.0,gone=lambda x,z:False,M=Matrix()):
    r=random.Random(seed); k=0; z=z0
    while z<z1-.05:
        hh=min(bh*r.uniform(.9,1.1),z1-z); x=x0-(bw*.5 if k%2 else 0)
        while x<x1:
            w=bw*r.uniform(.75,1.25); a,b=max(x,x0),min(x+w,x1)
            if b-a>.12 and not gone((a+b)/2,z+hh/2) and r.random()>miss: rock((a+.006,b-.006,y+r.uniform(-.05,.04),y+d,z+.004,z+hh-.004),ST,.02,.11,M@T((0,0,r.uniform(-.006,.006))),r.random()*90,.08)
            x+=w
        z+=hh; k+=1
# ---- a temple on the left: beam, columns, what is left of its gable
name(-.555,.215,.35,9.5,line=0,seed=3,more=(.45,.12),deep=1.0); zt=(HV-.215)*9.5/K+.355*.35*9.5/K/2+.12; zb=zt-(.355*.35*9.5/K+.24)
for i,x in enumerate((-6.35,-4.95,-3.55,-2.45)): column(x,9.95,G0+.35,zb-.30,.27,i+3,True)
rock((-7.4,-1.8,9.3,11.5,G0-.2,G0+.35),ST,.03,.16,Matrix(),5,.1); rock((-7.1,-2.0,8.85,9.4,G0-.2,G0+.12),ST,.03,.16,Matrix(),6,.1)
for a,b,rl,sd in((-6.6,-4.75,-.27,21),(-4.2,-2.9,.27,22)): c=(a+b)/2; rock((-(b-a)/2,(b-a)/2,0,.7,-.13,.13),ST,.03,.10,T((c,9.4,zt+.36+(.12 if rl>0 else .02)))@RY(rl),sd,.10)
rock((-5.6,-3.3,9.7,10.1,zt,zt+.42),ST,.05,.12,Matrix(),23,.2); wall(-6.8,-2.2,12.2,G0+.3,zb,.4,1.1,.5,31,.10)
# ---- the great gate in the middle, further off
g=13.; M,W,H=name(-.055,.150,.315,g,line=0,seed=8,more=(.35,.16),deep=1.4); gx=-.055*g/K; gt=(HV-.150)*g/K; gb=gt-H/2-.16; rock((gx-W/2-.65,gx+W/2+.65,g-.25,g+1.5,gb-.30,gb),ST,.03,.14,Matrix(),9,.08); rock((gx-W/2-.55,gx+W/2+.2,g-.15,g+1.5,gt+H/2+.16,gt+H/2+.42),ST,.04,.14,Matrix(),10,.14)
R0=1.02; zc=gb-.30-R0-.46
for i in range(9):   # the arch, stone by stone
    a=(i+.5)*math.pi/9; rock((-.19,.19,0,1.3,R0,R0+.46+(.10 if i==4 else 0)),ST,.015,.09,T((gx,g-.05,zc))@RY(a-math.pi/2),40+i,.05)
for s in(-1,1): wall(gx+(s*(R0+.03) if s>0 else -W/2-.45),gx+(W/2+.45 if s>0 else -(R0+.03)),g,G0,gb-.30,1.3,.7,.42,50+s,.0,lambda x,z:math.hypot(x-gx,max(0,z-zc))<R0+.40 and z>zc)
# ---- a wall with a name between the gate and the house on the right
name(.215,.330,.255,11.,line=1,seed=14,more=(.08,.07),deep=.5); wall(.75,3.6,11.12,G0,2.1,.5,.75,.40,61,.04,lambda x,z:abs(x-2.0)<1.2 and abs(z-1.12)<.42 or z>1.2+.9*N.noise(V((x*.9,2,3)))+.45)
# ---- the house on the right: a door with its beam
name(.505,.205,.33,10.,line=0,seed=17,more=(.32,.12),deep=.9); hz=(HV-.205)*10/K; hh=.355*.33*10/K/2+.12
for x0,x1 in((2.75,3.45),(5.15,5.95)): wall(x0,x1,10.08,G0,hz-hh,.8,.62,.45,71,0)
wall(5.95,9.5,10.4,G0,3.2,.6,.9,.48,73,.05,lambda x,z:z>3.3-(x-5.9)*.55+.5*N.noise(V((x,1,1)))); wall(2.9,5.9,10.3,hz+hh,hz+hh+.9,.6,.8,.42,74,.12,lambda x,z:z>hz+hh+.25+(x-2.9)*.2)
# ---- grave stones, a plinth with an urn, steps
def stele(u,v,w,y,yaw,line,seed,lean=0):
    M,W,H=name(u,v,w,y,yaw,0,lean,(.10,.09),.24,line,seed); M=T(at(u,v,y))@RZ(yaw)@RX(-lean); z0=G0-.1-(HV-v)*y/K; rock((-W/2-.10,W/2+.10,.015,.24,z0,-H/2-.10),ST,.012,.08,M,seed+1,.06); n=14; vs=[]
    for d in(.02,.23): vs+=[((W/2+.10)*math.cos(a*math.pi/n),d,H/2+.10+(W/2+.10)*.45*math.sin(a*math.pi/n)) for a in range(n+1)]
    k=n+1; put(mesh(vs,[tuple(range(k))[::-1],tuple(range(k,2*k))]+[(a,a+1,k+a+1,k+a) for a in range(n)]+[(0,k,2*k-1,k-1)],SLAB),M); rock((-W/2-.24,W/2+.24,-.12,.40,z0-.05,z0+.22),ST,.02,.09,M,seed+2,.08)
stele(-.700,.430,.230,6.2,-.24,1,24); stele(.735,.415,.235,6.1,.30,1,27,.04)
M,W,H=name(-.335,.405,.25,8.,line=1,seed=30,more=(.12,.10),deep=1.2,yaw=.05); px,pz=-.335*8/K,(HV-.405)*8/K; rock((px-W/2-.28,px+W/2+.28,7.85,9.5,pz-H/2-.30,pz-H/2-.09),ST,.015,.10,Matrix(),31,.06); rock((px-W/2-.2,px+W/2+.2,7.9,9.4,pz+H/2+.09,pz+H/2+.24),ST,.015,.09,Matrix(),32,.06); rock((px-W/2-.05,px+W/2+.05,8.0,9.3,G0-.1,pz-H/2-.30),ST,.02,.10,Matrix(),33,.06)
jar(T((px-.25,8.6,pz+H/2+.24)),1.5,CLAY); jar(T((px+.55,8.5,pz+H/2+.30))@RZ(.6)@RY(1.45),.95,CLAY)
M,W,H=name(-.075,.505,.29,7.,line=2,seed=36,more=(.25,.05),deep=1.5); sx,sz=-.075*7/K,(HV-.505)*7/K; [rock((sx-W/2-.35-k*.22,sx+W/2+.35+k*.22,7-.32*(k+1),8.4,G0-.2,sz-H/2-.05-k*.22),ST,.015,.11,Matrix(),37+k,.07) for k in range(3)]
column(sx-1.15,7.5,sz+H/2+.05,sz+H/2+.75,.19,61,False); column(sx+1.05,7.5,sz+H/2+.05,sz+H/2+.45,.19,62,False)
# ---- fallen pieces, close by
name(-.475,.590,.315,4.8,.16,-.10,.30,(.30,.10),.6,2,43,.42); name(.415,.470,.260,6.5,-.12,.085,.28,(.16,.16),.32,1,45,.95); name(.600,.635,.270,4.6,-.22,-.10,.42,(.10,.10),.5,2,47,.42); name(.095,.655,.285,4.35,.06,.05,.42,(.12,.08),.5,2,49,.42)
column(0,0,0,2.4,.23,31,False,T((-3.0,5.6,G0+.16))@RZ(.35)@RY(math.pi/2-.04)); column(0,0,0,1.1,.21,32,False,T((3.6,5.2,G0+.12))@RZ(-.9)@RY(math.pi/2-.08))
[rock((-s,s,-s,s,-s*.7,s*.7),ST,.03,.07,T((x,y,G0+s*.4))@RZ(a)@RX(a*.5),80+i,.1) for i,(x,y,s,a) in enumerate(((-2.7,6.6,.24,.4),(-1.0,5.7,.17,1.),(1.5,5.9,.20,.9),(1.9,7.6,.26,.2),(-4.6,7.2,.34,.7),(4.8,7.2,.40,.3),(.9,6.7,.12,.3),(-1.6,6.4,.13,.8),(2.9,8.6,.3,.5),(-.2,9.6,.25,.2),(3.1,5.9,.15,.6)))]
jar(T((-.95,5.0,G0+.16))@RZ(.5)@RY(1.2),1.1,CLAY); jar(T((-.62,5.35,G0+.05))@RY(.25)@RX(.2),1.05,CLAY); jar(T((1.32,5.0,G0+.16))@RZ(-1.2)@RY(1.4),.9,CLAY)
# ---- far away: towers, arches, a tall needle: only shapes in the murk
for x,y,w,h in((-15,22,2.6,8),(-20.5,28,2.4,11.5),(-25,36,5,15),(15.5,22,2.2,7.5),(21,30,4,12),(28,38,5,16),(-11.5,20,1.4,4.4),(17,20,1.4,4),(6.5,30,3,9.5),(-7,32,3.2,11)):
    rock((x-w/2,x+w/2,y,y+w,G0,G0+h),ST,.25,.7,Matrix(),x,.5); rock((x-w/2-.3,x+w/2+.3,y-.3,y+w+.3,G0+h*.62,G0+h*.66),ST,.12,.5,Matrix(),x+1,.3)
put(mesh([(2.7+sx_*w,19+sy*w,z) for z,w in((G0,.75),(8.2,.42),(8.9,.0)) for sx_,sy in((-1,-1),(1,-1),(1,1),(-1,1))],[(j*4+a,j*4+(a+1)%4,j*4+4+(a+1)%4,j*4+4+a) for j in range(2) for a in range(4)],ST))
# ---- what grows
fan(-1.05,6.3,G0,.7,CORR,3,.2); fan(-4.6,6.4,G0,1.0,CORP,4,-.2); fan(4.6,6.3,G0,.9,CORO,5,.2); fan(-3.2,9.1,G0+.35,.55,CORO,8); fan(1.6,6.6,G0,.65,CORR,9); fan(-5.9,9.35,zt+.1,.55,CORP,10); fan(.75,12.9,gt+H/2+.35,.6,CORR,12); fan(5.4,9.9,hz+hh,.6,CORP,13); fan(2.05,5.2,G0,.5,CORP,14)
tubes(-2.5,5.4,G0+.05,1.,SPO,5); tubes(3.3,4.9,G0+.1,.9,SPO,6); tubes(-1.75,8.6,G0,1.,CORP,7); tubes(2.6,7.4,G0,.9,SPO,8); tubes(3.0,9.95,hz+hh+.02,.6,CORO,9); tubes(-1.6,7.3,sz+H/2-.2,.5,CORO,11)
lump(-.75,4.7,G0+.02,.15,SPO,3); lump(1.6,4.6,G0+.02,.16,CORO,4); lump(-3.3,6.9,G0,.22,CORP,5); lump(5.2,6.0,G0,.32,CORR,6); lump(.6,8.0,G0+.3,.2,CORR,7); lump(-2.5,7.6,G0,.2,SPO,8)
for i,(x,y,z,h) in enumerate(((-2.2,5.9,G0,.8),(-3.6,7.4,G0,1.2),(1.0,5.6,G0,.7),(3.9,5.6,G0,1.),(5.6,7.6,G0,1.8),(-5.6,7.6,G0,2.),(-.2,5.8,G0,.5),(2.2,8.6,G0,1.1),(-6.9,9.2,G0+.35,1.4),(1.5,11.,1.4,.7),(-1.2,12.9,gt+H/2+.4,.7),(4.6,10.0,hz+hh+.1,.6),(6.6,9.6,G0,2.4),(-7.6,10.2,G0,2.6),(-2.0,9.0,G0,1.),(3.2,6.9,G0,.8))): weeds(x,y,z,h,40+i,14 if h>.8 else 9)
W_=bpy.data.worlds.new('w'); S.world=W_; W_.use_nodes=True; BG=W_.node_tree.nodes['Background']
def sun(d,e,col,ang): L=bpy.data.lights.new('l','SUN'); L.energy=e; L.angle=ang; L.color=col; o=bpy.data.objects.new('l',L); o.rotation_euler=V(d).to_track_quat('-Z','Y').to_euler(); C.objects.link(o)
BG.inputs[0].default_value=(.25,.55,.80,1) if MODE=='look' else (1,1,1,1); BG.inputs[1].default_value=dict(look=.35,amb=1.).get(MODE,0)
if MODE in('look','sky'): sun((.45,.55,-1),3.,(.7,.9,1.),.10)
json.dump(dict(sign=SIGN,ground=G0,hv=HV),open(OUT+'data.json','w')); print('ready',len(C.objects),round(time.time()-t0),flush=True)
if MODE!='data': S.render.filepath=OUT+MODE; bpy.ops.render.render(write_still=True); print('shot',MODE,round(time.time()-t0),flush=True)
