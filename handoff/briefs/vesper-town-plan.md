# Vesper: the painted town in 3D (plan, 30 Dec 2026)
The owner: "My vision for vesper is to take the town map we have, and make it 3d, alive, and very polished. There should be places for artists, albums, themes, games, the whole 9 yards." The owner has not yet said yes to this layout. Pictures of it come out of the same files as the map in the game.

**One list for everybody: `town/vesper-plan.js`** (metres, the coordinates of the streets that stand). `town/vesper-paint.js` draws it; `town/roam/feet.json` are the houses that stand (`PLAN=1 node --max-old-space-size=5000 share/roam/city/feet.js`). All 94 places of `town/land.js` are in it, in the same twelve lands; whoever moves one moves it there.

- **Nothing that stands moves.** Lantern Lane, Old Crown Street, the tunnel, the arch to the farmland, the station, the tower, the train bridge's arrival, the missions. House fronts in the tram's streets step back when a street is widened (18 m from kerb to kerb, 27 m from house to house).
- **Why it fits**: the painted town looks north over the harbor. The tower, Crown Street, the railway, the river in the east and the chapel in the west already lie the same way in the streets that stand. New ground is added round them: the quay south of the railway, the coast west, sports, woods and dry country east of the river, the mountain north.
- **The river** is only a backdrop north of y = 430 today; it has to be dug through to the mountain.

## Trams
Line 9 goes round the whole town, 5.7 km, 15 stops, about 14 minutes (reckoned: 9 m/s and 15 s a stop). Line 4 does downtown, 2.7 km. The tour bus takes Mill, Foundry and Garden Street, where no tram goes.

## Plots kept free (first night out)
| | walls outside | door (middle, looks south to the quay) | opening | second way |
|---|---|---|---|---|
| The bar | x 102 to 124, y -84.5 to -70.5, two floors | 113, -84.5 | 1.8 wide, 2.25 high, step .15 | in the west wall at y -77.5, 1.2 x 2.1, to the axe shed (x 90 to 102) and the pool hall (x 64 to 90) |
| The police | x 246 to 270, y -84.5 to -68.5, two floors | 254, -84.5 | 1.8 wide, 2.25 high, step .15 | yard gate at 265, -84.5, 3.4 x 3.0 |

The ring is over the bakery at x 184 to 201. Pavement 4.5 m to the kerb at y -89, cars stand at y about -90.2, the middle of Quay Street is y -98. From the police to the arch (349, -53) it is 100 m.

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
