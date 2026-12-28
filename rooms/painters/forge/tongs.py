# the tongs, holding: python3 tongs.py spp width out
import sys; sys.argv=['x','tongs']+sys.argv[1:]
src=open('/home/user/lab/fg/forge.py').read().split('\n'); exec('\n'.join(l for l in src[1:42]).replace("MODE[:3] in('ham','bel')","True"))
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.10,.055,.030,1)
def lamp(p,e,c,s): a=bpy.data.lights.new('a','AREA'); o=bpy.data.objects.new('a',a); S.collection.objects.link(o); a.energy=e; a.color=c; a.size=s; o.location=p; o.rotation_euler=(V((0,1.2,-.72))-V(p)).to_track_quat('-Z','Y').to_euler()
lamp((-.3,1.9,-.1),14,(1,.42,.12),.7); lamp((-.25,.9,-.75),5,(1,.60,.25),.25); lamp((.8,.2,.6),3,(.5,.6,1),.8)
D=ray(0,.5,((0,0,-.72),(0,0,1))); C=V(D)       # the jaws are at the middle of the picture; the handles run down to the right
def bent(pts,rad,m):
    for a,b in zip(pts,pts[1:]): rod(a,b,rad,m,16); lathe([(0,-rad),(rad*.7,-rad*.7),(rad,0),(rad*.7,rad*.7),(0,rad)],m,Matrix.Translation(b),14)
X=V((.80,-.60,.12)).normalized(); Y=V((.60,.80,0)).normalized()
for s in(1,-1):
    p=lambda a,b,h=0: C+X*a+Y*b*s+V((0,0,h+.004*s))
    bent([p(-.075,.016,-.006),p(-.02,.030),p(.05,.026),p(.10,0),p(.16,-.018),p(.34,-.030),p(.75,-.040,.03)],.0085,WORK)
    box(-.045,.045,-.006,.006,-.012,.012,WORK,.003,2,mw=Matrix.Translation(p(-.075,.014,-.008))@Matrix((( X.x,Y.x,0),(X.y,Y.y,0),(X.z,0,1))).to_4x4())
lathe([(0,-.02),(.012,-.018),(.012,.018),(0,.022)],STEEL,Matrix.Translation(C+X*.10),20)
S.render.threads_mode='FIXED'; S.render.threads=4; S.render.use_border=S.render.use_crop_to_border=True; bx=(-.20,.60,.36,1.02); S.render.border_min_x,S.render.border_max_x=[(q+AS/2)/AS for q in bx[:2]]; S.render.border_min_y,S.render.border_max_y=1-(bx[3]+.17)/TALL,1-(bx[2]+.17)/TALL
S.render.filepath=OUT; bpy.ops.render.render(write_still=True); print('ok')
