W_=bpy.data.worlds.new('w'); S.world=W_; W_.use_nodes=True; nt=W_.node_tree; bg=nt.nodes['Background']
FL=bpy.data.lights.new('f','POINT'); FL.energy=120; FL.color=(1,.42,.12); FL.shadow_soft_size=.24; FO_=bpy.data.objects.new('f',FL); FO_.location=(FX,FY-.05,FZ+.78); C.objects.link(FO_)
SU=bpy.data.lights.new('s','SUN'); SU.energy=3; SU.angle=.02; SU.color=(1,1,1); SO=bpy.data.objects.new('s',SU); SO.rotation_euler=(math.radians(52),0,math.radians(-58)); C.objects.link(SO)
def light(dome=0,moon=0,cab=0,fire=0):
    # the dome: brighter overhead and to the north, where the lights are
    bg.inputs[1].default_value=dome; SO.hide_render=not moon; SU.energy=3*moon; FO_.hide_render=not fire
    for o in LC: o.hide_render=not cab
    for m,e in((GLOW,7),(LAMPG,30),(CUR,1.2)): m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=e*cab
def shot(n): S.render.filepath=OUT+n; bpy.ops.render.render(write_still=True); print('shot',n,flush=True)
n=nt.nodes; l=nt.links; tc=n.new('ShaderNodeTexCoord'); sp=n.new('ShaderNodeSeparateXYZ'); l.new(tc.outputs['Generated'],sp.inputs[0]); r=n.new('ShaderNodeMapRange'); r.inputs[1].default_value=-.05; r.inputs[2].default_value=.75; l.new(sp.outputs[2],r.inputs[0]); r2=n.new('ShaderNodeMapRange'); r2.inputs[1].default_value=-.7; r2.inputs[2].default_value=.9; r2.inputs[3].default_value=.35; r2.inputs[4].default_value=1.5; l.new(sp.outputs[1],r2.inputs[0]); mu=n.new('ShaderNodeMath'); mu.operation='MULTIPLY'; l.new(r.outputs[0],mu.inputs[0]); l.new(r2.outputs[0],mu.inputs[1]); cr=n.new('ShaderNodeCombineColor'); [l.new(mu.outputs[0],cr.inputs[i]) for i in range(3)]; l.new(cr.outputs[0],bg.inputs[0])
json.dump(DATA,open(OUT+'data.json','w'))
if os.environ.get('B'): b=[float(q) for q in os.environ['B'].split(',')]; S.render.use_border=S.render.use_crop_to_border=True; S.render.border_min_x,S.render.border_max_x,S.render.border_min_y,S.render.border_max_y=b
if MODE=='data': pass
elif MODE=='look': light(.35,.10,1,1); shot('look')
elif MODE=='depth':
    m=bpy.data.materials.new('dep'); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; n.clear(); c=n.new('ShaderNodeCameraData'); mr=n.new('ShaderNodeMath'); mr.operation='LOGARITHM'; mr.inputs[1].default_value=10; l.new(c.outputs['View Distance'],mr.inputs[0]); e=n.new('ShaderNodeEmission'); l.new(mr.outputs[0],e.inputs[0]); o=n.new('ShaderNodeOutputMaterial'); l.new(e.outputs[0],o.inputs[0]); bpy.context.view_layer.material_override=m; light(0,0,0,0); S.cycles.use_denoising=False; S.cycles.max_bounces=0; shot('depth')
elif MODE=='test': 
    for k,a in dict(dome=(1,0,0,0),moon=(0,1,0,0),cab=(0,0,1,0),fire=(0,0,0,1)).items(): light(*a); shot('t_'+k)
else: light(*dict(dome=(1,0,0,0),moon=(0,1,0,0),cab=(0,0,1,0),fire=(0,0,0,1))[MODE]); shot(MODE)
