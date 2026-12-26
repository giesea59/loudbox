# racedrive: log (newest on top). Brief: briefs/race26.md, part B
## start
- Read brief, bar, race-drive.js, race.js. Base 6c00e23. Next: scratch/drive.js (measuring script, before numbers), then the new driving in race-drive.js.
## step 1 (first new driving stands, not yet tuned)
- scratch/numbers.js (all in numbers, all cars), scratch/person.js (finger model, whole races), events.js / trace.js / aitrace.js (why). Before-numbers: scratch/before-numbers.txt, before-person.txt; old files in scratch/old/games.
- New race-drive.js is put together by scratch/build1.js from new-top.txt, new-wall.txt, line2.txt, hand2.txt (edit those, run build1.js) until the first commit; after that edit race-drive.js itself.
- Old driving, model person: 13 to 23 walls a race, 15 to 23 slides nobody asked for. New: 0 to 2 walls, 0 to 1 slides (Pro 4 to 6).
## step 2
- Steering is now "how hard to go round" (even, straight answer), a slide with the key held goes round the bend with the street, steering against it is harmless, the drivers follow a real racing line without touching a wall at full pace.
- Next: levels of the computer drivers (race.js LEVEL), six cars side by side, thumbs, upgrades, then race.js (read() -> D.fingers, camera, CHL.wall, texts), then the browser.
## step 3
- race.js joined: read() -> D.fingers (keys), CHL.wall now really counts (it was never used), LEVEL .80/.87/.95, tips. thumb() rewritten. Parts: D.tune(kind, up, set). scratch/ups.js: what each part is worth.
- Shared lines I touched in race.js: CHL comment, LEVEL, HOW.keys Space, HOW.tips, onChallenge, reset (wall:), good() 22 instead of 19, read(). NOT touched: slower()/level, weather.
- For the look: c.wet (1 dry, .93, .84) is read by race-drive.js; set it on every car in reset(). For the sound: c.edge 0..1 = front tires near the end of their grip (tire noise before it runs wide), c.sl = slide, c.spool = turbo, c.shifted.
- Next: browser: camera, brake marks, film of a braking, a bend, a slide.
## step 4
- Browser with real keys (scratch/ride.js <out> <who> cpu <secs>, CLICK=Play): 70 s race, 0 walls, place 3; sliding round every bend works (r2-slide.jpg). Camera looks into the bend and shows more of the side in a slide. Slides cost about nothing over a race now, thumbs hold a slide as long as Drift is held and the street bends.
- Tables: scratch/after-numbers.txt, after-person.txt, after-cars.txt, feel.js, ups.js, slow.js, show.js, aiwall.js.
- Next: final pictures on the top level, both-players test, check/smoke/two-windows, last numbers.
## step 5
- Easy brakes along with you; on Normal the same only while a slide goes wrong (help > .7). Pro bites: hard brake with the wheel turned throws the back out to 22 degrees. LEVEL now .79/.855/.94. Two players (keys) and glass (touch) tried in the real page: both cars obey, a slide with Drift held 24 degrees, no walls.
- Pictures of the top level: scratch/show/p-*.png (2560x1440), films scratch/top-brake.jpg, top-slide.jpg, r1-bend.jpg, r2-slide.jpg.
- Next: check.js, smoke.js, two-windows.js, report.
## step 6
- Lifting off slows a little and tucks the nose in (radius 88 m -> 71 m within .9 s at 78 mph). Drivers mind the wall: .2 to .6 knocks a race for all five together, before 5 to 17. race.js is CRLF again.
## done (commit 70c50fb)
- check.js fine, smoke.js PASS 17 checks, two-windows.js all ok. A whole race with real keys in the browser: 1:53.05, place 2, no wall, no error (scratch/full.txt).
- For whoever joins: (1) race.js lines touched: CHL comment, LEVEL, HOW.keys Space, HOW.tips, challenge text, onChallenge, reset (wall:), good() 22, camera (go/peek), skids() front part, read(). (2) the look sets c.wet on every car (1, .93, .84), race-drive.js does the rest. (3) the sound: front slip never passes about .13 now, so the old tire noise (starts at .16) is silent at the limit: use c.edge 0..1 for "it's about to run wide", c.sl for a slide, c.spool for the turbo, c.shifted. (4) c.steer is positive to the right; the wheel picture still turns the wrong way until the car builder's fix is in. (5) a new car needs a line in SPEC (all numbers explained above it).
- For the garage: RaceDrive.car(kind, { up: { power, turbo, tires, brakes, ride, weight: 0..5 }, set: 0..1 }), PARTS has the words, scratch/ups.js what each step is worth.
- NOT TESTED: a real person, a real controller, a real phone.
