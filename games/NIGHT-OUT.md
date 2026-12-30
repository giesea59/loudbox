# A night out in Vesper

First person, on foot. Games, "A night out". It begins on Railway Street before The Last Round; nobody has planned what happens then.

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
Not built yet: the ride to the station and the way out (an arrest ends the evening for now), the car outside.

## Keeping it out of the public build
One line in index.html, right after the list of games (`const TRYOUT = true, UNRIPE = ['nightout']`). TRYOUT false takes the evening out of every list and every search; its files may then stay away as well.

## Faces, bodies, shadows
`town/roam/bar-faces.bin` (made by share/roam/people/bar_faces.py from the avatars' own face shapes): pain, anger, joy and fright for everybody in the bar, as offsets per corner. town/night-folk.js mixes them (`face`), lets a blow run down the spine, moves the feet (`step_`) and tells those standing by what to do (`near_`). The shadows people throw on floor, stools and counter are reckoned in town/roam-draw.js (`bodies`): capsules against the lamps that matter there; 8 people on a strong chip, 4 on a weak one.

## Arrested
games/night-station.js is what follows: the ride in the back of the town's own saloon (`drive`, `rideView`, `cabin` in night-out.js), a cell, and the ways out: pay, talk, one phone call (whoever likes you comes in person and pays), sleep until morning, the keys on their hook while nobody looks, a power cut. It is an evening of its own on top of the one that goes on at the bar (`N = X.N`, `home` is the bar's).
The room is town/roam/station*, made by share/roam/station.py with the bar's tools (`ROOM=station python bar_bake.py ...`, then bar_export.py). It stands at `StationSpots.at` (town/station-spots.js) on Crown Street. To move it to another street change that and the lane in `way_`; it needs a front of 12.5 m (x -5.5 to 7) and 11 m behind it.
Tested by share/roam/bench/night.js with bots only: 64 arrests, about 800 simulated ones. NOT TESTED: a real browser, a real graphics chip, sound, the storm game after getting into the car.

## Open
- Never run yet in a real browser or on a real graphics chip: speed with the people's shadows, the mouse, all sound, the station's loading during the ride.
- The storm game after getting into the car: the call goes out (`o.go('storm', { chase: 1 })`), the game behind it was not opened in the tests.
- The saloon is coarse inside: its driver looks blocky when one turns the head to the left.
- Rosa's shirt is black under her hair (painted so in her picture), which shows when she leans forward.
- The town's plan has the bar and the police on Quay Street. Here they are on Railway Street and Crown Street; see "Arrested" for moving the station, `DOOR` in night-out.js for the bar.
- Joining with claude/loudbox-vesper-traffic: bar-people.bin has lighter copies there, so share/roam/people/less.py runs on it last.
- No film of it yet.
