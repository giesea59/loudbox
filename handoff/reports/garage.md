THE GARAGE is built as the shared home base for race and storm. It is committed on warlord/rigs (b5b3b74, cb72f2d) in WAR/wt/rigs/Music/Player. Not pushed, my helper is stopped. The LOG is WAR/wt/rigs/LOG.md.

## What it is
- Kit's workshop is unchanged except for a gap in its left wall. Behind the gap is a new storm hall where two vehicles stand, lit by baked light:
  - Unit 7, the old truck.
  - The Otter, a new eight-wheel rescue carrier.
- The hall also has roller doors, a radio desk, lockers, ropes and a neon tornado. One chalk board shows today's storm, one tonight's race.
- One walks from vehicle to vehicle across both rooms: arrows on the screen, Q/E, the controller's shoulder buttons, or a press on a vehicle you can see. Dragging turns the view.
- Each storm vehicle has 7 kinds of parts (12 steps), 12 paints in two colors and 6 patterns, and a plate with your own text. You can mend or keep scars and mud.
- "Chase a storm" goes straight into the storm. The storm's menu has a "Garage" button that comes back. Races start from the garage as before.
- There are two purses. Race money is untouched, and rescue points pay for storm vehicles and parts. Both are saved in the race garage's own book. Old race books keep their money and cars (Node test).
- The Otter costs 90 points and drives differently:
  - Slower: 80 mph against 90 for Unit 7.
  - Wide in bends, good in mud.
  - Side wind takes it only at about 300 mph, against 197 for Unit 7.

## Files (all in Music/Player/games)
- **New:** storm-rigs.js (data and book), storm-garage.js (hall, drawing, walk, pages), storm-otter.bin, storm-truck-x.bin (Unit 7's bolted-on parts), storm-hall.bin (light on the vehicles).
- **Replaced:** race-shop-l0, -l1, -l2 and -round.webp.
- **Hooks in:** storm.js, storm-truck.js, storm-ground.js, race-shop.js, race-garage.js, race.js, and ../index.html.

## Join
1. Run `node WAR/wt/rigs/scratch/join.js <folder with index.html and games/> [check]`. It counts every place and writes nothing if a needed one is missing.
2. Copy the five new files and the four webp.

- **wt/vesper-road:** the check fits.
- **wt/storm (b9479ef):** I ran it on a copy; it fits and all files parse. It also gives their storm-solid.js the Otter's real size. NOT TESTED in a browser there.
- **Rebake rule:** if anyone moves something in the workshop or the hall, the light must be baked again (scratch/hall; about 13 minutes last time).
- **Free roam:** the chosen vehicle comes from `StormRigs.now(KEEP)`, so nothing more is needed for that. A garage button for it still needs a "roam" entry in storm.js and a row on the vehicle page.

**Two old faults fixed on the way:**
- The spare wheel in Unit 7's bed was never drawn.
- On small graphics chips every paint chip was a big blotch.

## How things are described in data (storm-rigs.js)
- **Rig:** `{ name, line, file, more (file with extra parts), price, seats, good [], bad [], sign [3 lines], plate, paint, eye [ahead, up], long, tall, size [half wide, half long], deck, dirt {mud, dust}, swims, bridge (true: too heavy for old ones), drive { only what differs from BASE: M mass, PULL, POWER, STOP, LOCK, GRIP_, SOFT_, SIDE, LIFT, TAKES … } }`. Its place in the hall is PLACES in storm-garage.js; a new place means a new bake.
- **Part:** `{ id, name, says, steps [price of each], x (which bolted-on shape shows), wheel (other tires), does { BASE key: [times per step, plus per step] }, less (what it costs besides) }`. Shapes are groups named `x-<part>`.

## Pictures (WAR/wt/rigs/scratch/shots)
- **2560x1440 with menu:** f1-unit7.png, f2-parts.png, f3-plate.png, f4-otter.png.
- **1936x1440, menu hidden:** f1-unit7-bare.png, f2-parts-bare.png, f4-otter-bare.png, and r0.png to r5.png (round the hall). The r pictures are from just before the last fix to door lettering and plate.
- **Others:** walk1.jpg and walk2.jpg (the walk), s-0.png and s-1.png (the Otter in the land), t-all.png (phone size).

## Tested (Intel chip, real clicks and keys, simulated controller and finger)
- **Worked without page errors:** walking both ways, picking a vehicle in the picture, opening the Otter, buying parts, paint, own plate, mending, race start, chase start and back.
- **Tools:** check.js fine on the final state. smoke.js 17/17 and two-windows.js PASS, but both ran before the last changes to look and phone layout.

## NOT TESTED
- A real controller, a real phone, the RTX card, frame rate in the garage, sound by ear.
- The "Real or painting" blind test, so there is no SOLID or PHOTO number.
- Selling parts ("Take off") and washing by click; the book behind selling is tested in Node.

## Open
- The hall is still moody. The lower sides of the vehicles are dark, and a single bright pixel at a door edge can show.
- Water, old bridges, warnings and people saved do not exist in the game yet. The data is ready, but today points come only from filming and near passes, and "Swims" is only a word.
- Only two storm vehicles so far. Horn, dash things, seat cloth and the switch "damage off / looks only" are not made. Cora is not on the hall's radio.
- Going between race and storm loads the other game: about 27 s into the storm and 9 s back on the Intel chip.
- In the storm game itself a corner of the tin behind Unit 7's plate still pokes through. It is fixed only in the garage.
- `git status` lists six files as changed in this worktree, but `git diff` is empty; I take it to be line endings only.