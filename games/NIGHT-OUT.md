# A night out in Vesper

First person, on foot, in the town one drives through in Storm Chasers' free roam (see "One world"). It begins on Railway Street before The Last Round; nobody has planned what happens then.

| file | what it is |
|---|---|
| `games/night-rules.js` | what a night is made of: people with a nature, a mood, wants, a memory and something between them; who saw what; weather, power, police. No pictures, runs alone in node |
| `games/night-bar.js`, `night-words.js` | who comes to the bar, what they can think of doing there, what they say |
| `games/night-brawl.js` | the bar fight: the boxing game's rules without its ring; chairs, bottles and cues with weight |
| `games/night-pool.js`, `night-darts.js` | the bar's own table and board, with the physics and rules of `pool.js` and `darts.js`; guests play each other and the player |
| `games/night-sound.js` | every sound, made when it is needed, placed in the room |
| `games/night-out.js` | puts it together: menu, keys, what one looks at, screens |
| `town/roam-bar.js`, `night-folk.js`, `foot.js`, `bar-spots.js` | the house, its people, walking and ways round things, where one can sit and stand |
| `share/roam/bar*.py`, `people/bar_people.py` | the house and its light (Cycles, five maps: base, police and sky, jukebox and neon), its people |

The bar is a piece of its own: `RoamBar(G, W, base, { at, turn, z })` sets it down behind any door on any street.

Build it again: `bar_bake.py lay | light 24 1 | where | states 20 | probes 256 | round 40`, `bar_clean.py 0 1 2 3 4`, `bar_export.py geo light round probes pics`, then `lines.js`, `less.js`, `squeeze.js` on `bar.bin` (about 50 minutes on four cores).
Play it without a browser: `share/roam/bench/night.js out script.js` (jsdom and Mesa; the script gets the game, keys, a look, time and a camera).

Two limits that hold: the bar's main program uses all 16 samplers a browser is sure to have, so nothing may be added to it; `gl3d.js` was not touched.

Tested in the cloud: 3,000 evenings on the rules alone (2,986 different courses); half an hour of a player who presses everything, leaves games in the middle and starts new evenings; pool, darts and fights played through; pictures at full size.
The old street (Lantern Lane) draws the same pictures as before the bar was added.
NOT TESTED: a real browser and a real graphics chip: speed, the mouse being held by the window, sound, the jukebox with real music.

## One world
There is no entry "A night out" any more. The Last Round stands in Railway Street, and one gets there in Storm Chasers' free roam: through the arch, along the streets, stop before it, E. games/storm-bar.js does that.
- **Coming near** (170 m): the bar is fetched and stands there lit, with its people in it, drawn by the street itself (town/roam.js: `road.guest`). NightOut is created with `host`: no picture, no town and no start page of its own, one graphics context for everything. Beyond 290 m it is freed; the evening (`N`: moods, quarrels, your money, the hour) is kept and goes on when one comes back.
- **On foot** (`town.foot` in games/storm-town.js): the street draws straight to its own canvas, the land's picture rests (nobody could see it). The land's time, the song and the storm go on; the truck stands where it was left and is solid. Its weather is the bar's weather (`N.sky`): when the tornado comes near Vesper, the radio warns, rain falls and the lights may go.
- **Back in**: E at the truck, from the bar as from the station. Esc on foot opens the game's own pause page.
- What stood in that house front before is cut out by the street's shader (`hole`, only with the switch on).
Tests without a browser: `share/roam/bench/world.js` (the real street, the bar as its guest) and `share/roam/bench/storm.js` (the whole of Storm Chasers, from the menu through the arch to the counter and back).

Still to do for one world: the parked truck stands almost black in Railway Street when one is on foot (town/roam-truck.js: the lamps of the city hardly reach its dark paint; a little light of its own, `thing`, didn't help enough); a controller does nothing on foot; the parked truck is always the green one, whichever vehicle was chosen in the garage; the bar could move to the harbor (Quay Street, door 113, -84.5) once a truck can drive there, and the stand-in front there would have to go; the bar's door, seen while driving by, doesn't open for guests who leave.

### Next: what else comes up by itself
- **The chase**: free roam's storm already wanders. When it is near, its passes count as in a chase, on this song (`dives` in games/storm.js), with no other mode and no list.
- **A rescue call** (not built): once in a while, when the storm heads for one of the seven towns, the radio says so with a place and how long. Whoever drives there within that time gets the rescue there (games/storm-rescue-play.js, begun from where the truck is, with one town only instead of the whole evening), whoever doesn't hears later how it went. What stands in the way: StormRescuePlay begins with a new land and a black picture; it needs a way in that keeps the land, the truck and the storm (`Q.join(town)`), and a way out that gives them back.

## Keeping it out of the public build
One line in index.html, above the list of games: `const LAST_ROUND = false`. False: the town is as it was, nothing of the bar is fetched, and share/make-zip.ps1 leaves its files out.

## Faces, bodies, shadows
`town/roam/bar-faces.bin` (made by share/roam/people/bar_faces.py from the avatars' own face shapes): pain, anger, joy and fright for everybody in the bar, as offsets per corner. town/night-folk.js mixes them (`face`), lets a blow run down the spine, moves the feet (`step_`) and tells those standing by what to do (`near_`). The shadows people throw on floor, stools and counter are reckoned in town/roam-draw.js (`bodies`): capsules against the lamps that matter there; 8 people on a strong chip, 4 on a weak one.

## Arrested
games/night-station.js is what follows: the ride in the back of the town's own saloon (`drive`, `rideView`, `cabin` in night-out.js), a cell, and the ways out: pay, talk, one phone call (whoever likes you comes in person and pays), sleep until morning, the keys on their hook while nobody looks, a power cut. It is an evening of its own on top of the one that goes on at the bar (`N = X.N`, `home` is the bar's).
The room is town/roam/station*, made by share/roam/station.py with the bar's tools (`ROOM=station python bar_bake.py ...`, then bar_export.py). It stands at `StationSpots.at` (town/station-spots.js) on Crown Street. To move it to another street change that and the lane in `way_`; it needs a front of 12.5 m (x -5.5 to 7) and 11 m behind it.
Tested by share/roam/bench/night.js with bots only: 64 arrests, about 800 simulated ones. NOT TESTED: a real browser, a real graphics chip, sound, the storm game after getting into the car.

## Open
- Never run yet in a real browser or on a real graphics chip: speed with the people's shadows, the mouse, all sound, the station's loading during the ride.
- The saloon is coarse inside: its driver looks blocky when one turns the head to the left.
- Rosa's shirt is black under her hair (painted so in her picture), which shows when she leans forward.
- The town's plan has the bar and the police on Quay Street. Here they are on Railway Street and Crown Street; see "Arrested" for moving the station, `DOOR` in night-out.js for the bar.
- Joining with claude/loudbox-vesper-traffic: bar-people.bin has lighter copies there, so share/roam/people/less.py runs on it last.
- No film of it yet.
