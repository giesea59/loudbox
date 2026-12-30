RIGS AND PARTS: built and committed on warlord/rigs (last commit a0830c8), not pushed. Tree: WAR/wt/rigs/Music/Player, log: WAR/wt/rigs/LOG.md. I went on from the cut-off builder's files; its state is commit f5707d8. The helper on port 43998 was running before I came, so I left it running.

## What exists
- **Four rigs**, each with its own shape, driving, engine sound, paint, plate and place in the hall:
  - Unit 7, the old truck: 0 points.
  - The Cricket, a light pipe buggy: 45.
  - The Otter, the eight-wheel swimming carrier: 90.
  - The Anvil, seven tons of plate with skirts: 140.
- **Nine kinds of parts:** springs (stands higher), tires (other wheels), engine (snorkel), brakes, armor, anchors, winch, roof camera (film counts from 190 ft instead of 100), lamps. All but springs and brakes add a visible piece; springs lift the body. Unit 7 and the Otter have a winch already, so 13 steps for them and 14 for the other two. Taking a part off gives every point back.
- **Looks:** 12 paints in two colors, 6 patterns, your own plate, mud and scars kept, washed or mended.
- **One flooded road in every land**, about 700 to 940 m on, 1.78 m deep: signs, barriers, depth posts, a current, splashes and foam. Engines drown, light rigs float, the Otter swims.
- **New keys:** F is the winch (controller: left shoulder), G the anchors (controller: left stick pressed in).

## How they drive (game physics run in Node; stock / all parts)
| | Unit 7 | Cricket | Otter | Anvil |
|---|---|---|---|---|
| Top speed on road, mph | 90 / 104 | 104 / 123 | 80 / 92 | 76 / 88 |
| 0 to 40 mph, s | 4.3 / 3.3 | 3.0 / 2.2 | 7.6 / 5.7 | 7.3 / 5.4 |
| Top speed in mud, mph | 49 / 63 | 75 / 94 | 49 / 62 | 28 / 37 |
| Wind that moves it standing, mph | 134 / 141 | 107 / 121 | 174 / 181 | 188 / 201 |
| The same, held to the ground, mph | – / 248 | – / 181 | – / 302 | 315 / 416 |
| Share of a blow it feels (Unit 7 = 1; stock) | 1 | 1.7 | .34 | .20 |
| Through the flood | drowns; 35 s with the winch | drowns; crosses in 45 s with all parts | swims it in 14 s | drowns; crawls out in 49 s, 31 s with a winch |
| Engine, turns a minute | 700–2390 | 900–6600 | 640–2340 | 480–1800 |

- **No best one:** the Cricket is quickest and lightest on mud but goes first in wind and feels every blow. The Anvil stands but sinks in mud. The Otter swims but turns and stops badly. Unit 7 is in the middle.
- **Unit 7 without parts** drives as before to the last digit.
- **Seen in the game:**
  - The tornado passed right over a stock Anvil holding on (174 mph): it moved 0 m.
  - Not holding on, at the same place, it was carried off.
  - The Cricket was carried off at about 130 mph.

## Mended this round
- Walking follows the order in which the vehicles stand.
- The shaded sides of the vehicles can be read.
- Bales are set down into the water instead of lying on it. The code is in; I did not look at a bale again afterwards.
- The winch no longer hooks on to something standing in deep water.

## Join
1. Run `node WAR/wt/rigs/scratch/join.js <folder>`, then `join2.js <folder>` from the same place. If a needed place is missing, that script writes nothing.
2. Copy from games/:
   - storm-rigs.js, storm-gear.js, storm-garage.js
   - storm-otter.bin, storm-cricket.bin, storm-anvil.bin, storm-truck-x.bin, storm-hall.bin
   - race-shop-l0.webp, -l1, -l2 and -round

Tried on copies of wt/storm (b9479ef, 16e4d21 and its open files) and wt/vesper-road: all fit, and the game files parse. Only 16e4d21 also ran in a browser; it is merged into this branch.

**For wt/storm:**
- 16e4d21 has a slip in menu(): the start button does nothing if pressed before the storm is loaded. It is already right in their open files, and mended here.
- Their new cab view shows Unit 7's green dash in every rig.

## Tested (Intel chip, real clicks and keys, made-up controller)
- **No page errors** in the last runs: all four driving with all parts, all four in the flood, buying, taking off, washing, garage to chase, winch and anchors.
- **Tools:** check.js fine, smoke.js 17/17 (before the one-line menu fix).
- **two-windows.js:** 1 FAIL, twice, in its preparation step ("the helper did not get the last two likes"); every later check is ok. My guess is likes left over from earlier runs in this copy; not proven on a fresh one.
- **Speed:** the flood made no measurable difference to pictures per second.

## NOT TESTED
- The blind test "Real or painting", so there is no SOLID or PHOTO number.
- RTX card, real controller, real phone.
- Sound by ear: only measured.
- A long session.
- Walking between race cars and storm vehicles after I changed the order.

## Open
- An own cab for each rig.
- The Otter's grab rope hangs across its lettering.
- Old bridges, people to fetch and the points for them are not in the game. Points come only from filming and near passes; seats and "too heavy for old bridges" are only words.
- The switch "damage off / looks only", horn and dash things.

## Pictures (WAR/wt/rigs/scratch/shots)
- **Hall, 2560x1440:**
  - All parts, own paint: h4-f-otter-bare.png, h4-f-anvil-bare.png, h4-f-cricket.png.
  - Stock, taken before the light and walking fix: h4-s-truck.png and h4-s-otter-bare.png. The file names of the other two are swapped: h4-s-anvil.png shows the Cricket, h4-s-cricket-bare.png the Anvil.
- **In the land, 2560x1440:** l-truck-full-, l-cricket-full-, l-otter-full- and l-anvil-full-, each with back, front, side and seat (.png).
- **Flood, 1600x900:** w-otter-2.png, w-truck-5.png, w-cricket-2.png, w-anvil-1.png.
- **Engine sounds:** motor-truck.wav, motor-otter.wav, motor-cricket.wav, motor-anvil.wav.