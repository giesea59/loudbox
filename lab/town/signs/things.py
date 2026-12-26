# things.py: what rig.py builds. f, cx, cy: the picture's lens (pixels); H: how high the camera flies over the ground (meters); sky: the evening's light in the picture's own numbers (a white thing in it looks like this)
VIEWS = {
 '7-coast': dict(w=1966, h=1512, f=1750, cx=983, cy=379, H=57., sky=dict(up=(.105, .13, .20), side=(.045, .050, .072), down=(.012, .012, .014), sunset=((0, 1, .10), (.50, .20, .06)))),
 'near-oldtown': dict(w=2688, h=1512, f=2500, cx=1344, cy=756, sky=dict(up=(.10, .11, .16), side=(.05, .05, .066), down=(.016, .013, .012), sunset=((-.3, .6, .2), (.25, .12, .05)))),
 '5-dry': dict(w=3158, h=1512, f=2600, cx=1579, cy=379, H=40., sky=dict(up=(.07, .09, .14), side=(.035, .04, .055), down=(.02, .014, .011), sunset=((1, .3, .1), (.10, .05, .03)))),
 '2-river': dict(w=2137, h=1512, f=1900, cx=1068, cy=379, H=30., sky=dict(up=(.07, .095, .16), side=(.045, .06, .095), down=(.02, .03, .045), sunset=((0, 1, .1), (.03, .03, .05)))),
}
WARM = (1., .60, .27)
THINGS = {
 'roadboard': dict(view='7-coast', box=[1490, 1190, 340, 230], build='billboard', at=(1652, 1392), turn=-20, w=17., h=5.6, up=3.7, lamps=5, color=(1., .84, .62), watts=1500),
 'gable': dict(view='near-oldtown', box=[480, 352, 275, 355], build='wallamps', wall=dict(quad=[[508, 384], [735, 402.5], [738, 683], [514.5, 650]], width=6.), lamps=[(.72, 1.22, .72), (5.02, 1.60, .72), (2.62, -.18, .62)], color=WARM, watts=34),
 'saloon': dict(view='5-dry', box=[545, 930, 262, 200], build='wallamps', tin=True, r=.27, wall=dict(quad=[[568, 952], [783, 965.5], [793, 1121], [579, 1106]], width=8.), lamps=[(.62, 1.02, .95), (3.12, 1.02, .95), (5.62, 1.02, .95)], color=(1., .58, .24), watts=75),
 'bridge': dict(view='2-river', box=[930, 905, 245, 100], build='cloth', bent=True, wall=dict(quad=[[950, 925.5], [1155, 925.5], [1155, 985], [950, 985]], width=8.3), w=8.3, h=2.41, lamps=[(.55 + .92 * i, 1.05, -.42) for i in range(9)], color=(1., .42, .20), watts=34, fill=(4.1, -5.5, -3.2, (1., .62, .34), 42)),
}
