"""python one.py out kind [kind2..]: single rooms behind a window in an otherwise empty house, traced small"""
import sys, math, time; from scene import *; import lane, rooms; from lane import *; from kit import Kit
import bpy
for k in sys.argv[3:]:
    lane.LAMPS.clear(); K = Kit(1); K.at((0,0,0),(-1,0,0),(0,1,0)); two = k in ('stars','sewing','guitars','desk'); wins=[(-.95,1.15,1.75),(.95,1.15,1.75)] if two else [(0,1.15,1.75)]; g=k in ('cycles',)
    house(K, -2.6 if two else -1.6, 2.6 if two else 1.6, wins, 'brick', (.4,.38,.36), [k,'+'] if two else [k], floors=(1,)); L=list(lane.LAMPS)
    s=start(int(sys.argv[2]), 560, 420); mats={n:material(n) for n in MATS}; mesh('a',K.F,mats); lamps(L); c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); bpy.context.scene.collection.objects.link(o); s.camera=o
    from mathutils import Vector as Vv; e=Vv((.95 if two else .1,.75,5.95)); a=Vv((-.55 if two else .0,-2.4,5.35)); o.location=e; o.rotation_euler=(a-e).to_track_quat('-Z','Y').to_euler(); c.sensor_width=36; c.lens=20 if two else 22; s.view_settings.view_transform='AgX'; s.view_settings.exposure=1.2; c.clip_start=.02
    s.render.image_settings.file_format='JPEG'; s.render.filepath=f'{sys.argv[1]}/{k}.jpg'; bpy.ops.render.render(write_still=True); print(k,len(K.F),flush=True)
