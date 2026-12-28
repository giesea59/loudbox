# The theme: hand and cab mended, then every kind of bad weather, then the name Storm Chasers

Written on 28 Dec, 13:08, by the judge of the recipes. Read first: GOBLIN.md, lab/next/BAR.md, then the recipe of the step you build: `lab/storm/hand/RECIPE.md`, `lab/storm/cab/RECIPE.md`, `lab/storm/weather/RECIPE.md`. **Where this page and a recipe differ, this page counts**: I tried them against the code and against each other. The game is `briefs/storm-game.md`.
Marks: **(tried)** run by me in Node, scripts and tables in `lab/storm/plan/`; **(read)** seen in the code; **(open)** nobody knows yet. Nobody has seen any of it on a screen except the funnel, the truck and the road.

The owner, 28 Dec: "the dash vs gauges art style doesn't look right. When using destruction, the tornado is funky to use and the van doesn't always follow exactly nor get sucked in while destructing." And: "Is it possible to add thunderstorms and other bad weather? It doesn't have to be thunderstorm, it could be storm chasers." And: "details matter more than anything".

## 0. Where to work, and what stands
Copy `wt/storm`, branch warlord/storm. It has rooms/storm-funnel.js and games/storm-truck.js and left the road at e8f49f3. **When the road builder is done** (his way into the city is next: V.ends, coreT, layRoad and the ground's map), join warlord/vesper-road into it, then begin. Until then only the Blender part of step 3 may run: it touches no shared file. Another job is planning to move the code into `src/` (NOTES.md, 12:58): ask before making new files.

The order: **1 hand, 2 the new tornado, 3 cab, 4 one sky, 5 thunderstorm with radar, choice and name, 6 hail, 7 wall of dust, 8 winter, flood, fog.** Each step is whole, tested and may be shown alone. Step 1 goes to the owner as soon as it stands: it is his complaint, and it is small.

## 1. What I found when I tried the recipes
| Recipe | Right? | What must be different |
|---|---|---|
| **hand** | Yes. The patch goes in whole on e1231dc and on warlord/storm (57 of 57 places, 1 of 1). Three of its results repeated there: taken 20 of 20 after .77 s, a throw follows in .21 s, driving again 1.4 s after a crash (tried) | It does **not** heal "the van doesn't always follow exactly" without X: at CLOSER two wheels of the truck are still off the road 14 % of the time. Its lean and its wind don't survive the new tornado (step 2) |
| **weather** | The way is right, the six pictures prove it | (a) Its step 0 (16 reads to 4) is **void**: the new tornado replaces that very line and reads 4 (read). (b) Its taught driver makes things **worse beside the tornado**: 53 % instead of 22 % off the road, four crashes in six minutes (tried, driver.js). Use it only for slippery roads. (c) The new tornado brings its own cloud and curtains of rain, so two clouds would hang over one storm |
| **cab** | Yes, line by line. rooms/painters stays out of the package (read), so cab.py may live there | Weather wants other light pictures from the same cab. Decide it **before** the large renders, or the cab is rendered twice (step 3). The sketch's flakes of paint round the dials look like leaves: don't copy them |

**The cure for "doesn't follow exactly" is one number.** The driver takes the bends too fast and the storm pushes him wide. In `Chase.step`: `Math.sqrt(mu * G * .86 / kmax)`, make **.86 to .70** (tried, driver2.js, 24 minutes a row in four lands, table result-driver-long.txt):

| | off the road | worst twentieth, from its lane | mean speed |
|---|---|---|---|
| CLOSER, today | 19.5 % | 37 m | 24.6 m/s |
| CLOSER, today, .70 | 4.9 % | 5.0 m | 24.5 |
| CLOSER, hand built in | 14.4 % | 3.2 m | 24.8 |
| **CLOSER, hand and .70** | **1.8 %** | **1.7 m** | **25.1** |
| CLOSE, hand and .70 | .1 % | 1.5 m | 24.9 |

He is not slower, and he still throws the tail out 5 % of the time. Halving the wind, a correction toward the lane or no hand brake did little or made it worse; don't try them again.

## 2. Step 1: the hand
1. `node lab/storm/hand/patch.js <storm.js> <storm-vesper.js> <folder>`, look at what it writes, take it over; `storm-hand.js` goes to rooms/ (the installer copies the whole folder: read). Write it as `globalThis.StormHand = globalThis.StormHand || ...`, not on `Rooms`: the game uses its flight without a room.
2. .86 to .70 (above).
3. "X to stop." once: out of storm.js, `roomArm()` in index.html says it for every theme (read, only this theme has it twice).
4. Sounds for what is new: the roar with `st.light`, one whoosh for each `past`.
**Look at first**: the shaders have never been compiled; the ring on the land; lean like weight or like rubber; X in the first two seconds, before the wide land is there; the land behind (kept for 700 m now) on the Intel chip.
**Done when**: hands.js, chase.js, flight.js, soak.js, taken.js give the table of the recipe's section 3 within a tenth; driver2.js under 3 % at CLOSER; ten minutes of a real hand with real clicks, filmed: storm under the crosshair, truck goes after it, is taken, lands in the same land, Z puts all back; the switch "Let it take us" off: never taken; Calm works; speed old against new in turns not worse.

## 3. Step 2: the new tornado, one wind
rooms/storm-funnel.js takes the place of the old twister for the theme, too. `PATCH` in wt/storm/scratch/funnel/view.js shows the four places. Then:
1. **The hand leads the foot, the law leads the cloud.** The law lets the foot follow 1.5 s behind: given to it as it is, a throw arrives after 3.05 s instead of .21, and if one simply sets the foot, its joints snap back and the wind reads thousands of m/s (tried, hand-on-funnel.js). So the law needs `step(dt, { foot: [x, y] })`: foot where the hand is, each joint above follows the one below in .14 to .20 s and stands at most 18 m from it, and the way that is added to the wind is held at 25 m/s. Then the top trails by at most 54 m, is back in its shape after about a second, and the wind at the truck stays under 40. That is the hand's own lean (55 m), for nothing.
2. **Out with** `sway`, `LEAN`, `LMAX`, `trail` and the changes to `axis()`, `rz`, the pieces and the straw: the funnel's own shape replaces them (tried: both patches find all their places, the lean is simply gone).
3. **One wind.** The hand reckons with 4680 / distance: 75 m/s at 62 m. The law says 47 there. The law stays. In the hand the storm stands at `power` 1.4: then a truck side on begins to slide on a wet road at just 62 m (tried, laws.js), which is where the hand takes it. Put the law's wind into `H.wind` in place of `v`, then raise its two factors (.00185, .0016) until the table of step 1 is met again. The game uses the plain `push()`; the theme's storm may pull harder, but it is the same air.
4. Without X the storm is led by its cloud, slowly, as the law does.
5. **How high does it hang?** The law's cloud is 262 m up, the weather's ceiling 1,500 to 2,300 m. Together that would be a toy cloud floating under a sky. Try `height` 262, 420 and 600 at 300, 900 and 5,000 m, from the seat and from the game's camera, and decide by the pictures before step 4.
**Done when**: the still from 300, 120, 60 and 30 m at every FOLLOW passes BAR's first test; all tests of step 1 again; Intel not slower than before step 2 (its funnel took 7 to 10 ms at 12:56, "still too much" by the builder's own word), RTX over 200 a second.

