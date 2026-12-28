# Giving a theme its own destruction

The rules are in `HOW.md` ("X: the set's toy plays with the room itself" and "What breaks"). This is the order in which to do it, and what went wrong the first time.
The worked example is the Gaming Room: `rooms/break.js` (shared by all), `rooms/streamroom-break.js` (only that room), and in `rooms/streamroom.js` the few lines from `const breaking` on.

What Alex asked for: the theme breaks, never the list. Each theme breaks in a way that belongs to it, with weight and sound, and it should look like a big game did it. The songs stay readable and playable all the time.

## Which themes still have none
nightradio, pond, northern, arena, alley, deepsea, stardeck, casino, haunt, hoard, meadow, dojo. Until a room has `arm`, X only shows the tool and touches nothing. (Thunderstorm, Dwarven Forge and Airship are being rebuilt and bring their own.)

## Step by step
1. **Decide what the hand does and what can go.** One tool that somebody in that place would really use, and six to ten things that each break in their own way: one bursts, one runs out, one tears, one falls apart, one sparks. Write down what holds the songs: that never breaks. It may answer a blow (the monitor hops), if it can still be read.
2. **Get a picture without the loose things.** The rooms are painted, so behind a lamp that flies off there must be wall. Paint the room again without its loose things, then each thing alone, by the same lights. For the Gaming Room: `rooms/breaking/desk.py` (the same scene with things left out), `all.sh` and `all2.sh` (all of the pictures), `brk.py` (packs them into `*-break-*.webp` and `*-break.bin`). They need Blender's Python (`bpy`), numpy and Pillow.
   The painters of the other rooms are on the branch `claude/loudbox-painters`, in `rooms/painters/` (its README says how to run them). They model everything themselves, so no outside models, photos or textures are needed, only fonts: from the npm packages of Fontsource (open licences; the finished fonts and their licences are already in `rooms/`) and a few that Linux has (DejaVu, Liberation, Open Sans, Inter, Caladea).
   If a room can't be painted again, break only what is drawn live there (signs, coins, tags, lanterns), or what lies in front of something plain enough to fill in.
3. **Get the shapes and the light.** `geo.py` writes the shape of each loose thing, and of all that stays (only for depth). `vol.py` writes how much light comes from each side at many places, so that a thing that has fallen is lit where it lies.
4. **Write `rooms/<set>-break.js`.** Start from `streamroom-break.js` and keep its order: light, bare picture, `furniture()` (boxes that never move), `build()` (loose things), one function for each way to break, `blows()` (what happens at each hit), the hand, `draw`, `act`, `fresh` (everything as it was).
5. **Hook it up in `rooms/<set>.js`:** `arm`, `down`, `move`, `up`, `marked`, `mend`, `toyCursor`, load it at the first X with `Rooms.file`, let it draw while `brk.live`, and close it in `close()`.
6. **Say `B.note(() => ...)` for everything you change,** at the moment you change it. That is what makes Z run it all backwards.

## Tools in break.js
`shatter` + `shard`: glass and china. `cleave`: hollow plastic, in a few big shells (work it out ahead, about 10 ms each). `B.world.blast`: many small things fly off. `B.sparks`, `B.dust`, `B.glints`, `B.bit`: small things. `B.wires`: cables. `B.ear.play`: whoosh, key, plastic, glass, chip, wood, bonk, china, wall, pop, metal, splash, paper, zap, thump, degauss, rewind, alarm, snap (plastic bursts), split (a board gives way).

## What went wrong the first time
- **It must not look any different before the first blow.** The bare picture plus its things has to match the old picture.
- **Everything looked too dark to see it break.** Give what breaks in the dark a light of its own (`flash`, `ember`), and when the last lamp goes, let the eye get used to it (`dark`).
- **Pieces of one thing push each other apart** at several metres a second when they start inside one another. Give them the same `kin`.
- **Too fast is invisible.** Pieces must stay in the picture for half a second: slow them down, or slow the moment down (`slowFor`).
- **A throw at a small thing hits the big one beside it.** See `aim` and `pass`: what it was meant for decides.
- **Fast things skip over small ones** between two pictures: test the way since the last one (`passed`).
- **If the thing with the songs has moved,** clicks must follow it (`onTv`), and every layer drawn over it too (`MOVED`).
- **Physics must not make garbage.** `B.world.step` allocates almost nothing; keep `pts` to about eight corners a piece.
- **Strict files hide wrong names** until they run in a browser. Run eslint with `no-undef` on every file you change.

## Before it is done
X, throw, Z, and Z in the middle of it. Change theme while things fly, and come back. Animations: Calm. A small window and a wide one. Both views (whole window, menus up). The list is the same before and after. No line in the console. Then watch it in motion on the real card, with sound: the Gaming Room has only been run in a simulated player so far.
