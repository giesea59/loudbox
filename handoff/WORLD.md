# One world: Vesper

(24 December: the owner named the town Vesper. It was called Loudwater before; where a page or a sign still says so, Vesper counts.)

The owner, 22 December, with a photoreal night skyline (`next/BAR-photo.jpg`):
"That's what I want games to look like, having people question whether or not they're real pictures."
And minutes later: "I don't want scenes to feel still because of them being photos, I want it to feel like a real world, like you could go from street racing to minigolf in the same world."

So: every game is a place in one town. It looks like a photo until it moves, and everything in it moves. This page is the town; BAR.md is how good it has to be. Where another page says something else, this one counts.

## What that means for building
1. **No flat picture as scenery.** Every place is real 3D on `gl3d.js` that the camera can move through: the way in, the big moment, the replay. Pictures are only surfaces on real shapes, cut-out people and leaves, and what is more than 300 m away.
2. **A still passes as a photo.** Photographic surfaces with wear, light that falls off into real darkness, whites that burn out softly, blacks with a little detail left, haze with distance, a real lens (focus, a little grain, no filter look). Nothing clean, straight, even or repeated. Thin things everywhere: wires, railings, weeds, litter, gutters, screws.
3. **Nothing is still.** Whatever would move in reality moves, each at its own speed: people, leaves, flags, cloth, steam, water, insects, birds, clouds, far cars, the train, lights going on and off in windows.
4. **It goes on beyond the edge.** From every place you see and hear the others where they really are: the Crown, the wheel, the pier, the mountain. A corner that ends in nothing is a mistake.
5. **Cause and effect.** It rained until half past nine, so later it's wet: puddles, drops on glass, mud at the fair. Lamps light what is near them. What gets knocked over stays there.

## The town
A harbor town of 300,000 at the mouth of a river. Bay to the south, hills to the north, the mountain behind them. x east, y north, in meters; (0, 0) is the foot of the Crown. The street race's own coordinates are moved and turned into this frame by one line in `town.js`.

| Landmark | Where | What you see from far away |
|---|---|---|
| **The Crown** | (0, 0), 240 m high | tower of the 1930s, brick, lit golden pyramid on top, red lamp |
| Downtown | 900 m around it | towers with haze between them, cranes, water tanks on the roofs |
| **The wheel** | (1500, -900), 60 m high | white Ferris wheel at the fair, colored cabins, slow, bulbs chase on the beat |
| **The pier** | from (300, -1250) out to (300, -1650) | arcade lights over black water, long reflections |
| The river | from the hills through (1100, 600) to the bay at (1000, -1300) | four bridges, the railway bridge is a steel arch |
| Old town | (-700, -500) | crooked roofs, chimneys, the long roof and tall window of the old guild hall |
| Sports park | (2200, 400) | four floodlight masts, the ballpark's and the stadium's bowl of light |
| **The lighthouse** | (-3800, -2600) | on the headland, one turn in 8 s |
| Coast road | from (-900, -900) west to the lighthouse | lamps along the cliff, a viaduct |
| The pass | from (0, 5000) up to (900, 9500) | headlights climbing |
| **The mountain** | (1200, 14000), 2,300 m | two peaks, the right one broken off like a tooth; lit piste at night |
| The train | ring line on steel stilts: downtown, old town, harbor, fair, river | six silver cars with warm windows, every four minutes |

## One night
The town has one clock. Every place has its hour, and going from place to place takes time: the sky moves on while you travel. "Game night" is this night from the last sun to the next one.

| Hour | Light and weather | Places |
|---|---|---|
| 18:30 | last warm sun, long shadows, haze | the old hall (Brick breaker), the coast road (race), the fair (Tug of war), disc golf in the river wood |
| 19:30 | sun gone, orange rim, first lamps, first drops | archery, cornhole in a yard on the slope, the toy maker's workshop (Fastest finger, last light and a lamp) |
| 20:30 to 21:30 | dark, the rain comes down | the Mercury Theater (Name that song, Peg Drop), the study with the fire (Chess, Checkers), pub, pool hall, gym, axe hall, bowling, table tennis cellar |
| 22:30 | rain over, everything wet and shining, steam from the grates | downtown (Street race), **minigolf by the pier**, the boardwalk arcade, the night fair booths, stadium, ballpark, arena, tennis, driving range |
| 02:00 | the towers are dark but for a few windows | the loft high above it all (Chess, Checkers) |
| 06:40 | first light behind the mountain, fog in the valley | the pass (race) |
| 08:30 | clear, cold, low sun | the mountain (Downhill), the garden on the coast road (Chess, Checkers) |

A game may offer other hours too. Then the light, the people and the wetness follow this table's logic.

## The places of the eight new games
- **Street race**: Crown Street and the blocks round it. The marquee of the Mercury Theater hangs over it, the train crosses it, the steep end of Harbor Street shows the pier's lights and the bay.
- **Name that song**: inside the Mercury Theater, a television theater of 1928 on Crown Street. Outside the marquee carries tonight's show.
- **Fastest finger**: the toy maker's workshop in Turner's Row, old town. His window can be seen from the lane; the train rattles the shelves.
- **Chess, Checkers**: the study in the house above the shop (fire, rain on the window), the loft on the 41st floor with the Crown right in front, the garden of the villa on the coast road.
- **Brick breaker**: the old guild hall by the river, in the last sun. Its big window looks onto the park, the wheel turns far behind the trees.
- **Tug of war**: the meadow of the fair, under the wheel, the river behind, downtown in the haze.
- **Downhill**: the mountain. From the top you see the whole town, the bay and the sea.
- **Minigolf** (the first of the older games to move in): Lantern Links, nine holes on terraces between the end of Harbor Street and the pier. From every hole you see the pier, the wheel or the Crown, and the train goes by.

The other 33 follow one after the other into the places in the table.

## The people of the town
The same people turn up again. Whoever films the race at 22:30 sat in the theater at 21:00 or stands in line at the arcade. `art/folk/` has them; a name belongs to a face for good. Keep the list in `art/folk/CAST.md`: name, sheet and column, home place, habit.
- The six racers (Mara, Teo, Ines, Kit, Oskar, June) are townspeople: Oskar sits in row two at the Mercury, June is on the arcade's score lists, Mara plays chess in the loft at two in the morning.
- The host of the Mercury is on bills all over town. The toy maker supplies the prizes at the fair. The caller of the tug of war also runs the high striker.

## Names on signs
All made up, the same everywhere, in `parts8/town/SIGNS.md` (the race's signs are the start). The places advertise each other: a bill for tonight's show at the bus stop, a banner for the fair over the bridge, the ski lift's lamp ad on the train.

## How the town gets into a game (`games/town.js`, one owner: the town's builder)
- `Town.at('pier')`: hour, sun and moon, wetness, rain, wind, lamps on or off. Every game asks it instead of making its own weather.
- `Town.far(W, 'pier')`: puts sky, skyline, wheel, mountain, bay, train and far lamps where they belong as seen from there, moving, in all levels of detail.
- `Town.go(from, to)`: the trip. A real camera ride through the town, 3 to 6 seconds, any key skips it; the next game loads meanwhile, and its way in begins where the ride ends. From a race you roll on in your own car and park it by the gate; it still stands there when you've finished.
- `Town.ear('pier')`: the town's sound from there: train, harbor horn, the fair's organ, crowd, wind, each from its direction.
- Until `town.js` is there: build your place with this page's directions and distances and keep sky, far world and weather in one spot of your code, so that swapping them takes an hour, not a day.
