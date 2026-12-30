# Storm Chasers, the game (one song, one storm; later the open land)

Written on 28 Dec, 13:08, by the judge of the three designs (lab/storm/run, land, crew). Read first: GOBLIN.md, lab/next/BAR.md, `briefs/storm-mend.md` (the theme: same land, same storm, same truck), then lab/storm/run/DESIGN.md.
Marks: **(sum)** worked out here without a picture, scripts and tables in `lab/storm/plan/`; **(read)** seen in the code; **(open)** nobody knows yet. Nothing of the game has been drawn as a game or played by anybody.

The owner's words that count: "start with the pure chase, then grow it into the open land" (NOTES.md, 28 Dec, 12:11), "Focus more on the storm chasers", "details matter more than anything", "could be a triple a game".

## 0. The verdict
| Design | First minute fun with only what is described? | The tenth time? | Buildable here to the bar? |
|---|---|---|---|
| **run** (Closer) | **Yes.** In the wind after 9 to 10 s (sum), one rule, no word of explaining | Thin on its own: 5 to 12 dives that resemble each other | **Yes, first of the three.** One road, one storm, one truck; storm and truck are being built already |
| land | No. For 55 s one looks at things; the hands have a wheel and nothing to dare | Yes, the best of the three | Not first: needs several storms in one sky, a net of roads, six towns before its question exists |
| crew | No. What pays is standing still, and it needs a 3D cab, two arms, side windows and crossings | Perhaps; weeks can't be tested in a day | No. It is built on our weakest things (people, arms) |

**Trunk: run. It grows into land.** (The owner chose the same.) What I add to run, because run alone gets thin:
- from **land**: the parts of the song change the KIND of storm; one second of nothing before the foot comes down; a camera that keeps truck and storm in one picture; and all of part 2.
- from **crew**: one page a song in the storm book, the best six seconds as a film at the end, dents and mud that stay, the weather measured against one's own library.
- from **my own sums**: the camera (section 3), other sizes for rope and wedge (section 5) and the lamps for dives in a row (section 6). Without them the game has three holes nobody had seen.

Thrown out: money, garage and a season (not chosen by the owner, and a second thing to look at beside a wall of wind); probes (three seconds of standing still is the opposite of this game); the passenger's arms; pins and skirts; fuel; health bars; hurt people.

## 1. The game in five sentences
Your song is a storm, always the same one, and you drive at it in an old green truck. Turn round as late as you dare: the nearest foot of every dive counts, and it is yours only once you are out of the wind. Drive with the wind and it carries you round its wall; drive across it and it throws you over the fields beside a cow. Quiet parts make it a thin white rope, loud ones a cone or a wedge, and on the drop it leaps. At the last note the camera climbs, and your whole chase lies drawn in the wheat.

## 2. The loop, and the first minute
Catch up, **dive** (6 to 16 s), out, breathe, turn, again. Five to twelve dives a song (sum).

| Second | What happens |
|---|---|
| 0 | One button: *Chase this song*. You are rolling already: wet road, wheat, low sun under a black ceiling, Vesper small on the horizon. Two key pictures, gone after the first turn of the wheel |
| 3 | The cloud on the left turns and sinks. **One second in which everything outside goes silent, only the song is left** |
| 4 | On a kick the foot touches down 800 ft away. Its sound comes three quarters of a second later, in your stomach |
| 6 | The lamp board on the truck's tail wakes up in amber, **820 FT**, and counts down as you leave the road. A fence bursts, wheat drums on the floor |
| 10 | The edge of the wind, about 230 ft from the wall. You see it: from here on all wheat lies flat, in one direction. The truck is shoved, you hold against it |
| 14 | A turning wall fills the left half. Boards go past. The rear steps out, you catch it |
| 17 | **125 FT.** The top leans over to you, and you know the foot will follow |
| 18 | Out, with the wind. Its shadow and its dust overtake you |
| 23 | The wind lets go, a heavy *clunk*, the board turns white, the first small lamp beside it lights up. You are turning round already |
| 50 | Too greedy. The wheels go light, the wind stops, only the song, very clear. You turn over the fields beside a cow |

**Feet and mph, never metres on the screen**: the theme's radar, the signs and our other games speak feet, yards and mph (read). Reckon in metres, show feet.

## 3. The camera: the first thing to build, the first thing that can kill it
run says "the picture is made for two: truck right, storm left". With a camera behind the truck that is **not true**. Whoever goes round with the wind has the storm **91 to 95 degrees to the left of the nose** (sum, picture.js):

