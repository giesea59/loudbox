# Street race, part D: the first real car and the wheels (newest on top)
Brief: briefs/race26.md part D. Own files: games/race-cars.js, car files (games/race-*.bin, race-under.webp), lab/games3d/race_*.py.
## 26 Dec, start
- Read brief, rules, bar, race-cars.js, race_shape/build/cars/coupe/forms.py. Next: point 1 (wheels), a commit of its own.
- Point 1 stands in the copy (not committed yet): lab/games3d/race_wells.js (node, the last step after Blender) lines the arches, gives every car round tires for near/middle/far, splits the wheel's metal into round and face and writes the smeared picture of the face; race-cars.js turns the wheels the right way (-steer), keeps the body off the tires (settle), draws fast wheels as a smear, shades rubber; race.js: smoke born behind the tire's foot (stir), wheelAt uses the car's own axles.
- SHARED LINE for whoever joins: race.js setup(): W.post con 1.03 -> 1 and lift [.004,.005,.013] -> [.0006,.0007,.0014]. con 1.03 took .015 off every dark tone (in light, before the curve to the screen): everything darker than about 33 of 255 was pure black: tires, arches, shadows.
- Tests: scratch/stand.js (stills from any side), scratch/film.js (a slide stepped picture by picture, from several sides, any level).
- Point 2 begun: the Shrike (race-shrike). New way of making bodies: lab/games3d/race_tense.py (folds are known, the net runs along them), race_shrike_form.py (the shape), race_shrike.py (cuts, lamps, glass, wing ...), race_soft.js (pictures without the graphics card: node race_soft.js <mesh> <out> q,qr,s [zebra|wire]). First full pictures: scratch/s1/e-*.png.
- COMMITTED point 1: 6099343. Checked by eye at full lock both ways: all six cars (scratch/w3, w4), a slide from three sides in the top-but-one world (scratch/f2) and in the simple one (scratch/f0).
- Point 2: near and far parts are built (scratch/s1/shrike.pkl by race_shrike.py parts), Blender bakes them (race_out.py). Next: race_wells.js for 'fine' meshes and three wheel sets, then race-cars.js: kind shrike, kit, new kinds 26 mesh and 27 core, own reader for fine meshes.

**From the Warlord, 16:10: THE LAPTOP IS SHUT AT ABOUT 16:25. Commit what runs NOW (small commits, files by name), write your next step into this log, start nothing that takes longer than a few minutes, no render or long test after 16:20. Whoever goes on afterwards reads this log first.**
