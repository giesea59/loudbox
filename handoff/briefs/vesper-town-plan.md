# Vesper: the painted town in 3D (plan, 30 Dec 2026)
The owner: "My vision for vesper is to take the town map we have, and make it 3d, alive, and very polished. There should be places for artists, albums, themes, games, the whole 9 yards." The first layout (30 Dec, 13:30) got "This map is kinda ass", both the look and the layout. This is the second: a city that joins up. The owner saw this one on 30 December and said: "Alright keep going". So the harbor is being built. The map in the game is made by the session on the owner's PC (games/storm-map.js), not here.

**One list for everybody**: `town/vesper-plan.js` (streets, trams, places, plots, hours; metres, the coordinates of the streets that stand) and `town/vesper-places.json`, the places as plain data for any map: name, kind, spot, door, street, district, tram stop, hours (`node share/roam/model/places.js` writes it). `town/roam/feet.json` are the houses that stand. All 94 places of `town/land.js` are in it, in the same twelve lands. `share/roam/model/` is the whole city in Blender, out of the real houses, to look at a layout before it is built.

What changed against the first one, and why:
- Streets and blocks run through everything: 57 new streets, about 1,900 houses between them (164 of today's houses serve as patterns, so far the copies repeat). Before, the districts were spots on empty land.
- The sports park lies in the middle of blocks on the east bank, the western street hangs on the city's edge, the mountain and the woods begin where the last houses end. Empty is only what one wants to cross: coast, woods, mountain, storm country.
- Line 9 is shorter (5.1 km, 14 stops, about 13 minutes reckoned) and climbs the hill in the east, from where one sees the whole city; a lift goes from the Lantern Bridge over the hill to the snow.
- Today's streets keep their place. A few new lanes need a gap where a house stands today.

- **Nothing that stands moves.** Lantern Lane, Old Crown Street, the tunnel, the arch to the farmland, the station, the tower, the train bridge's arrival, the missions. House fronts in the tram's streets step back when a street is widened (18 m from kerb to kerb, 27 m from house to house).
- **Why it fits**: the painted town looks north over the harbor. The tower, Crown Street, the railway, the river in the east and the chapel in the west already lie the same way in the streets that stand. New ground is added round them: the quay south of the railway, the coast west, sports, woods and dry country east of the river, the mountain north.
- **The river** is only a backdrop north of y = 430 today; it has to be dug through to the mountain.

## Trams
Line 9: harbor, pier, over the river, stadium, ballpark, Red Rock, up the hill, over the Lantern Bridge, theatre, tower, north side, drive-in, motel, old town's shore, harbor. Line 4 does downtown. The tour bus takes Mill, Foundry and Garden Street.

## Plots kept free (first night out)
| | walls outside | door (middle, looks south to the quay) | opening | second way |
|---|---|---|---|---|
| The bar | x 102 to 124, y -84.5 to -70.5, two floors | 113, -84.5 | 1.8 wide, 2.25 high, step .15 | in the west wall at y -77.5, 1.2 x 2.1, to the axe shed (x 90 to 102) and the pool hall (x 64 to 90) |
| The police | x 246 to 270, y -84.5 to -68.5, two floors | 254, -84.5 | 1.8 wide, 2.25 high, step .15 | yard gate at 265, -84.5, 3.4 x 3.0 |

The ring is over the bakery at x 184 to 202. The pool hall x 64 to 90, axes 90 to 102, bank 124 to 147, potter 147 to 159, lamps 159 to 170, garage 170 to 184. Pavement 4.5 m to the kerb at y -89, cars stand at y about -90.2, the middle of Quay Street is y -98. From the police to the arch (349, -53) it is 100 m.

## Artists, albums, themes, games
- **Artists**: `town/music.js` already gives every artist of the library a land and a rank there. Rank 0 to 11 of a land: a house or a big sign of their own (115 hand-picked surfaces in signs.json, and the 507 lit shop boards that stand in the streets today). Everybody else has a name plate at a door and a drawer in the land's record shop. Say a name and the map shows the door, the tram rides there. Only what is near is loaded, so 20,000 songs cost no more than 200.
- **Albums**: sleeves in the window and on the walls of the artist's room. Take one from the rack, put it on, it plays; the song you hear lies on the turntable.
- **Themes**: the place is the theme. Going in turns the window into it, without a menu.
- **Games**: played where they stand, from standing before them to the first move without a cut. Others play there too.
- From every place one sees and hears its neighbors.

## Order
1 harbor, 2 downtown, 3 fair, 4 sports park, 5 river, 6 old town, 7 coast, 8 woods, 9 dry country, 10 mountain, 11 sea, 12 sky. The harbor first: it holds the bar, pool, darts, boxing, axes and casino, is 60 m from Old Crown Street and leads to the arch. Line 9 grows by a piece with every land; until it is round it turns at its end.

## Days and nights
`VESPER.clock` says for every land who is out at which hour, day and night, and when it opens. The engine of the days (people, moods, events) reads it there; events travel along `streets` and `trams`.

## The harbor as it stands (30 December, evening)
Laid out by `share/roam/city/d8.js` with the parts in `parts8.js`, pieces 3 (the street west of Rope Street), 4 (the quay and the water) and 5 (east of it). It joins the city through Rope Street, which was cut through the south side of Railway Street (d1.js, ROPE). `town/roam-quay.js` moves what lives there: two trams of Line 9, whoever stands and sells, the gulls. On foot: `town/roam-street.js` (walk), and one gets there by sitting in the tram of the old street until it leaves, by walking through the carriage arch, or by a click.
- **The Last Round has its plot at x 102 to 124, front on y -84.5, door middle (113, -84.5).** A stand-in house is there (zone `3.bar`); whoever sets the real one down leaves that zone out.
- The harbor alone, quickly: `ONLY=345 LOOK='[["name",[x,y,z],yaw,pitch,fov]]' node build.js h8`, then `node light.js`. For real: `ONLY=345b node build.js d1`, `node light.js`, and `PLAN=1 node build.js d1` for city.json.
- As the game draws it: `node share/roam/bench/city.js 'name:x,y,z:x,y,z:fov'`.