| Camera | storm in the picture near its wall | the way ahead |
|---|---|---|
| straight behind, the theme's lens (1.10) | 9 to 20 % of the time | always |
| **turned toward the storm by .6 of its angle, at most 42 degrees, lens .75** | **56 to 72 %** | **always** |
| turned by .75, at most 60 | 71 to 86 % | 19 to 27 %: one can't see where one drives |

Start with the bold row: 7 m behind, 2.2 m up, on springs, sitting to the right behind the truck, truck in the right third. Outside the wind it swings back behind the truck (.8 s). Fleeing, the storm is behind you and stays there: shadow, dust, boards that overtake and the board on the tail tell how near it is; hold **Space** (wheel button, right stick) to look back, and it costs you the road.
C: on the hood. Slow motion, a third of a second, only when a dive beats your best on this song; the song never slows down. The camera leans, ducks when something flies over it, trembles with the wind and not with a dice.

## 4. Hands
**Keys**: arrows or WASD. **Mouse alone**: left and right steers, left button gas, right button brake (no menu may open). **Controller**: stick and triggers with all their steps, read like `stick()` in games/race.js; it hums with the wind. Space look back, C view, R again, Escape the menu. No boost, gears or hand brake. In the air the same keys turn the truck: on its wheels it drives on at once, on its roof two seconds later; gas in the air means "let me go" (from 1.7 s on), so nobody sits through a flight.
Easy holds the slide for you, Pro doesn't. Under 50 ms from the key to something one sees and hears.
**The truck**: 3.2 t on soft springs. `Truck.step(dt, hands, wind)`: the tyres, springs and ditch of `Chase.step`, without the driver that lives in it today; a real push by angle and speed (section 5). Fences, posts, mail boxes, bales and wheat give way (lab/storm/hand, `run`); barns, trees and poles stop you with a dent and never end the chase. It lands rolling at 17 m/s or more.

## 5. The storm
**One wind law for everything.** Six lay in the folder on 28 Dec, and they differ by half (sum, laws.js). The one that stays is `StormFunnel.law` (rooms/storm-funnel.js, branch warlord/storm): `wind(x, y, z)`, `wall(x, y)`, `flat(x, y)`, `step(dt, { x, y, kind, power, breadth, life, leap })`. The push on a truck is `push()` in lab/storm/run/calc/storm.js. Nobody writes another one.
1. **Its own place, way and temper; the truck comes to it.** It waits for nobody.
2. **The cloud goes first, the foot follows 1.5 s later** (that is in the law already). The storm is steered by its cloud only, never by its foot. Everything it does can be seen before.
3. The longer you are in, the more it turns to you (at most 12 m/s extra), and you can always outrun it.
4. **Its way**: 1,900 m to the north for a song of any length, from y -5600 (north of the river: no bridge in part 1) to y -3700, at 11 to 17 m/s, winding the more the longer the song is: heading swings by .6 rad at 2:30, 1.2 at 3:20, 1.6 at 5:00, and it never got farther than 261 m from the road (sum, way.js). The land is flat for 640 m to both sides (read).
5. What it breaks flies round it, and at you (`take`): one thing you must dodge about every four seconds of a dive, always seen a second before.
6. **Birth and death have to be told in time.** In the law the foot needs 6.4 s from the first finger in the cloud to the ground, and dying takes 15 s (read). So the first storm is already on its way when the picture opens, and every later one begins with the first note of its song; the 15 s after the last note belong to the film and the climbing camera; a skip needs a quick death of three seconds: give the law a factor for haste.

**Sizes for the game** (sum, tables result-dive.txt and result-dive-tuned.txt). As the law's table stands, the rope is harmless (driving straight at it pays best) and the wedge merciless (4 to 11 times taken in a song). Set:

| Kind | breadth | power | wall from the middle | edge of the wind, from the wall |
|---|---|---|---|---|
| rope | 2.2 | x 2 | 13 m | about 215 ft |
| cone | 1 | x 1 | 26 m | 210 to 260 ft |
| wedge | .6 | x .7 | 44 m | 220 to 370 ft |

(power = that times 1.35 x (.60 + .40 x how strong the part is) squared. Edge = 60 m + 1.1 x the way from the wall to where a truck standing side on begins to slide; the formula is in dive.js.) Then with all three: straight in fails (half of what going round brings, or less), with the wind works, and a middling hand does best when it is daring but not mad; only on the ballad's rope the mad one is still 2 in 100 ahead.
**The flat wheat must begin exactly at that edge**, or the player can't read it. Today `flat()` goes by the wind alone (24 to 58 m/s): right for the cone, too near for the rope, too far out for the wedge (sum). Give it the edge.

