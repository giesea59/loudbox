# wt/cab (branch warlord/cab, from warlord/storm 3d9525a): the sides of the cab
Order: briefs/big-push-29.md 1c ("the door looks attached with legos").
## What it is
- The door is no picture any more: real shapes, built and lit in Blender (lab/storm/cabside: kit.py tools and materials, rigs.py the parts of every rig, side.py shape + light, pack.py files), drawn in rooms/storm.js (SIDEV/SIDEF, glass PANEF, beside(), sided()). Two layers each side (what stands behind, what stands out) with their own picture, so arm rest, crank, lever and frame slide against each other. The head really turns now (headAt(): rot, look, eye 12 cm before the neck), dash and windshield get their distance from deep().
- The evening's light is baked; the sun is laid on live: by both windows, windshield, rear pane (sunIn()), and wanders as the truck turns. Lightning too. The outside mirrors show the land behind.
- Front posts, their rubber foot and the dash's rolled end: CABF.
- Files: rooms/storm-side-<unit7|cricket|anvil|otter>-<l|r>.bin, -base.webp, -parts.webp (about 1.5 MB for Unit 7, 0.6 to 0.9 MB for each other; only the rig that drives is loaded, beside Unit 7).
## HOOK FOR wt/rigs
- H.cab.side(id) in games/storm-hud.js, id as in games/storm-rigs.js (truck/unit7, cricket, anvil, otter; unknown: Unit 7). Call it at the start and whenever the rig changes: H.cab.side(StormRigs.now(KEEP).id). NOT CALLED BY THE GAME YET: storm-rigs.js isn't in this branch, so every rig here is Unit 7 until the join.
- A new rig: a function of its name in rigs.py (body(c, M) = posts, rail, sill, seat; return panes, hole, mirror as unit7 does), its name in SIDED and the dash's color in COATS (rooms/storm.js). Build: `blender -b --factory-startup -P side.py -- <rig> <l|r> <out> 1.25 28 10`, then `python pack.py <out> <rooms> <rig> <l|r> 1.25` (LIGHT=3, cricket 1.7). Unit 7 at 1.5.
- The paint chosen in the garage does NOT reach the doors (green is baked); the dash takes COATS only.
## FOR wt/freeroam, wt/storm
- gx.g.T.head = x holds the head (tests only); turning() is unchanged. The truck's own heading for the sun is st.h.
## Tests (scratch)
look.js (sizes, angles), modes.js (day, storm, lightning, three windows), series.js (30 pictures), rigs.js, ride.js, turn.js (the head by itself), cost2.js new|old, open.js new|old, theme.js.
## Numbers, Intel chip, 1920x1200, only the cab, chip's own clock
before 2.2 to 2.5 ms ahead, 2.6 to 2.9 turned; now 3.6 to 3.7 ahead, 4.0 left, 3.7 right. Theme opens in 16 to 21 s, before 17 s (one run).
## Weak / not tested
- There is no night in the game: "at night" = the darkest storm (dark 1) and lightning.
- Hood, dash shape, wheel, seat of the other rigs are still Unit 7's; only sides, floor and dash color are their own. Cricket keeps the closed cloth roof over the windshield; its black dash end stands bare beside the net.
- The roof changes from cloth (front, drawn) to vinyl (over the doors, baked): soft, but seen when one looks for it.
- The glass cannot be cranked down, the door doesn't open, dents and flown-off doors (storm-hurt.js) are not seen from inside.
- NOT TESTED: RTX, phone, real controller, blind test real or painting.

## Mended after the check (end of the dash, wheel, tin)
- The dash's end is a part of its own ('end' in side.py, dashend() in rigs.py): cheek, chrome strip round the corner, sewn pad; all four rigs. Drawn after the painted dash (this.ending in beside()); its picture shares the file of 'parts'. ENDS in rooms/storm.js: how bright it stands beside the rest, per rig, left and right. A new rig gets it by itself from its mats().
- Wheel: real shape made in code (wheelShape(), helm(), WHEELV/WHEELF): rim, shoes, spokes, hub, column, plate in the dash, two levers. Light is worked out from the windows, so it stays when the wheel turns. The wheel's picture in storm-bits is no longer used.
- The dash's green and the vents' rings are made anew ONCE into the picture (TINF, tinned()); the coat of the other rigs goes over it.
- Slit under the vent window (fill2), glass kept off the rubber, drops not at the foot of the glass, right door with other papers, wear and crank.
- Build: both.sh <rig> 1.25 14 (about 2 minutes a rig).
- Numbers, same evening, cab only, 1920x1200: before this 4.0/4.2/3.8 ms (ahead, left, right), now 4.3/4.4/3.8.
