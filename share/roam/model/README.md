# The city as a model in Blender (to look at a layout before it is built)
Built from the real houses of the streets that stand (share/roam/city), so what one sees is Vesper. Unfinished work: the landmarks are simple, cars are boxes, nothing of it is in the game.
1. `mkdir -p /tmp/vesper-model; node layout.js` the streets, `PLAN=1 node --max-old-space-size=6000 pieces.js` the houses (writes about 50 MB)
2. in this folder, with Blender as a Python module (`pip install bpy numpy pillow`, 5.3): `python shot.py` puts it together (1 min), `python cam.py '[{"name":"a","eye":[640,-1060,540],"at":[690,500,30],"fov":64,"size":[1000,600],"n":10,"ev":1.3}]'` takes a picture, `python post.py a 900 .00022` adds the air
`node places.js` writes town/vesper-places.json (plain data for any map) out of town/vesper-plan.js.
