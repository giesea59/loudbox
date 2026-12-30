# rigs: LOG (branch warlord/rigs from warlord/beta4 fb15fde)
- 29 Dec: BEGUN. The garage as home base for races and storms, rigs, parts.
- THE WARLORD, 29 Dec 16:56: NEW from the owner: FREE ROAM, briefs/big-push-29.md section 0b. Read it. wt/storm builds it; one picks the rig for it in the garage.

## What there is now
One garage, two rooms: Kit's workshop as it was (race cars, money) and, through a gap in its left wall, the storm hall (Unit 7 and the Otter, rescue points). One walks from vehicle to vehicle across both.

New files, all in Music/Player/games:
- storm-rigs.js: what every vehicle and part is, as data, and the book they are kept in. Runs in Node.
- storm-garage.js: the hall (built with race-shop.js's tools), the vehicles in its light, the walk, the pages.
- storm-otter.bin (the Otter), storm-truck-x.bin (what can be bolted on Unit 7), storm-hall.bin (the lamps' light on every corner of both, worked out).
Changed pictures: race-shop-l0, l1, l2, -round.webp (the light of both rooms; 2048 x 1056, -round has 9 layers).

## The join
`node wt/rigs/scratch/join.js <folder with index.html and games/> [check]` puts every hook into storm.js, storm-truck.js, storm-ground.js, race-shop.js, race-garage.js, race.js, index.html, whatever else changed there. It counts every place and writes nothing if one is missing. Then copy the five new files and the four webp.
Watch out: the light depends on the room. Whoever moves something in race-shop.js's model() or in HALL runs scratch/hall: cl.bat once, `node bake.js all 72 7`, `python pack.py <games>`.
Free roam (wt/storm): nothing to do for the vehicle: StormRigs.now(KEEP) gives the one chosen. From the garage: o.go('storm', { chase: 1 }) calls storm's arrive({ chase: 1 }); an arrive({ roam: 1 }) and a second row in StormGarage's page `rig` would be the door to it.
Found on the way: storm-truck.js counted its wheels from 28, the shape file from 27: the spare wheel in the bed was never drawn. W0 is 27 now. And on small chips every chip in the paint was a big blotch (the fine noise was the coarse one again).

## How a vehicle is described (storm-rigs.js, RIGS)
{ name, line, file (shape), more (file with bolted parts, if not in the first), price (points, 0: yours), seats, good [words], bad [words], sign [three lines on the door], plate, paint, eye [ahead, up] of the hood camera, long, tall, deck, dirt { mud, dust }, swims, bridge (true: too heavy for old bridges), road, drive { only what differs from BASE: M mass, PULL, POWER, STOP, LOCK, GRIP_, SOFT_, SIDE, LIFT, HULL, TAKES ... } }
The place in the hall: storm-garage.js PLACES { at, turn, d }; then bake again.
## How a part is described (PARTS)
{ id, name, says, steps [price of each], x (name of the mesh x-..., or how many steps have one), wheel (true: other tires), does { KEY of BASE: [times this per step, plus this] }, less (what it costs besides) }
## Shapes
scratch/rigs: common.py + otter.py / truck_x.py -> .parts -> pack2.js (from mkpack.js) -> .bin. Anything bolted on is a group named x-<part>.
- THE WARLORD, 29 Dec: the garage stands in Vesper under the railway at (330,-605), see lab/vesper-map/MAP.md.
## 29 Dec, 17:50: DONE, waiting for the join
- wt/storm as of b9479ef: join.js run on a copy fits and every file parses; NOT TESTED in a browser there. Its new storm-solid.js gets size() so that the Otter is struck where it is (1.39 x 3.46 m).
- Seen with real clicks, keys, a made-up controller and a made-up finger (Intel chip, scratch/t/*.js): walk both ways, press on a vehicle, open, buy, paint, own plate, mend, race and chase from the garage, back from the chase into the garage. check.js fine, smoke 17/17, two-windows PASS (before the last look changes). Old race book: money and cars unchanged (scratch/book.js).
- Pictures: scratch/shots/f1 to f4 (2560 x 1440; -bare: without the menu), r0 to r5 (round the hall), walk1, walk2 (the walk), s-0, s-1 (the Otter in the land), t-* (phone size).
OPEN: real controller, real phone, RTX and speed; blind test real or painting; water, bridges, people saved are not in the game (data is ready: swims, bridge, EARN); a third vehicle; horn, things on the dash, damage off or looks only; the radio in the hall is silent (no Cora); a double "back plate" of Unit 7 comes through its plate in storm-truck.bin (moved in the garage only); a thrown cow lies by the old truck's shape on the Otter where wt/storm's newer code isn't in yet.
- rigs 2, 29 Dec 17:55: BEGUN again: wt/storm b9479ef joined in (merge + join.js). Next: two more rigs (light quick one, heavy armoured one), sound and drive of their own, a flooded road, suspension/winch/anchors that do something.
- THE WARLORD, 29 Dec 20:33: the connection dropped and the builder before you was cut off. Uncommitted files here are that builder's work, nothing is lost: read git status, git diff and the newest files in scratch, go on from there, don't start over. COMMIT often.
- rigs 3, 29 Dec 20:36: going on from the lost one. Its work is committed as it stood (f5707d8). Now: numbers, pictures of the hall in the new light, joins, faults.
- THE WARLORD, 29 Dec: THE OWNER CHOSE THE NAME of the rescue unit: OUTRIDER (radio: 'Outrider One'). It replaces 'Vesper Storm Rescue' and 'Porchlight' in every text, sign, badge and voice line. The menu button stays 'Storm Rescue'.
- THE WARLORD, 29 Dec 21:20, seen in your pictures (l-cricket-full-front, l-otter-full-side): the Cricket has hardly a shadow under it in the field, it seems to float; the Otter's writing 'STORM RESCUE' becomes OUTRIDER.
## 29 Dec, rigs 3: FOUR RIGS, PARTS THAT DO SOMETHING, ONE FLOODED ROAD
- In it now: Unit 7, the Otter, the Cricket (light, quick), the Anvil (armoured, skirts); nine kinds of parts (springs, tires, engine, brakes, armor, anchors, winch, roof camera, lamps); games/storm-gear.js: water, winch (F, controller LB), anchors and skirts (G, controller left stick pressed); an engine sound of its own for each (StormRigs.MOTORS, storm-sound.js).
- JOIN: `node scratch/join.js <folder>` THEN `node scratch/join2.js <folder>`; copy the new files storm-rigs, storm-gear, storm-garage .js, storm-otter, storm-cricket, storm-anvil, storm-truck-x, storm-hall .bin and race-shop-l0, l1, l2, -round.webp. Tried on copies of wt/storm b9479ef, 16e4d21, their uncommitted files of 20:50, and wt/vesper-road of 20:50: all fit and parse. In a browser only 16e4d21 (merged in here).
- FOR wt/storm: (1) 16e4d21 has a slip in menu(): `mode = why; if (H.songs.open) H.songs.close() === 'pause' ? ...`, so mode is never 'front' and the button does nothing before the storm is there; right in your open files, mended here too. (2) Your cab from the seat is Unit 7's, whichever rig drives: the green dash in the Cricket, too. StormRigs.now(KEEP).id and .coat.rgA say which one and which paint. (3) Songs are on X, so the winch went to LB. (4) The little car in your lamp board is always the truck.
- Tests: scratch/drive2.js (drives, numbers), hold.js (standing in the wind), water.js (through the flood), motors.js (sound measured), book.js; in the player scratch/t: hall4.js, land4.js, water.js, hold2.js, parts.js, cost.js.
- Mended: one walks past the vehicles in the order they stand; shaded sides can be read; bales and junk lie in the water, not on it; the winch never takes a hold in the deep; no "tree" said to a pole.
- OPEN: own cab for each rig; the Otter's grab rope hangs over its lettering; old bridges, people to fetch and points for them are not in the game; damage off or looks only; horn, dash things; blind test real or painting; RTX, real controller, phone, sound by ear NOT TESTED.
- damage (wt/rigs), 29 Dec: BEGUN on DAMAGE AND MENDING (vehicle-damage.md A to C, all rigs). New file games/storm-hurt.js, hooks by scratch/join3.js. Scratch: scratch/hurt.
- THE WARLORD: warlord/storm finished at 3d9525a, take it in when it suits (LOG.md there, end).
- damage (wt/rigs), 29 Dec: ENDED. New file games/storm-hurt.js (copy it), then `node scratch/join.js`, `join2.js`, `join3.js <folder>` in this order (join3 reads scratch/hurt/join-cars.js, join-garage.js). Tried on copies: wt/storm takes all three; wt/freeroam stops in join.js (stop() and the menu's button handler were rewritten there: 2 places by hand) ; wt/vesper-road stops in join3.js (no songs button in its storm.js yet: 1 place). `bash scratch/hurt/again.sh` puts the hooks in anew here.
- damage: works: dents where it was struck, 14 parts that wear with two warnings, flat tire, hanging corner, bent wheel, pull, steam, stall; hood, doors, tailgate, roof lamps fly off (engine under Unit 7's hood); wrecks along the road, cars dropped by the storm; mending by standing still; Damage full / looks only / off in the menu and the garage; Mend / Mend, keep the scars. Otter's sign says OUTRIDER.
- damage: tests in scratch/hurt: sim.js, hold.js (Node); wr.js, own.js, bay.js, ride.js, drop2.js, back.js, hall.js, road.js, cost.js old|new (browser). Pictures scratch/shots (w3-*, o-*, o2-*, b-*, r-*, d2-*, g-*, k-hall, road-*).
- damage: OPEN: people by the wrecks, car alarm, car on top of another, bumpers and glass crumbs that stay, own cabs, old 16 s healing of the DAMAGE bar beside the new wear. NOT TESTED: gas station mending, storm's own drops during a normal chase (only one set off by hand), blind test, RTX, controller, phone, sound by ear.
- THE WARLORD, 29 Dec 22:33: the laptop goes to sleep for a while. COMMIT your state now. If you were cut off: uncommitted files are yours or your predecessor's, go on from there.
- THE WARLORD, 29 Dec 23:10: the internet dropped at 22:42 and cut off the builder of this step. Its work stands in the commits and in the files here: go on from there (git log, git status, newest files in scratch).
- THE WARLORD, 29 Dec: seen in k-hall.png: the open engine bay is plain boxes, the roof grille a dotted pattern, both look fake up close: before the garage is shown.
