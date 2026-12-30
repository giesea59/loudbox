import sys,time
exec(open('ray.py').read())
T0=time.time();exec(open('town.py').read());exec(open('marks.py').read());print('marks',time.time()-T0);exec(open('ground.py').read());print('ground',time.time()-T0)
# evening: the west glows, the rest is blue
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;t=w.node_tree;t.nodes.clear();co=N(t,'ShaderNodeTexCoord');s=N(t,'ShaderNodeSeparateXYZ');t.links.new(co.outputs['Generated'],s.inputs[0])
cr=N(t,'ShaderNodeValToRGB');cr.color_ramp.elements[0].position=0;cr.color_ramp.elements[0].color=(.42,.20,.12,1);cr.color_ramp.elements[1].position=.75;cr.color_ramp.elements[1].color=(.018,.035,.10,1);e_=cr.color_ramp.elements.new(.10);e_.color=(.30,.19,.20,1);e_=cr.color_ramp.elements.new(.28);e_.color=(.07,.10,.21,1);t.links.new(s.outputs[2],cr.inputs[0])
d=N(t,'ShaderNodeVectorMath',operation='DOT_PRODUCT');d.inputs[1].default_value=(-.93,.36,.0);t.links.new(co.outputs['Generated'],d.inputs[0]);r=N(t,'ShaderNodeMapRange');r.inputs[1].default_value=-.2;r.inputs[2].default_value=1;r.inputs[3].default_value=.55;r.inputs[4].default_value=1.9;t.links.new(d.outputs['Value'],r.inputs[0]);bg=N(t,'ShaderNodeBackground');t.links.new(cr.outputs[0],bg.inputs[0]);t.links.new(r.outputs[0],bg.inputs[1]);out=N(t,'ShaderNodeOutputWorld');t.links.new(bg.outputs[0],out.inputs[0])
su=bpy.data.lights.new('sun','SUN');su.energy=1.5;su.color=(1,.50,.24);su.angle=.05;so=obj(su,'sun');so.rotation_euler=(Vector((0,0,0))-Vector((-.93,.30,.17))).to_track_quat('-Z','Y').to_euler()
mo=bpy.data.lights.new('moon','SUN');mo.energy=.75;mo.color=(.45,.6,1);mo.angle=.3;so=obj(mo,'moon');so.rotation_euler=(-Vector((.25,-.5,.8))).to_track_quat('-Z','Y').to_euler()
sc.render.engine='CYCLES';cy=sc.cycles;cy.use_denoising=True;cy.denoiser='OPENIMAGEDENOISE';cy.max_bounces=4;cy.diffuse_bounces=2;cy.glossy_bounces=2;cy.transmission_bounces=2;cy.transparent_max_bounces=8;cy.sample_clamp_indirect=4;cy.sample_clamp_direct=0;cy.use_light_tree=True;cy.caustics_reflective=False;cy.caustics_refractive=False
sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast';sc.view_settings.exposure=.9
sc.render.film_transparent=False;sc.render.use_persistent_data=True
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c'));COL.objects.link(cam);sc.camera=cam;cam.data.clip_end=20000
bpy.ops.wm.save_as_mainfile(filepath='/tmp/vesper-model/town.blend');print('saved',time.time()-T0)