## 4. Step 3: the cab as one thing
The recipe stands, with these decisions:
1. **Render the light apart, once, for all weathers.** Not "evening" and "lightning", but three pictures from one scene: **sun** (evening sun through the left and back windows), **sky** (even light from all windows, no sun; it takes the place of storm-cabflash and serves lightning, green, night, snow) and **map lamp**. Beside them the small things of the recipe: bulbs, glass, and the white cab (clay) in the same three lights. Live: `sun * here.sun + sky * here.up + lamp`. For the evening the sum must hit the table in the recipe's section A within 15 %. The sky for the chrome is an even one with a bright strip at the horizon, not storm-far.webp, which goes in step 4.
2. All four pictures that go through `LAY` (cab, cabflash, bits, hood) change to the new curve (light = s cubed) in one commit: they share that one line (read).
3. **The second dial is a barometer**, 84 mm, that falls as the storm comes: the only gauge about the storm, and the game can point at it. Fuel goes behind the rim. The rev counter goes.
4. Levers and needles move by time, not by picture (`lev[i] = lerp(.., .3)` runs four times as fast at 240 as at 60: read).
5. The gate stays: first the cluster alone, small, and **it must beat the sketch**, then the rest. One Blender at a time, on the processor, in strips; no browser meanwhile (GOBLIN).
The radar's face belongs to step 5; here only its case, glass and light.
**Done when**: the recipe's four proofs; a film of a turn (the rim's gleam stands still, the needle's shadow stays under the needle); a flash lights every part; 2560x1440, 1100x700 and the small stage; nothing one can click has moved; brightened as GOBLIN says, there is something in every dark part.

