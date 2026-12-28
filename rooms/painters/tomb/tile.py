# a stone block's face: python3 tile.py K mode width out
import sys; K,MODE=int(sys.argv[1]),sys.argv[2]; src=open('tomb.py').read(); sys.argv=['x',MODE,'24' if MODE=='alb' else '16',sys.argv[3],sys.argv[4]]
exec(src[:src.index("def quad(p,m")]); exec(src[src.index("def quad(p,m"):src.index("def ubox(")])
cam.location=(0,-4,0); co_.type='ORTHO'; co_.ortho_scale=1.25; co_.shift_y=0; S.render.resolution_y=round(WID*.5); S.render.film_transparent=False
T=carved('t','tile%d'%K,((.20,.14,.08),(.36,.26,.155),(.50,.385,.245)),dist=.035,wear=.63,sc=4.); quad([(-.625,0,-.3125),(.625,0,-.3125),(.625,0,.3125),(-.625,0,.3125)],T)
exec(src[src.index("    S.world=bpy.data.worlds.new('w'); S.world.use_nodes=True; S.world"):].replace('\n    ','\n').lstrip())
