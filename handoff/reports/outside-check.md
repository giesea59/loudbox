CHECK OF PART A, points 1 to 8, on warlord/outside a72f581. I changed no code. The git tree is clean and the helper on 43700 is stopped again.

**VERDICT**
- Gone in what I saw: 1, 3.
- Speckle not seen, but unproven on the RTX: 4.
- Better, not gone: 2, 5, 6, 7.
- Still there: 8. The storm's cloud is sharp now, the tornado itself is still blurry.

**HOW I TESTED**
- Intel chip, 2560x1600. Free roam was opened through the real menu button.
- The first run was a real-time drive of about 35 s with the gas key, with a song playing.
- In the later runs I put the truck at chosen spots, then drove with real keys while the game clock was stepped faster.
- Quality level 2 with the full ground was forced, unless I say otherwise. I moved the storm by hand to set its distance.
- Pictures: HOME/AppData/Local/Temp/claude/s/119364222369/scratchpad/t/o/<folder>. The scripts are one level up (storm.js, ves2.js, ves3.js, ho.js, cr2.js, corn.js, tr.js, mix.js, last.js). That folder is temporary, so copy what you want to keep.

## WORST FIRST

**1. Point 8, far tornado: STILL THERE (the cloud is better)**
- **1 km, level 2 (storm/cone1000, wedge1000):** the funnel and its mouth are soft and smeary with no crisp edge. A faint grid of lines shows in the mouth, and blocks at the cloud's upper left edge (wedge1000). This is nearer than the 1300 to 1700 m the builder names.
- **3 km, fair sky (cone3000):** the cloud is sharp. The mouth is one flat slate patch without inner structure, and it meets the white cloud in a nearly straight line. The funnel below it is a small smudge.
- **5 km (cone5000):** a sharp white cloud shaped like a mushroom cloud, with a tiny funnel one hardly notices. The wedge at 5 km could not be judged: a mesa stood in front of it.
- **Dark sky (level 1, ves3/q1cone1000 and q1cone3000):** after storms had been near, there is no cloud tower at all. The tornado is a brown, blurred smudge on brown at 1 and at 3 km, and the mountains behind are flat orange shapes. This is closest to what the owner described. I did not repeat it at level 2.
- **What the game chose by itself on Intel (level 0, a/4, about 1.6 km):** cloud and funnel are very blurry and blocky.
- Repeat: storm.js, and the end of ves3.js.

**2. Point 6, swallowed by crops: BETTER, but it still happens when reversing and stopping**
- Driving forward and turning in corn and sunflowers is good: the truck is free (corn/4go, 4turn, 5go).
- After reversing in corn, plants stand between camera and truck and cover most of its back. They stay up when one stands still (corn/4back, 4stand). In sunflowers it is milder (5back).
- After being put into corn or sunflowers without having driven there, the truck is also half hidden (ho/3_120, last/darkHills). That may only matter after a reset.
- From the cab in sunflowers, the flowers reach the lower edge of the windscreen. One can still see out.
- Town yards and roadsides are still mostly tall grass, with some drives. By the arch, all ground between the houses is one green lawn.
- A flat, dark, streaky band runs through a corn field seen from outside (ves2/eastN2). The builder named it for level 1; it is there at level 2 too.
- Repeat: corn.js.

**3. Points 2 and 5 by Vesper's arch and in the towns: BETTER, but a plain house model remains**
- Around (-468, -2050) and (-600, -2230), on land one can drive on, the houses are much simpler than the farmhouses: flat stained walls, no visible depth in the windows, bushes like smooth lumps, one porch whose floor seems to hang over the lawn (cr2/gate0, gate20; ves2/gate3).
- What looks like the same plain two-storey house stands in Sutter: about four in a row on the right side, same shape, only the paint differs (mix/town_sutter). Next to house1 to house4 it looks like a toy.
- Harlow, Two Oaks, Marlin, Pine Bluff, Cold Spring and The Flats look varied. The four new house models are good close up.
- The far box houses of the old town are across the water. I could not reach them.
- I did not judge the variety of moving cars; my list of them came back empty.

**4. Point 7, trees: BETTER, a change can still be seen**
- I drove up to six kinds and looked closely at three. The outline stays the same from 240 to 35 m.
- The surface and brightness still change. The tall poplar-like tree (lom1) goes from big dark lumps to fine leaves between 74 and 68 m, and its colour shifts again between about 56 and 50 m. In another run it went from dark olive to pale and glittery between 70 and 50 m. The light also moved during these series, so part of it may be the sun.
- Cedars turn from nearly black to mid green between 90 and 70 m.
- Elms at 35 to 90 m look like clumps of oversized leaves.
- Garden plants are flat triangles, and the scarecrow is very plain (ves2/eastN2).
- Repeat: tr.js, mix.js.

**5. Point 4, flickering windows: NOT SEEN, not proven for the owner's card**
- Seven pictures in 4 cm steps at two houses by the arch: windows stay steady, no speckle, no lit/dark flips (cr2). For the farmhouse and the river bank I have the same series, but did not compare the windows closely. In the drives up to nine buildings I saw no speckle.
- Intel never showed the owner's fault, so this proves little. One look on the RTX is needed.
- Left over: the thin board lines on the plain houses break into dashes, and the dashes shift with every small step. That may read as shimmer while driving.

**6. Point 1, land near Vesper: GONE**
- Fourteen drives towards the border: from The Flats (3), the west, the hill road (2), the bridge, the east side (4), the mesa (2) and the south-west. The truck never sank into the ground, and no measured position lay outside the border.
- Eight of them ended in water. Each time the truck stopped about 24 m from the river's middle. Backing out works but is slow: in three cases it had moved only 1 to 7 m after about 12 s of reverse.
- One odd run: started at (0, -2300) heading east, the truck ended at (-225, -2115), to the west. I did not find out why.
- Houses I drove up to stand on the ground, except the porch named above.

**7. Point 3, white orbs: GONE**
- None in any daytime picture, nor with a tornado 550 m behind the truck and a dark sky (last/darkN, darkW, darkE). By the arch the lamps are lit in dark weather and hang on posts.
- Tiny pale dots remain on the far hills, plainest under the brown sky (ves3/q1cone1000).

## ALSO SEEN
- Ramming works on the mirrored house1, house2 and house3: the truck stops at the wall and boards fly. The same for unmirrored house1 and house3. The run at unmirrored house2 hit something else first.
- A dying storm at about 1.2 km goes back into its cloud without a dark block.
- The song ran through the 37 s real-time drive without a pause or jump. No page errors in any run.

## NOT TESTED
- The RTX (look, flicker, speed), real night or dusk, rain.
- A storm being born: my run only showed one dying.
- A long real-time drive, a controller, a person driving.
- Rescue missions, the chase, the drive through the arch into Crown Street, the Storm theme outside the game.
- The change from far to real houses at about 560 m, parked cars close up, speed before and after.
- No blind test (99 of 100), so no number.

## WHAT I WOULD MEND FIRST
1. The funnel's own sharpness at 1 to 3 km, and the far storm under a dark sky.
2. Crops lying down behind the truck when it reverses or stands.
3. The plain two-storey house in Sutter and by the arch.