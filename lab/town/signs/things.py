# things.py: what rig.py builds. f, cx, cy: the picture's lens (pixels); H: how high the camera flies over the ground (meters); sky: the evening's light in the picture's own numbers (a white thing in it looks like this)
VIEWS = {
 '7-coast': dict(w=1966, h=1512, f=1750, cx=983, cy=379, H=57., sky=dict(up=(.105, .13, .20), side=(.045, .050, .072), down=(.012, .012, .014), sunset=((0, 1, .10), (.50, .20, .06)))),
 'near-oldtown': dict(w=2688, h=1512, f=2500, cx=1344, cy=756, sky=dict(up=(.10, .11, .16), side=(.05, .05, .066), down=(.016, .013, .012), sunset=((-.3, .6, .2), (.25, .12, .05)))),
 '5-dry': dict(w=3158, h=1512, f=2600, cx=1579, cy=379, H=40., sky=dict(up=(.07, .09, .14), side=(.035, .04, .055), down=(.02, .014, .011), sunset=((1, .3, .1), (.10, .05, .03)))),
 '3-woods': dict(w=2406, h=1512, f=2000, cx=1203, cy=379, H=18., sky=dict(up=(.060, .080, .115), side=(.038, .050, .070), down=(.014, .018, .016), sunset=((0, 1, .1), (.02, .03, .05)))),
 'near-fair': dict(w=2688, h=1512, f=2300, cx=1344, cy=180, H=9.4, sky=dict(up=(.050, .055, .080), side=(.050, .042, .045), down=(.030, .022, .018), sunset=((.6, 1, .1), (.10, .06, .05)))),
 '2-river': dict(w=2137, h=1512, f=1900, cx=1068, cy=379, H=21.7, sky=dict(up=(.07, .095, .16), side=(.045, .06, .095), down=(.02, .03, .045), sunset=((0, 1, .1), (.03, .03, .05)))),
}
WARM = (1., .60, .27)
THINGS = {
 'roadboard': dict(view='7-coast', box=[1490, 1190, 340, 230], build='billboard', at=(1652, 1392), turn=-20, w=17., h=5.6, up=3.7, lamps=5, color=(1., .84, .62), watts=1500),
 'gable': dict(view='near-oldtown', box=[480, 352, 275, 355], build='signlamps', wall=dict(quad=[[508, 384], [735, 402.5], [738, 683], [514.5, 650]], width=6.), lamps=[(1.16, 1.70, 1.25, 1.55, 3.9, 250), (5.62, 1.95, 1.25, 4.35, 4.1, 250), (3.55, -.62, 1.0, 2.52, 1.25, 105)], color=WARM),
 'saloon': dict(view='5-dry', box=[545, 930, 262, 200], build='signlamps', tin=True, r=.25, wall=dict(quad=[[568, 952], [783, 965.5], [793, 1121], [579, 1106]], width=8.), batten=(1.98, 6.38, 1.22), lamps=[(2.5, 1.22, 1.35, 1.35, 4.1, 300), (4.25, 1.22, 1.35, 3.35, 4.1, 300), (6.0, 1.22, 1.35, 5.3, 4.1, 300)], color=(1., .58, .24)),
 'bridge': dict(view='2-river', box=[930, 905, 245, 100], build='cloth', bent=True, wall=dict(quad=[[950, 925.5], [1155, 925.5], [1155, 985], [950, 985]], width=8.3), w=8.3, h=2.41, lamps=[(.55 + .92 * i, 1.05, -.42) for i in range(9)], color=(1., .42, .20), watts=34, fill=(4.1, -5.5, -3.2, (1., .62, .34), 42)),
 'folding1': dict(view='near-fair', box=[985, 1232, 190, 228], build='folding', at=(1078, 1418), turn=-24, watts=9),
 'folding2': dict(view='near-fair', box=[1075, 1018, 130, 182], build='folding', at=(1138, 1172), turn=18, watts=9),
 'nobori1': dict(view='2-river', box=[520, 1130, 85, 225], build='nobori', bent=True, at=(543, 1338), turn=-6, w=.86, h=3.3, watts=26, dice=1.),
 'nobori2': dict(view='2-river', box=[1632, 925, 70, 175], build='nobori', bent=True, at=(1652, 1088), turn=4, w=.86, h=3.3, watts=26, dice=3.2),
 'woodgate': dict(view='3-woods', box=[1475, 925, 270, 195], build='woodgate', at=(1610, 1096), turn=10, watts=16),
 'noticeboard': dict(view='3-woods', box=[1296, 1005, 140, 145], build='noticeboard', at=(1366, 1132), turn=-14, watts=9),
 'swimlantern': dict(view='2-river', box=[1030, 1200, 44, 52], K=10, build='swimlantern', at=(1052, 1240), turn=9, watts=5., sprite=4.5),
}