## 5. Step 4: one sky that can change
Weather recipe, sections 2, 3 and 10.1, with these changes:
1. No step 0. The old passes `twist` and `laid` are gone by now.
2. **Who draws what**: the funnel draws everything within about 400 m of its middle; the sheet draws the turning tower, the ceiling and all rain beyond, at the place of the law's cloud (`P[3]`). Between 1.5 and 2.5 km they fade into each other. The funnel's `rain` kind and the sheet's curtain never both.
3. **One place where air pushes the truck**: `wind(x, y)` = the law's wind + `here.wind`. Steady side wind at most 1 m/s2 (not solved above that); stronger only as a shove of half a second.
4. **One `here` for everybody**: sight, rain, hail, snow, dust, wet, grip, wind, light, name. Theme, cab, glass, radar, sound and game read it, nobody reckons for himself.
5. Beginning and end: clear with the rainbow's foot on Vesper. The road builder's wall of rain stays the cut between two weathers, but never while the truck is on its way into the city.
6. Count the pictures each shader reads: 16 is the most.
**Done when**: the recipe's list, and: funnel under its tower at 5 km, 2 km, 900 m and 300 m without a seam or a jump, filmed.

## 6. Step 5: thunderstorm, the radar, the choice, the name
1. **The driver learns slippery roads** (weather recipe 5.4), only where grip is under .5 and no tornado within 600 m; otherwise the driver of step 1. *Done when* its table says 0 to 5 % on every row with both joined, and driver2.js still under 3 %.
2. **Thunderstorm by day, then by night.** Order land, glass, cab, light, and only then the cloud's details. Bolts with side branches and thickness (the Warlord's remark). Rain: the drive-in's two recordings, no noise any more. X: the hand is where it strikes.
3. **Which weather a song brings: `skyOf(song)`, in one place, for theme, atlas and game**; the same song always gets the same. The recipe's table alone won't do: "force" is the mean of `sect`, and that is .94 for metal and .94 for a whisper (sums of lab/storm/run), so quiet libraries would get metal's storms. Take pace and rise from the map, and how loud, dense and bright from the numbers kept in sound-map.json, **ranked within one's own library** (lab/storm/crew/kinds.js): then a library of nothing but piano gets every kind, too. A song not heard yet: dice from its key, corrected within 20 s.
4. **Radar**: what is, what comes, how far. A click opens the forecast; a small red sign beside each next song in the atlas; quick search "Weather: hail". Kept in loudbox-storm-switches (`sky: 'auto'`).
5. **The name Storm Chasers**: the recipe's section 11 as it stands. The key `storm` stays, "Thunderstorm" stays as a search word and as the painted background's name. In the same version in which the game appears, or as soon as this step stands.
6. Never more than three large changes of light a second; kicks only glow inside the cloud; Calm: a still picture without lightning.
**Done when**: a stranger names the weather from one still; the shelf passes over on the drop of three different songs; songs readable in the atlas at night, in rain and in a flash; ten test songs bring at least four weathers, and ten quiet ones as well; still soft under the song at volume 100, 55 and 25. **From here on the owner sees the new weather.**

## 7. Steps 6 to 8
**Hail** (green light, white column, bouncing stones, stars in the glass, all cars under the gas station's roof), then the **wall of dust**, each by its section of the recipe and each finished before the next. Then snow and ice as one winter land behind the rain wall, flood at the iron bridge, fog. No hurricane.
In every one: what does it do to the land, the glass, the cab, the truck, the sound and X? If one of these six answers is missing, it isn't finished.

## 8. Recordings
One list for theme and game, free of rights, CC0 like the rain, about 3.5 MB: hail on a car from inside and single hits; three close strikes; four far rolls; gusts round a parked car; tyres in deep water and on snow; a wiper over ice; wheat under a car; tin and wood that tear; a low wind for the roar. **Nothing is fetched before the owner has said yes.** Until then: thunderstorm and dust can go on without them, hail can't.

## 9. Numbers to keep
- RTX: 200 a second or more in the theme at 1707x1000, sharpness 1.5. Intel: never slower than before the step, old against new in turns (scratch/ab.js), nobody else on the chip. First opening under 1.2 s.
- Memory on the card: today's painted sky 71 MB goes, 35 to 51 come; the cab brings about 40. Not above today's by more than 30 MB in all.
- Package: at most 12 MB more for everything here.
- Opened and left 20 times: `heap()` as before. A lost graphics card comes back. Guard: the music never stops.
- Three sizes (2560x1440, 1600x900, 1100x700), loud song, quiet song, paused, no song.

## 10. For the owner to decide
1. May the missing recordings be fetched?
2. Shall the phone's theme (a painted prairie, no truck) be called Storm Chasers as well? My advice: yes, one name.
3. The cab's old scene came from a cloud session (commit bfd37e7): the Warlord may ask it once whether the script still exists. Don't wait for the answer.

## 11. Not checked by anybody
Every shader of hand, cab and sky; how long the cab's renders take; whether the two sky sheets fade without a seam; the weather's costs in milliseconds; how a song's weather feels with real songs; the ears; hand, funnel and sky all together on the Intel chip.
