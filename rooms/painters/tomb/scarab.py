# the gold beetle on the obelisk, from above: python3 scarab.py spp width out
import sys; src=open('tomb.py').read(); sys.argv=['x','base',sys.argv[1],sys.argv[2],sys.argv[3]]
exec(src[:src.index("def quad(p,m")]); cam.location=(0,-4,0); co_.type='ORTHO'; co_.ortho_scale=2.6; co_.shift_y=0; S.render.resolution_y=WID; S.render.film_transparent=True
def ell(c,s,m,cut=None): bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=32,location=c); o=bpy.context.object; o.scale=s; o.data.materials.append(m); o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons)); return o
for q in(-1,1):
    ell((q*.27,0,-.18),(.30,.30,.62),TURQ if 0 else LAPIS); ell((q*.27,-.04,-.18),(.285,.285,.58),GOLD)
    for i in range(3): rod((q*(.20+.09*i),-.31+.03*i*i,.25-.05*i),(q*(.16+.07*i),-.26+.05*i,-.62+.09*i),.012,GOLD2,8)
    for a,b,c in(((.45,.10,.45),(.88,.02,.72),(.80,.0,1.02)),((.52,.10,.05),(1.0,.02,.12),(1.12,.0,-.22)),((.48,.10,-.40),(.90,.02,-.62),(.82,.0,-1.0))): rod((q*a[0],a[1],a[2]),(q*b[0],b[1],b[2]),.060,GOLD); rod((q*b[0],b[1],b[2]),(q*c[0],c[1],c[2]),.040,GOLD); ell((q*b[0],b[1],b[2]),(.066,.066,.066),GOLD)
ell((0,0,.45),(.56,.30,.24),GOLD); ell((0,.0,.74),(.30,.20,.17),GOLD); [ell((x,.0,.90-abs(x)*.35),(.05,.05,.07),GOLD) for x in(-.2,-.1,0,.1,.2)]; ell((0,-.24,.46),(.13,.06,.10),CARN)
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.9,.55,.28,1); w.node_tree.nodes['Background'].inputs[1].default_value=.30
for p,e,c,z in(((-3,-3.2,3),330,(1,.66,.34),1.2),((3.2,-2.5,1.2),120,(1,.55,.25),.8)): l_=bpy.data.lights.new('a','AREA'); o=bpy.data.objects.new('a',l_); S.collection.objects.link(o); o.location=p; o.rotation_euler=(-V(p)).to_track_quat('-Z','Y').to_euler(); l_.energy=e; l_.color=c; l_.size=z
S.render.filepath=OUT; bpy.ops.render.render(write_still=True)
