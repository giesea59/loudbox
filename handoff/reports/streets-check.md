CHECK of Vesper's streets, warlord/vesper-road at d69255f. I changed no code; git is clean.

**Verdict: not ready to show.** The way in, the ring of streets and the way out all work. Five plain faults are visible or stop the ride, and the new streets look painted beside Lower Crown Street.

**How I tested**
- Real test browser, Intel chip, 1600x900.
- Storm Chasers: 8 runs, about 35 minutes, with real key presses. I set the truck down at the start of each street by script, so I did not drive from one street to the next.
- Theme: 3 full rounds, plus 1 run by hand.
- No blind test was run. "Looks painted" is my own judgement.

Pictures: P = WAR/wt/vesper-road/scratch/chk/pics/, V = .../scratch/v/pics/, S = .../scratch/show/

## BAD: faults, worst first

1. **The self-driving truck gets stuck for good and never reverses.** Seen three times:
   - **Way in from the land, game, third round:** it stops at a fallen tree 921 m before the arch and stands there for the last 54 s of the 60 s I allowed. I then moved it by script. P e-in3.png
   - **Crown Street (353,19), game:** hands off behind a parked car, it stood about 45 s until the run ended. P a-self1.png, a-hood1.png
   - **Railway Street (319,-27), theme:** nose against a parked car. The screen said "SO LONG", but it did not move for the last 40 s or so. V chk-l29.png
   - Likely cause, from reading: `A.most` in `town/roam-drive.js` gives 0 when something is close ahead, and `pilot` in `games/storm-town.js` always sets reverse to false.

2. **A vertical seam through the whole picture whenever one looks south.** Sky and wet road jump in brightness along one straight line.
   - Seen in Chapel Street, Crown Street, River Row and Garden Street.
   - P d-crownWrong0.png (x 884), b-chapel4.png (x 872), b-chapel3.png, d-stationWrong1.png (x 833), c-garden1.png
   - Likely cause, not proven: the sky picture's left and right edges don't match where `sky()` in `games/gl3d.js` line 53 wraps round.

3. **The picture's edge smears into stripes.**
   - Theme, truck jammed and rocking at the parked car: the right third of the windshield is stripes. V chk-l29.png, chk-walk.png
   - Game, in a bend: a strip along the bottom. P d-stationWrong1.png (bottom right)
   - Likely cause: on a weak chip the street is drawn only every second picture and then shifted. RTX NOT TESTED.

4. **Holes in the pavement at the corners of Tower Square.** Dark violet triangles with no ground, right in front of the shops.
   - Clear at the north-east (437,678), P f-w3hood.png, and the south-east (437,601), P g-j1.png.
   - The two west corners show something similar, less clearly: P h-sqSW2.png, h-sqNW2.png

5. **The town is empty.** On the Intel chip there are 8 moving cars and 7 people for all 5.7 km. At 8 places I counted 0 to 3 people within 60 m; at 7 of the 8 there was no moving car. The code allows 13 cars and 14 people on a stronger card.

6. **The truck's shadow has a hard, straight edge** and lies like a dark slab behind it. P b-square0.png, b-chapel0.png

7. **Van back doors:** a torn, flame-like patch at the bottom of the door, on every van I saw from behind. The repair from part 1 does not hold. P b-square0.png, b-chapel3.png

8. **Headlights:** still no light on the road. Close to a wall they make a burnt-out white block instead. P f-w3hood.png

## BAD: looks painted or like a toy

- **Shops, every new street:** the goods in the windows are plain colored blocks and eggs, with a blurred, stretched photo behind them. S 76 (Marigold Tea Room), S 57, P f-w3hood.png
- **Signs and goods don't match:** "Hollow Tree, guitars" stands over shelves of boxes, "Penny Lamp, shades and bulbs" over bottles. S 63
- **Trees:** thick pipes with visible joints and hardly any twigs. S 79, 64, 67
- **Garden:** the fountains are solid white glowing rods, the palms are paper cut-outs, the lawn is a smooth green sheet, the box trees are faceted balls. S 80, 79
- **Doors:** the pane above nearly every door is a blank cream rectangle. S 76, 64, 52
- **Neon Alley:** reflections are cut into rectangles, lanterns mirror as little squares, and the green dumpster seems to float. S 52
- **Lanterns and lamps:** burnt-out white blobs without paper or frame. S 51
- **Market:** the roof light is a flat white grid, the arches have visible corners. S 62
- **Pale stone houses:** the same heavy stains everywhere. S 64
- **Parked cars:** on the gray car the wheels sit wrong under the body. S 57
- **Suburb before the arch:** flat bright lawns with hard edges, lumps for bushes. While the signal is red the arch is a flat black shape, the "painted tunnel" again. P ti-1near.png
- **The gap in quality shows on every ride:** Lower Crown Street is clearly better than everything new. P ti-3walk.png beside b-stationW0.png

## Weak
- **Wrong side by hand:** one stops nose to nose with a parked car and must reverse a long way. My simple test driver reversed 1.8 s at a time and stayed at Linden Street (234,350) until its 40 s were up.
- **Waiting at the arch, Intel:** 9 to 14 s in the game, about 8 to 10 s in the theme, first time only.
- **Single late pictures:** 405 ms once at the first crossing; 217 and 236 ms when leaving.
- **Getting back into the truck on foot:** the hint says only "Your truck waits at the curb". Enter works, but only within 4.5 m, and nothing says so.

## WORKS
- **Theme:** 3 of 3 rounds complete: in, parked, out of the cab, in again, back out to the storm.
- **Game:** in and out three times. The third time only after I moved the truck past the tree by script.
- **By hand:** up to 15 m/s, nobody touched, nearest person 3.7 m. Walls and cars hold, deepest overlap 0.21 m.
- **Semi in the tunnel:** I repeated the simulation, 40 rides, none in the wall. None in my arrival pictures either, but I did not watch the whole approach.
- **Gaps in the walls:** the places the search lists on Crown and Foundry Street are real car parks. Nobody gets behind the houses there.
- **Red light:** seen lit at two crossings.
- **Errors:** none in the page in any completed run.
- **Memory:** script memory peaked at 927 MB after leaving the second time, then fell to 144 MB by itself.

## Each street by hand, game
| Street | Driven |
|---|---|
| Crown and Upper Crown, Station Street east with River Row, Garden | both ways, one of them on the wrong side |
| Foundry | north to the end; south on the wrong side, not finished |
| Tower Square, Market, Chapel, Lantern Place, Station Street west, Mill, Railway east | one way |
| Theatre Row | one way, wrong side |
| Linden | north, wrong side only, stopped at about 100 m |
| Neon Alley | about 95 m, westward only |
| Railway west, Lower Crown | theme only, both ways, self-driving |

## NOT TESTED
- The RTX (the owner's window was open), so faults 3 and 5 may look different there
- Sound, controller, the real Loudbox.exe, long sessions
- Walking in the new streets; getting out in the game does not exist
- Driving by hand through Lower Crown Street, and the tram's braking and bell
- Amber and green lights by eye
- Collisions with the suburb houses

## Still open from the owner
- The tram's real line is not started.
- The door remark ("attached with legos") belongs to wt/storm; I did not look at it.

## Left behind
- My scripts, logs and pictures are in WAR/wt/vesper-road/scratch/chk/ (`tour.js` drives the game, `theme2.js` the theme). Nothing is committed.
- No test browser of mine is left running.
- The server on port 43990 (process 36808) was already running when I came, although the report says it was stopped. I left it on.
- The stray process 34028 is gone.