**How the song makes it.** The game gets `a.map` and `a.t` in every picture (read): kicks, drops, `sect` (how strong the last three seconds are against this song's own strongest).
| In the song | In the storm |
|---|---|
| Kicks a minute: under 20, up to 150, more | The song's own kind at full strength: rope, cone, wedge |
| A quiet part | One kind thinner. The law goes over in about five seconds, without a jump |
| How strong the part is | Power, darkness, what a foot is worth |
| Drop | Leaps by a third; its top nods 1.5 s before, so it can be read |
| Kick, snare, bass, last note | Gust, flash inside, the roar, death |

A song that stays the same all the way (rests between .88 and 1.0 for metal and for a whisper alike: sum) gets a breath of its own of 40 s. Without a map (first seconds, a stream) it follows level and kick and is corrected before the first dive. Pause: it hangs there, thin, and waits. Skip: a quick death, the next one is born. Under 90 s left: the chase runs on into the next song. Over five minutes: it ends at five.

## 6. What counts
- **A dive** begins at the edge of section 5 and ends .4 s after you are out of it. Feet to the wall: `wall()`. Nearness: 0 at the edge, 1 at the wall. Points: 1000 x nearness cubed x (.4 to 2 by the strength of the part). Yours when you are out. Time in the wind pays nothing (it was tried: parking wins).
- **Dives in a row**: beside the lamp board stand four small lamps. Every dive brought home lights one, and each makes the next dives worth a quarter more. If the storm takes you, all go out. This mends run's own open hole, "the maddest driver earns the most": with it a middling hand earns 4,789 bold, 4,646 greedy, 3,966 mad on a club song, while a very sure hand is still paid for being mad (7,039). That is how it should be: the better you are, the nearer you may.
- **The foot of the drop (open).** What you had at the very moment of a drop is paid again, three times, if you bring it home. A perfect one would be worth about 2,200 points, nearly half of a bold song. But my made-up driver who aims for the drop earned nothing extra by any rule tried, so nobody knows yet whether people will feel it. Build it as a switch, test it at gate 2, throw it out if nobody notices.
- **Taken**: inside the wall, or sliding for 1.4 s. The dive is gone, and the lamps.
- On the screen: nothing but the board on the truck and a small total in a corner.

**Why tomorrow**
- Every song keeps its storm for good (kind, way, dice from the song's key). **The storm book**: a page each with the drawing of the chase, the nearest foot, points, a small picture of that moment. Your library is full of storms nobody has seen.
- Your best chase drives along as two faint tail lamps. *Tonight's storm*: one song a day out of your library. Marks burnt into the tailgate at 150, 100, 60 and 30 ft.
- The next song has its storm on the ground some six seconds after its first note. You have to stop yourself.
- **Two at one computer**: same storm, three dives each in turn. Split screen only if the big card shows it at 120 a second. Game night: 90 s each.
- The end: the best six seconds as a film from the side of the road, then the camera climbs and shows the chase in the wheat. A key skips either.

## 7. Look and sound
**Look.** The land, sky and lights of the theme, the new funnel, the new truck. The state on 28 Dec, 13:00, seen by me: from 30 m the storm is already a frightening closed wall (wt/storm/scratch/funnel/pics/k-30r.jpg), the truck has the right shape at once (scratch/truck/t3.png); the Warlord's remarks about both stand in wt/storm/LOG.md and count.
New for the game: (1) **tyre tracks** in wheat, verge and mud. The ground's map has 1.17 m a dot (read), a tyre is .3 m wide: a second map, 160 m across, 1024 dots, that goes along with the truck; the old one keeps a line 2 m wide for the last picture. (2) **The last picture from above**: the ground's map must once be made for 2,400 m, tufts end above 30 m of height today (read), and the fields look cut with a ruler from the air (the road builder's log). (3) Headlights that come from the truck: `StormTruck.lamps(LAND)` does it. (4) Water, chaff and mud on the camera's glass, little of it. (5) The truck gets dirty, dented, loses its bumper, and stays so until the song ends.
**Sound**, all under the song, through one way out like the theme's (`wish()`): the engine from games/race-sound.js; the roar at three distances, the low part felt first; wind that whistles by the angle of the truck; wheat on the floor, wood, tin, wire; the *clunk* when the wind lets go; **nothing at all in the air except the song**. The rain is the drive-in's recording (town/drivein/rain-*.opus, CC0, in the package), not noise. Missing recordings: see storm-mend.md, one list for both. Cora: no line fits; part 1 does without.

## 8. Shared files, and how the theme keeps working
| File | What | Who |
|---|---|---|
| rooms/storm-land.js (new) | out of `Chase` in rooms/storm.js: shaders (LAND to LANDS), roads, things, shadow, ground map, `draw` | step 0; then one builder owns it |
| rooms/storm-vesper.js, .bin | wide land, city, train, bridge | the road builder's; must run without `Rooms` (today its last line writes to it: read) |
| rooms/storm-funnel.js | storm, law and picture | exists on warlord/storm |
| rooms/storm-hand.js | the driver, the flight (`lift`, `fly`, `toss`), what is run over; X only for the theme | storm-mend.md step 1 |
| rooms/storm-weather.js | every other weather: `here`, sky sheets, `skyOf(song)` | storm-mend.md |
| games/storm-truck.js, .bin | the truck from outside | exists on warlord/storm |
| games/storm.js, storm-book.js | the game: rules, camera, hands, song, board; the book | here |

`StormLand.make(gl, { T, J, bin, P, vesper })` gives `land`, `truck`, and `draw(eye, w, h, o)`; `eye = { at, M, lens, view }`: **a free camera**, today it is nailed to the seat.
**From the first day so that part 2 fits**: roads are a LIST (`{ points every 4 m, kind, breadth }`, one of them now); things lie in squares of 200 m and not sorted along one road; `near(x, y)` answers `{ road, s, lat }`; the ground's map draws every road of the list. The way into Vesper that the road builder is making is the second road: talk to him before step 0, so that it isn't made as a special case.
**Traps found:** (1) The theme loads shared files with `Rooms.file`, games with `gxScript`: neither knows of the other, and a script loaded twice breaks. Shared files therefore write `globalThis.X = globalThis.X || ...` and have no `const` outside. (2) Funnel and truck change LAND by replacing text. That is fine for a trial; in step 0 it becomes part of storm-land.js, and nobody patches text any more. (3) A game doesn't know which song plays: `gxOpen` needs `song: () => ({ key, title, artist, dur, next })`, one line. (4) At most 16 pictures in one shader: count them. (5) Another job is planning to move all code into `src/` (NOTES.md, 28 Dec, 12:58): ask where the files belong before making new ones.
**The theme must not change by the game.** After each step: its fifteen pictures from fixed seeds before and after, the ride in Node with the same numbers, speed old against new in turns (scratch/ab.js), X, Z, Calm, leaving and coming back 20 times.
New entries: `PLAY` group Race `['storm', 'Storm Chasers', 'One song, one storm. How close do you dare?']`, `GX`, `GXWORDS`, thumb, help window. If theme and game bear one name, quick search must say which is which. Not in the phone app at first.

## 9. Part 1: the pure chase, in steps that can be played
Every step ends with a gate. A gate that fails is not passed by building the next thing.

**0. The move.** Chase becomes storm-land.js, with the free camera and the list of roads. Nothing new to see. Begins when warlord/vesper-road is joined and steps 1 and 2 of storm-mend.md stand. *Gate:* the theme's pictures the same dot for dot where nothing moves by chance, the ride's numbers equal, speed within 3 %.

**1. The ride (playable).** One cone with its own way, dry fields, the truck, the camera of section 3, the wind, the board, the edge of flat wheat, taken and thrown, again. Any song. No menu but one button, no points, no book. *Gate:* in the log of a real person's ten dives the storm is in the picture at least half of the time near its wall; he finds "with the wind" by himself within five minutes; a new dive starts within 4 s; nobody says "I was cheated". **If steering with a turned camera feels wrong, stop here and mend that**, not the rest.

**2. The first minute (playable, first time for the owner).** The way in, the birth, the silence, the sounds, the lean, the drop, the lamps, the end with film and drawing, best per song. *Gate:* the owner plays ten minutes and wants an eleventh, or it stops here.

**3. As near as it gets.** Funnel, wreckage, tracks, dents, mud until a still from 30 m and one from the menu pass BAR's first test beside a photo; five rounds with the cheapest-looking thing named and mended. Speed as in section 10.

**4. Every song its storm (playable).** All kinds, the parts, the book, the tail lamps of your best chase, tonight's storm. *Gate:* ten different songs in a row, and a stranger can tell which storm belongs to which song.

**5. Other weather, one after the other, each finished before the next**, out of storm-weather.js, so that the theme has it too. No new rule and no new key; a song brings one or two:
| Weather | What it asks |
|---|---|
| Rain wall | You see 100 ft. Steer by ear, and by the flash that shows the funnel for a blink |
| Lightning | A crackle one second before. Away from poles and trees, or the engine is dead for two seconds |
| Hail | Marbles on the ground: don't brake, don't turn, or wait under the roof of the gas station. Dents stay |
| Downburst | A ring of dust runs at you: nose into it, or it rolls you |
| Wall of dust | The wires and your own lamps |
| Water, snow, ice | Last; winter needs a land of its own |

**6. Two, and game night.**

## 10. Tests, and numbers to keep
- **Without a picture (Node)**: `lab/storm/plan/dive.js` on the real files after every change of wind, truck or points: straight in keeps under 3 dives (rope: under 5); going round boldly or greedily keeps 6 to 12; the best a middling hand can do is bold or greedy, not mad (cone and wedge); no kind of song pays more than three times another. `law-test.js` ALL RIGHT. 200 chases with seeds: storm never over 280 m from the road, never in the river, truck never stuck.
- **With a picture**: film a dive and look at it picture by picture; the still, five seconds of nothing, the moment, the hand (BAR). Brighten the dark. Keys, mouse and controller alone each. Two window sizes and 2560x1600. Song paused, skipped, streamed, 40 s long, 9 minutes long. Guard: the music never stops. Open and close 20 times. Health check PASS.
- **Speed**: big card 120 pictures a second at 1707x1000, sharpness 1.5 (8.3 ms: land 4.5, storm 2.4, truck 1, rest .4), also inside a wedge. Measured so far: theme 4.8 ms, storm at 30 m 1.5, wedge 2.4. (The 4.8 are for the upper 57 of 100 of the window, with mirror and cab; the game has neither, but fills the whole window: measure it first thing in step 0.) The designs asked for 240; the bar asks for 120, and that is the measure. Intel: 60 is the aim, 40 the floor in step 1; storm (7 to 10 ms) and land (12) together are over it today, so: sharpness .5, funnel level 0, shadows every second picture, fewer tufts.
- Physics in fixed steps of 1/120 s with the picture in between. First picture under 1.5 s. A new try under 1 s. Game files at most 6 MB beyond what the theme has.

## 11. Part 2: it grows into the open land (nothing of part 1 is thrown away)
Begins when step 4 is through its gate. The menu then has two doors: *Chase this song* and *Open land*. lab/storm/land/DESIGN.md is the plan; its numbers in brain.js hold for made-up songs only. Each step can be played:
1. **Home.** After the last note the road is open: drive to Vesper, the second road of the list with its crossing, and the town's map takes over. This is the owner's own wish ("even drive to the city").
2. **The square.** `flatD` in lab/storm/land.js made wide (x -4000 to 3400, y -14000 to -2600), mile roads, paved and gravel and mud, two bridges, the train that stands in the way. Still one storm, now one has to reach it. *Gate:* choosing a road is a real question.
3. **Several storms.** Heat in the air, birth, age and death from brain.js; loud parts are touchdowns, the radar is the forecast of your song; here a storm never knows where you are. The sky from storm-weather.js must carry several towers: prove that first with one picture (lab/storm/land/cloud-trial.png shows how far it is).
4. **Call it in.** Readings that lie only in the truck; stand still and hold one key for three seconds: they are safe, and the town in its path is warned. Greed and care on one key. One town, then six. *Gate:* understood without a word.
5. **Where you stand is the weather**: rain in the north, hail between, the wind behind, the clear view south-east. Flood at the low bridge.
6. **Evenings.** The land remembers (new pale boards on yesterday's barn), every date has its own evening, the book gets their pages. Recordings of Cora and Nine, if the owner wants them.

## 12. Left out on purpose
Money, parts to buy, missions, fuel, health bars, other players over the net, walking, streets inside Vesper, a story, hurt people, the driver's seat from inside (the theme's cab is made for the passenger), a phone version, points for time.

## 13. What can go wrong
1. **Steering with a turned camera.** Only a hand can tell. Hence step 1.
2. **Being thrown about without feeling cheated.** Flat wheat, leaning top and the board must be read without thinking.
3. **The tenth song.** Kinds, parts, lamps and weather are my answer; gate 4 is the proof.
4. **Listening pays nothing yet** (section 6).
5. My drivers are sums on an empty, flat field: they show that the rule can work, not that it is fun.
6. **The name.** To my knowledge a television series was called Storm Chasers (not looked up). The words also simply name what these people do, and the owner chose them; spare name: *Under the Anvil*.
