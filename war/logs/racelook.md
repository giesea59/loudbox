# Street race, the look (warlord/racelook, port 43820)
## 26 Dec, started
- Read the brief, BAR, SKY, the code. Copy is up. Next: point 1, the level judged only while somebody plays.
- Who counts pictures wrongly while a menu draws 30 a second: race.js slower(), gl3d.js pace()/hold() (race, downhill, rooms), finger.js K.few, board-kit.js K.eco (chess, checkers: went down and never up), RacePace and pacer (phones: street race, tug, bricks).
## 26 Dec, point 1 stands (a commit of its own, can go out alone)
- How: index.html gxFrame says how many pictures it asks for (Parlor.beat.wants), Parlor.beat.rest() is true behind a menu or hidden: nobody judges then. race-pace.js RaceLevel: trial behind the curtain, judge while driving (card's clock, script, and the whole time of a picture by a fence), up between races, memory per card in 'loudbox-race-world' (old race-tier, race-top, race-pace ignored; pace now 'race-sharp').
- For tests: localStorage 'loudbox-race-force' = 0, 1 or 2 fixes the level.
- Proof (scratch/lv): RTX at 2560x1440: 62 s in the menu, then a race: level 2 all the time, 59-62 pictures a second, 2 to 7.5 ms (after-rtx-1.txt). RTX that starts at 0 with old keys: up to 1 as soon as nobody drives (after-rtx-up.txt). Intel with the computer at 100 % load by the others: finds its level within 14 s of driving, 52 to 62 a second (after-intel-5.txt); level 2 at .55-.71 sharpness in the calmer run before (after-intel-3.txt).
- Phones stay at the simple world (going up never worked there, not tried on a phone): decided.
- Shared lines touched: index.html gxFrame (one line), parlor.js beat (one line), gl3d.js pace/hold, race.js: load line (LV, race-force, race-sharp), change(), trial(), frame(), slower().
- Next: point 2, the dry street.
## Point 2 stands: three streets
- race-town.js: STREET (rubber, oil, grit, lampsOn, drops) shared by ROAD and ROAD1, uniform wx (SKIES), T.weather(k), T.sky, T.wx (wet 0..1), T.pour (rain 0..1), rain in the air (material 'rain'). race.js: STREETS, menu, press, sky(), weather(), c.wet set in draw() for every car (1 in the tunnel), spray by T.wx. race-cars.js: one line, wetIn times rainy (no wet road under a dry car).
- For the sound: gx.g.T.T_.wx and .pour, or T.wx in race.js. For the cars: body.u.rainy is 0 / .6 / 1 now.
- Pictures (Intel, scratch/look): c-sheet (dry), d-sheet (rain), s2 (simple world, wet), s-sheet (simple world, all).
- Next: point 3, houses from near. Idea: photos for shop rooms and fronts, finer, only for the strong card; depth, awnings, things in the windows.
- Rooms behind the shop windows: photographs from Flow (0 credits), all made on one grey room (scratch/flow/box.png: 7.5 x 3.21 m opening, 4.5 m deep, camera 4 m in front), so the shader can look into them: <home>/flow-mcp-out/race-rooms. Plan: race-x-* files only for the strong card: rooms, things in the window, race-x-near.js builds the ground floors' depth from the shopfront table in lab/games3d/race_blocks.py.
- Flow made nothing (5 tries, "no Download item", 0 credits spent): so the rooms are rendered in Blender instead: lab/games3d/race_shops.py -> scratch/rooms/room-<n>.png (31) and shelf-<n>.png (8, with alpha) -> games/race-x-room-<n>.webp 1536x640, race-x-shelf-<n>.webp 2048x512.
- games/race-x-near.js builds the ground floors (doors, sills, cornices, pipes, awnings, tubs, crates, shutters); race-town.js T.rich() loads all of it only for level 2; scratch/bits.js draws papers, chalk boards and shutters (race-x-bits.webp). Android must leave out race-x-* (android/build-www.js).

**From the Warlord, 16:10: THE LAPTOP IS SHUT AT ABOUT 16:25. Commit what runs NOW (small commits, files by name), write your next step into this log, start nothing that takes longer than a few minutes, no render or long test after 16:20. Whoever goes on afterwards reads this log first.**
