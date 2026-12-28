import sys; from cast import *; from person import show; import look
P_ = []
for i, n in enumerate(sys.argv[1:]):
    c = CAST[n](); s = c.make(); s.where = (0, 0, 0, 0); w = s.P.at('wrist.R'); wl = s.P.at('wrist.L')
    s.parts = [p for p in s.parts if p['name'] not in ('locks', 'fall')]; show([s], f'hand-{n}', [((w[0] * .3, w[1] + .75, w[2] + .25), tuple(w * .5 + wl * .5 + V(0, .06, .03))), ((w[0] + .35, w[1] - .30, w[2] + .55), tuple(w * .6 + wl * .4 + V(0, .06, .02)))], 460, 420, 50, 16)
