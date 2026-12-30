# Own cabs for the garage's vehicles, and the river in free roam

Branch `claude/loudbox-rig-cabs`, from `warlord/handoff` (14638bc).

## What is there
- **Cricket, Otter, Anvil** each have their own front before the driver: `rooms/storm-fronts.js` draws it, `rooms/storm-front-<rig>-base.webp`, `-parts.webp` and `.bin` hold it. Unit 7 keeps its painted cab, unchanged. Without the files a rig falls back to the painted cab.
- Dials, lamps, pedals, gear, brake, wheel, compass, barometer, air dials and what hangs there move with the drive (`cab.own.tells` in `games/storm-hud.js`).
- To touch: whistle (Cricket), bell (Otter, rings by itself in hard corners), tags, fan and skirts' handle (Anvil), the levers.
- **River in free roam**: what has propellers swims (`games/storm-gear.js`, `river`, `world.swims`, `T.line` = how high the water stands at the vehicle). The far edge of the land pushes back with a word. All others stand in it with wet wheels and are told it is too deep. The winch doesn't hold on to the river's bed.
- `games/storm-truck.js`: nothing of the vehicle is drawn under `pose.line`, with a wet edge above it. `rooms/storm-fields.js`: whether banks are drawn is told by the big picture, not by a mirror.

## Making a front again
In `lab/storm/cabside`: `LIGHT=<l> FONTS=<fonts> python3 front.py -- <rig> <out> 1 28 <threads>`, then `python3 packfront.py <out> ../../../rooms <rig>`. LIGHT: Cricket 1.6, Otter 2.7, Anvil 4.0. A piece only: `CROP=u0,u1,v0,v1 ONLY=base NOSHAPE=1`, then `splice.py`. Shape only (after a change to the shape or to J): scale 1, samples 0. Needs Blender's `bpy`.

## Tested (in the cloud, WebGL2 on a processor, no browser)
All three seats at 1600x900 and 1920x1080, head turned both ways; Cricket also 720x1280 and 1024x768, Otter also 720x1280; leaning over the atlas; a click on each thing; Otter in, across, along and out of the river and against the far bank; truck and Cricket stuck in it and out again; winch and anchors on land and in water; the flooded road against the old build; Unit 7 against the old build.

## NOT TESTED
A real graphics card and its speed, a browser, a controller, touch, the sounds (made and measured, not heard), a person driving, Vesper's streets from the new seats, broken glass in the new fronts.

## Open
- Anchors and armor still cover the Cricket's lettering. Crumpled bumpers still fold in zigzags.
- The Otter's pump switch and the Cricket's battery switch are painted on, they don't turn.
- Outside the glass the trees' leaves are what gives a picture away first.
