# Which texture sizes Loudbox needs

Measured on 28 December on `warlord/tryout-1228` (54806e1) with the tools in this folder. No app file was changed. Every texture is in [sizes.csv](sizes.csv).

## What came out
- **Hardly anything is too large.** All scenes together hold 10.4 GB of textures (never at the same time). Without any difference to be seen in a window 2560 wide, only 187 MB could go. Most pictures are shown at their size or larger already.
- **So smaller sets are a choice, not free.** The column Smooth is a proposal for that: 10.4 GB become 8.0 GB, a third less in the street race. Automatic can use the set of Best: only the two streets have places where "usual" and "nose on the wall" differ, and there nothing falls below its size.
- **Packing would save far more than shrinking.** Every texture lies on the card as plain RGBA, 4 bytes a dot. In a packed format (BC7, through `WEBGL_compressed_texture` / `EXT_texture_compression_bptc`, or KTX2 files) the same size takes a quarter: Lantern Lane and Crown Street 1.8 GB → about 460 MB. Normal maps and dark, smooth pictures have to be looked at first. Not tried here.
- **Lantern Lane is the one to work on:** 1819 MB at once. 727 MB of it are the people, 484 MB the baked light, 414 MB two stacks of nine wall and floor pictures.

### The largest things that can shrink with no difference
| Texture | Now | Suggested | Saves, MB | Note |
|---|---|---|---|---|
| town/roam/street-round.webp | 14 × 1024x512 | 512x256 | 29 | reflections in Crown Street, never read sharper than that |
| games/claw-near.jpg | 2339x2304 | half | 22 | |
| rooms/west-land.webp | 8192x523 | half | 17 | compared at 2560 x 1600: 0.04 % of the color values are more than 12 of 255 apart, at the edge of the rocks |
| games/pusher-near.jpg | 2279x1760 | half | 16 | |
| games/race-x-shelf-*.webp | 8 × 2048x512 | 1024x256 | 34 | one stack, only seen while driving by |
| games/ski-gear.webp | 1024x2048 | half | 8 | |

In a stack all pictures have one size, the one its sharpest needs. Some could be smaller in a stack of their own: 16 of the 31 rooms behind the windows of the race (needed 47 to 550, they have 1536).

## How to read it
- **Needed:** the longest side at which the texture would be sharp at the closest look, in a window 2560 wide. "Over" four times its size: it is far too soft there already, or only a color is looked up in it.
- **Class:** what is left after the suggestion. Solid color, 512, 1K, 2K, 4K, 4K+ (longer than 5120).
- **Smooth:** Smooth draws at .7 of the window. At the usual places a texel may then lie over two of those dots: a little softer, never in blocks. At most two halvings below Best.
- **Photographed people keep their size** (the rule), they are only measured. In the lane no face was seen needing more than about 1500; faces have 2048.
- "Too little detail in the picture": the picture itself loses nothing when halved, whatever the view.

## How sure is it
- **Really measured:** everything marked "yes", with the app's own files and shaders, drawn by the processor (Mesa) without a browser. The meter was checked against pictures of known size (`node check.js`).
- **Not reached:** what a visit of 1 to 3 minutes doesn't show. Themes: walking through the songs only, not the toys on X, breaking things or special moments. Storm: the drive, not the tornado throwing the van, not the walk on Vesper's land; its grass, leaves and trees may come closer than seen here, so look before shrinking those. Games: the first scene and a little play, not every table, bow, course or car. Race: one drive and the garage, not every car.
- **May be out of date:** `rooms/storm*` (the laptop has a newer tornado and truck).
- "Loaded but never drawn" is not a saving by itself: it is often the next scene, kept ready.
- The Sky has no picture files at all, everything in it is made by code: nothing to shrink.

## Seen on the way (only noted)
- The flat backdrop `scenes/<theme>.jpg` (19.5 MB on the card) of the first theme is loaded although its room covers it, and it isn't given back when the theme changes (`glPicture`, index.html:13428, makes a new texture without deleting the old one).

## Static light that is still worked out live
From reading the code; nothing was timed. Most scenes are baked already.
1. **Lantern Lane, Crown Street** (`town/roam-draw.js:118`): the soft light is baked, but every dot still goes through up to 24 lamps for the shine. The shine depends on the view and can't be baked whole; a list of the three or four strongest lamps for each piece of wall would do. Whole window, probably the largest gain.
2. **Ski** (`games/gl3d.js:368`): both shadow maps (4096 x 2048) are drawn anew in every picture. The sun and most trees stand still: keep the far one and draw it again only after some metres.
3. **Storm** (`rooms/storm.js:225`): the land's shadow map is drawn anew in every picture under a sun that stands still. Keep barns, poles and trunks, draw only what moves. The laptop's version may differ.
4. Smaller: the house fronts behind the glass in **Rainy Window** (`rooms/rain-street.js:40`, formulas and seven rays a dot), the blurred desks in **Star Deck** (`rooms/stardeck.js:36`, 24 reads a dot: one picture blurred ahead would do), the hall's lamps in the varnish of the **Casino** wheel (`rooms/casino.js:30`), the still parts of the **Wizard's** bookcase (`rooms/wizard.js:288`).

Looks static but isn't: the Wild West (the sun sinks), Pirate (the lamp swings), Airship (the sun moves), Deep Sea (the hand moves the lamp).

## All scenes

| Scene | Measured | Pictures looked at | Texture memory, MB | Could go without a difference, MB | Best, MB | Automatic, MB | Smooth, MB | Loaded but never drawn, MB |
|---|---|---|---|---|---|---|---|---|
| Lantern Lane and Crown Street | yes | 102 | 1819 | 29.4 | 1789 | 1789 | 1782 | 0.0 |
| Game: race | yes | 90 | 905 | 38.4 | 866 | 866 | 592 | 30.6 |
| The painted town | yes | 61 | 625 | 0.5 | 625 | 625 | 609 | 144 |
| Theme: west | yes | 33 | 384 | 17.1 | 367 | 367 | 327 | 19.5 |
| Game: archery | yes | 55 | 355 | 0.0 | 355 | 355 | 253 | 112 |
| Game: ski | yes | 19 | 297 | 8.4 | 289 | 289 | 265 | 18.5 |
| Theme: lantern | yes | 11 | 282 | 4.2 | 277 | 277 | 276 | 19.5 |
| Theme: wizard | yes | 7 | 251 | 0.7 | 251 | 251 | 224 | 19.5 |
| Game: horseshoes | yes | 55 | 233 | 0.0 | 233 | 233 | 173 | 156 |
| Theme: storm | yes | 52 | 219 | 19.2 | 199 | 199 | 94.4 | 19.5 |
| Theme: forge | yes | 45 | 207 | 0.0 | 207 | 207 | 125 | 19.5 |
| Theme: arena | yes | 11 | 191 | 0.0 | 191 | 191 | 166 | 19.5 |
| Theme: pirate | yes | 37 | 190 | 0.0 | 190 | 190 | 190 | 32.1 |
| Theme: nightradio | yes | 45 | 173 | 0.0 | 173 | 173 | 173 | 21.7 |
| Theme: alley | yes | 45 | 162 | 0.0 | 162 | 162 | 126 | 19.5 |
| Theme: deepsea | yes | 45 | 157 | 0.0 | 157 | 157 | 102 | 19.5 |
| The drive-in | yes | 61 | 150 | 0.0 | 150 | 129 | 45.7 | 0.0 |
| Game: range | yes | 55 | 146 | 0.0 | 146 | 146 | 104 | 0.0 |
| Theme: pond | yes | 45 | 142 | 0.0 | 142 | 142 | 87.3 | 19.5 |
| Game: shootout | yes | 35 | 128 | 0.0 | 128 | 128 | 63.3 | 0.0 |
| Theme: airship | yes | 45 | 128 | 1.3 | 126 | 126 | 62.8 | 20.6 |
| Game: cornhole | yes | 55 | 125 | 0.0 | 125 | 125 | 112 | 0.0 |
| Game: golf | yes | 55 | 118 | 0.0 | 118 | 118 | 74.8 | 0.0 |
| Game: bowling | yes | 55 | 117 | 0.0 | 117 | 117 | 117 | 0.0 |
| Game: derby | yes | 55 | 116 | 0.0 | 116 | 116 | 74.3 | 53.5 |
| Game: pusher | yes | 55 | 115 | 16.0 | 99.5 | 99.5 | 89.8 | 0.0 |
| Game: claw | yes | 55 | 115 | 21.6 | 93.6 | 93.6 | 88.2 | 0.0 |
| Game: bricks | yes | 17 | 104 | 14.0 | 90.1 | 90.1 | 73.3 | 44.7 |
| Game: plinko | yes | 55 | 101 | 0.0 | 101 | 101 | 28.3 | 0.0 |
| Theme: meadow | yes | 45 | 99.0 | 4.5 | 94.4 | 94.4 | 57.7 | 19.5 |
| Theme: northern | yes | 45 | 94.9 | 0.0 | 94.9 | 94.9 | 54.2 | 19.5 |
| Game: discgolf | yes | 55 | 91.5 | 0.0 | 91.5 | 91.5 | 91.5 | 45.7 |
| Game: skee | yes | 55 | 91.3 | 0.0 | 91.3 | 91.3 | 83.7 | 0.0 |
| Game: foosball | yes | 55 | 90.8 | 0.0 | 90.8 | 90.8 | 39.7 | 22.7 |
| Game: darts | yes | 55 | 87.5 | 0.0 | 87.5 | 87.5 | 87.5 | 0.0 |
| Game: hoops | yes | 55 | 86.4 | 0.0 | 86.4 | 86.4 | 28.8 | 0.0 |
| Game: hockey | yes | 55 | 83.2 | 0.0 | 83.2 | 83.2 | 27.7 | 0.0 |
| Theme: rain | yes | 23 | 82.2 | 0.0 | 82.2 | 82.2 | 81.4 | 19.5 |
| Theme: stardeck | yes | 45 | 81.9 | 0.0 | 81.9 | 81.9 | 68.1 | 19.5 |
| Game: kick | yes | 55 | 81.2 | 0.0 | 81.2 | 81.2 | 72.3 | 0.0 |
| Game: gallery | yes | 55 | 81.1 | 0.0 | 81.1 | 81.1 | 27.0 | 0.0 |
| Game: whack | yes | 55 | 81.1 | 0.0 | 81.1 | 81.1 | 27.0 | 0.0 |
| Game: chess | yes | 55 | 80.4 | 0.0 | 80.4 | 80.4 | 42.7 | 0.0 |
| Game: dunk | yes | 55 | 77.2 | 0.0 | 77.2 | 77.2 | 68.5 | 0.0 |
| Theme: haunt | yes | 45 | 76.5 | 0.0 | 76.5 | 76.5 | 58.6 | 19.5 |
| Game: checkers | yes | 55 | 75.8 | 0.0 | 75.8 | 75.8 | 38.0 | 0.0 |
| Theme: streamroom | yes | 45 | 74.3 | 0.0 | 74.3 | 74.3 | 35.1 | 19.5 |
| Game: pingpong | yes | 55 | 72.1 | 0.0 | 72.1 | 72.1 | 18.0 | 0.0 |
| Theme: dojo | yes | 45 | 71.5 | 1.1 | 70.5 | 70.5 | 69.5 | 19.5 |
| Theme: casino | yes | 45 | 71.2 | 0.0 | 71.1 | 71.1 | 54.3 | 19.5 |
| Game: penalty | yes | 55 | 71.0 | 0.0 | 71.0 | 71.0 | 23.7 | 0.0 |
| Game: striker | yes | 55 | 65.0 | 0.0 | 65.0 | 65.0 | 21.3 | 0.0 |
| Game: axe | yes | 55 | 63.9 | 0.0 | 63.9 | 63.9 | 32.8 | 13.5 |
| Theme: hoard | yes | 19 | 63.5 | 3.6 | 60.0 | 60.0 | 46.6 | 19.5 |
| Game: pinball | yes | 55 | 54.9 | 0.0 | 54.9 | 54.9 | 37.1 | 0.0 |
| Game: finger | yes | 55 | 51.4 | 0.3 | 51.1 | 51.1 | 51.0 | 0.0 |
| Game: pool | yes | 55 | 47.4 | 5.5 | 41.9 | 41.9 | 13.6 | 0.0 |
| Game: shuffle | yes | 55 | 46.4 | 0.0 | 46.4 | 46.4 | 41.4 | 0.0 |
| Game: curling | yes | 55 | 45.9 | 0.0 | 45.9 | 45.9 | 41.3 | 0.0 |
| Game: namesong | yes | 55 | 44.2 | 1.2 | 43.0 | 43.0 | 18.7 | 0.0 |
| Game: tug | yes | 55 | 39.0 | 0.0 | 39.0 | 39.0 | 39.0 | 0.0 |
| Game: tennis | yes | 55 | 31.0 | 0.0 | 31.0 | 31.0 | 31.0 | 0.0 |
| Game: boxing | yes | 55 | 29.0 | 0.0 | 29.0 | 29.0 | 11.6 | 0.0 |

"Never drawn" is memory of textures that lay on the card but were in none of the pictures looked at. It is not part of "Could go".

## Lantern Lane and Crown Street

1819 MB, 29.4 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| brick.webp and 8 more, one stack | 2048x2048 x9 | 201 | over 8192 | 5470 | as it is | 2K |  | as it is | even larger would show |
| brick-n.webp and 8 more, one stack | 2048x2048 x9 | 201 | over 8192 | 5470 | as it is | 2K |  | as it is | even larger would show |
| street-light1.webp | 4096x6293 | 103 | over 25172 | over 25172 | as it is | 4K+ |  | as it is | even larger would show |
| street-light0.webp | 4096x6293 | 103 | over 25172 | over 25172 | as it is | 4K+ |  | as it is | even larger would show |
| street-light2.webp | 4096x6293 | 103 | over 25172 | over 25172 | as it is | 4K+ |  | as it is | even larger would show |
| pics.webp | 4096x4096 | 89.5 | over 16384 | over 16384 | as it is | 4K |  | as it is | even larger would show |
| light0.webp | 4096x3546 | 58.1 | over 16384 | over 16384 | as it is | 4K |  | as it is | even larger would show |
| light1.webp | 4096x3546 | 58.1 | over 16384 | over 16384 | as it is | 4K |  | as it is | even larger would show |
| light2.webp | 4096x3546 | 58.1 | over 16384 | over 16384 | as it is | 4K |  | as it is | even larger would show |
| street-pics.webp | 4096x2048 | 44.7 | 9808 | 9808 | as it is | 4K |  | as it is | even larger would show |
| street-round.webp | 1024x512 x14 | 39.1 | 504 | 504 | 512x256 | 512 | 29.4 | 256x128 | never seen larger |
| people-keeper-head.webp | 2048x2048 | 22.4 | 338 | 338 | as it is | 2K |  | as it is | photographed people: stays |
| people-tom-head.webp | 2048x2048 | 22.4 | 726 | 176 | as it is | 2K |  | as it is | photographed people: stays |
| people-iris-head.webp | 2048x2048 | 22.4 | 495 | 176 | as it is | 2K |  | as it is | photographed people: stays |
| people-otto-head.webp | 2048x2048 | 22.4 | 954 | 616 | as it is | 2K |  | as it is | photographed people: stays |
| people-sol-head.webp | 2048x2048 | 22.4 | 320 | 320 | as it is | 2K |  | as it is | photographed people: stays |
| people-nell-head.webp | 2048x2048 | 22.4 | 1187 | 1187 | as it is | 2K |  | as it is | photographed people: stays |
| people-gus-head.webp | 2048x2048 | 22.4 | 1476 | 1476 | as it is | 2K |  | as it is | photographed people: stays |
| people-abel-head.webp | 2048x2048 | 22.4 | 91 | 73 | as it is | 2K |  | as it is | photographed people: stays |
| people-june-head.webp | 2048x2048 | 22.4 | not reached |  | as it is | 2K |  | as it is | photographed people: stays |
| people-baker-head.webp | 2048x2048 | 22.4 | 120 | 120 | as it is | 2K |  | as it is | photographed people: stays |
| people-cook-head.webp | 2048x2048 | 22.4 | 244 | 244 | as it is | 2K |  | as it is | photographed people: stays |
| people-eater-head.webp | 2048x2048 | 22.4 | 523 | 523 | as it is | 2K |  | as it is | photographed people: stays |
| people-friend-head.webp | 2048x2048 | 22.4 | 553 | 553 | as it is | 2K |  | as it is | photographed people: stays |
| people-reader-head.webp | 2048x2048 | 22.4 | 73 | 47 | as it is | 2K |  | as it is | photographed people: stays |
| people-florist-head.webp | 2048x2048 | 22.4 | 495 | 495 | as it is | 2K |  | as it is | photographed people: stays |
| people-waits-head.webp | 2048x2048 | 22.4 | 855 | 855 | as it is | 2K |  | as it is | photographed people: stays |
| people-driver-head.webp | 2048x2048 | 22.4 | 357 | 166 | as it is | 2K |  | as it is | photographed people: stays |
| setts-h.webp and 1 more, one stack | 1024x1024 x2 | 11.2 | over 4096 | over 4096 | as it is | 1K |  | as it is | even larger would show |
| round.webp | 512x256 x14 | 9.8 | over 2048 | over 2048 | as it is | 512 |  | as it is | even larger would show |
| grime.webp | 1024x1024 | 5.6 | over 4096 | over 4096 | as it is | 1K |  | as it is | even larger would show |
| people-keeper-head-n.webp | 1024x1024 | 5.6 | 325 | 325 | as it is | 1K |  | as it is | photographed people: stays |
| people-keeper-body.webp | 1024x1024 | 5.6 | 1500 | 1500 | as it is | 1K |  | as it is | photographed people: stays |
| people-keeper-body-n.webp | 1024x1024 | 5.6 | 1500 | 1500 | as it is | 1K |  | as it is | photographed people: stays |
| people-keeper-hair.webp | 1024x1024 | 5.6 | 179 | 179 | as it is | 1K |  | as it is | photographed people: stays |
| people-tom-head-n.webp | 1024x1024 | 5.6 | 699 | 179 | as it is | 1K |  | as it is | photographed people: stays |
| people-tom-body.webp | 1024x1024 | 5.6 | 2590 | 970 | as it is | 1K |  | as it is | photographed people: stays |
| people-tom-body-n.webp | 1024x1024 | 5.6 | 2590 | 970 | as it is | 1K |  | as it is | photographed people: stays |
| people-iris-head-n.webp | 1024x1024 | 5.6 | 477 | 179 | as it is | 1K |  | as it is | photographed people: stays |
| people-iris-body.webp | 1024x1024 | 5.6 | 1500 | 662 | as it is | 1K |  | as it is | photographed people: stays |
| people-iris-body-n.webp | 1024x1024 | 5.6 | 1500 | 662 | as it is | 1K |  | as it is | photographed people: stays |
| people-iris-hair.webp | 1024x1024 | 5.6 | 210 | 152 | as it is | 1K |  | as it is | photographed people: stays |
| people-otto-body.webp | 1024x1024 | 5.6 | 1767 | 1421 | as it is | 1K |  | as it is | photographed people: stays |
| people-otto-head-n.webp | 1024x1024 | 5.6 | 970 | 627 | as it is | 1K |  | as it is | photographed people: stays |
| people-otto-body-n.webp | 1024x1024 | 5.6 | 1767 | 1421 | as it is | 1K |  | as it is | photographed people: stays |
| people-sol-head-n.webp | 1024x1024 | 5.6 | 325 | 325 | as it is | 1K |  | as it is | photographed people: stays |
| people-otto-hair.webp | 1024x1024 | 5.6 | 292 | 179 | as it is | 1K |  | as it is | photographed people: stays |
| people-sol-body.webp | 1024x1024 | 5.6 | 1274 | 869 | as it is | 1K |  | as it is | photographed people: stays |
| people-sol-body-n.webp | 1024x1024 | 5.6 | 1274 | 869 | as it is | 1K |  | as it is | photographed people: stays |
| people-nell-head-n.webp | 1024x1024 | 5.6 | 1142 | 1142 | as it is | 1K |  | as it is | photographed people: stays |
| people-nell-body.webp | 1024x1024 | 5.6 | 3794 | 3794 | as it is | 1K |  | as it is | photographed people: stays |
| people-nell-body-n.webp | 1024x1024 | 5.6 | 3794 | 3794 | as it is | 1K |  | as it is | photographed people: stays |
| people-nell-hair.webp | 1024x1024 | 5.6 | 532 | 532 | as it is | 1K |  | as it is | photographed people: stays |
| people-gus-head-n.webp | 1024x1024 | 5.6 | 1421 | 1421 | as it is | 1K |  | as it is | photographed people: stays |
| people-gus-body.webp | 1024x1024 | 5.6 | over 4096 | over 4096 | as it is | 1K |  | as it is | photographed people: stays |
| people-gus-body-n.webp | 1024x1024 | 5.6 | over 4096 | over 4096 | as it is | 1K |  | as it is | photographed people: stays |
| people-abel-head-n.webp | 1024x1024 | 5.6 | 93 | 75 | as it is | 1K |  | as it is | photographed people: stays |
| people-abel-body.webp | 1024x1024 | 5.6 | 428 | 325 | as it is | 1K |  | as it is | photographed people: stays |
| people-abel-body-n.webp | 1024x1024 | 5.6 | 428 | 325 | as it is | 1K |  | as it is | photographed people: stays |
| people-june-head-n.webp | 1024x1024 | 5.6 | not reached |  | as it is | 1K |  | as it is | photographed people: stays |
| people-abel-hair.webp | 1024x1024 | 5.6 | 51 |  | as it is | 1K |  | as it is | photographed people: stays |
| people-june-body.webp | 1024x1024 | 5.6 | not reached |  | as it is | 1K |  | as it is | photographed people: stays |
| people-june-body-n.webp | 1024x1024 | 5.6 | not reached |  | as it is | 1K |  | as it is | photographed people: stays |
| people-june-hair.webp | 1024x1024 | 5.6 | not reached |  | as it is | 1K |  | as it is | photographed people: stays |
| race-fx.webp | 1024x1024 | 5.6 | over 4096 | over 4096 | as it is | 1K |  | as it is | even larger would show |
| people-baker-head-n.webp | 1024x1024 | 5.6 | 122 | 122 | as it is | 1K |  | as it is | photographed people: stays |
| people-baker-body.webp | 1024x1024 | 5.6 | 428 | 428 | as it is | 1K |  | as it is | photographed people: stays |
| people-baker-body-n.webp | 1024x1024 | 5.6 | 428 | 428 | as it is | 1K |  | as it is | photographed people: stays |
| people-cook-head-n.webp | 1024x1024 | 5.6 | 248 | 248 | as it is | 1K |  | as it is | photographed people: stays |
| people-cook-body-n.webp | 1024x1024 | 5.6 | 562 | 562 | as it is | 1K |  | as it is | photographed people: stays |
| people-cook-body.webp | 1024x1024 | 5.6 | 562 | 562 | as it is | 1K |  | as it is | photographed people: stays |
| people-cook-hair.webp | 1024x1024 | 5.6 | 103 | 103 | as it is | 1K |  | as it is | photographed people: stays |
| people-eater-head-n.webp | 1024x1024 | 5.6 | 532 | 532 | as it is | 1K |  | as it is | photographed people: stays |
| people-eater-body.webp | 1024x1024 | 5.6 | 3402 | 3402 | as it is | 1K |  | as it is | photographed people: stays |
| people-eater-body-n.webp | 1024x1024 | 5.6 | 3402 | 3402 | as it is | 1K |  | as it is | photographed people: stays |
| people-eater-hair.webp | 1024x1024 | 5.6 | 109 | 109 | as it is | 1K |  | as it is | photographed people: stays |
| people-friend-head-n.webp | 1024x1024 | 5.6 | 532 | 532 | as it is | 1K |  | as it is | photographed people: stays |
| people-friend-body.webp | 1024x1024 | 5.6 | 3402 | 3402 | as it is | 1K |  | as it is | photographed people: stays |
| people-friend-hair.webp | 1024x1024 | 5.6 | 235 | 235 | as it is | 1K |  | as it is | photographed people: stays |
| people-friend-body-n.webp | 1024x1024 | 5.6 | 3402 | 3402 | as it is | 1K |  | as it is | photographed people: stays |
| people-reader-head-n.webp | 1024x1024 | 5.6 | 71 | 48 | as it is | 1K |  | as it is | photographed people: stays |
| people-reader-body.webp | 1024x1024 | 5.6 | 199 | 152 | as it is | 1K |  | as it is | photographed people: stays |
| people-reader-body-n.webp | 1024x1024 | 5.6 | 199 | 152 | as it is | 1K |  | as it is | photographed people: stays |
| people-florist-body.webp | 1024x1024 | 5.6 | 1345 | 1345 | as it is | 1K |  | as it is | photographed people: stays |
| people-florist-head-n.webp | 1024x1024 | 5.6 | 504 | 504 | as it is | 1K |  | as it is | photographed people: stays |
| people-florist-body-n.webp | 1024x1024 | 5.6 | 1345 | 1345 | as it is | 1K |  | as it is | photographed people: stays |
| people-florist-hair.webp | 1024x1024 | 5.6 | 115 | 115 | as it is | 1K |  | as it is | photographed people: stays |
| people-waits-head-n.webp | 1024x1024 | 5.6 | 869 | 869 | as it is | 1K |  | as it is | photographed people: stays |
| people-waits-body.webp | 1024x1024 | 5.6 | 2735 | 2735 | as it is | 1K |  | as it is | photographed people: stays |
| people-waits-body-n.webp | 1024x1024 | 5.6 | 2735 | 2735 | as it is | 1K |  | as it is | photographed people: stays |
| people-waits-hair.webp | 1024x1024 | 5.6 | 262 | 262 | as it is | 1K |  | as it is | photographed people: stays |
| people-driver-head-n.webp | 1024x1024 | 5.6 | 363 | 169 | as it is | 1K |  | as it is | photographed people: stays |
| people-driver-body.webp | 1024x1024 | 5.6 | 593 | 344 | as it is | 1K |  | as it is | photographed people: stays |
| people-driver-body-n.webp | 1024x1024 | 5.6 | 593 | 344 | as it is | 1K |  | as it is | photographed people: stays |

## Game: race

905 MB, 38.4 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| race-x-room-0.webp and 30 more, one stack | 1536x640 x31 | 163 | 2251 | 2251 | as it is | 1K |  | 768x320 | its sharpest layer needs it; 1 layers never seen; in a stack of their own could be: race-x-room-0 384x160, race-x-room-1 384x160, race-x-room-2 384x160, race-x-room-3 768x320, race-x-room-4 384x160, race-x-room-5 384x160 and 10 more |
| race-x-round.webp | 768x192 x163 | 128 | over 3072 | over 3072 | as it is | 512 |  | as it is | even larger would show |
| race-x-crowd.webp | 4096x3840 | 83.9 | 5381 | 5381 | as it is | 4K |  | 2048x1920 | just right |
| race-pf-walkup.webp and 7 more, one stack | 2048x512 x8 | 44.7 | over 8192 | over 8192 | as it is | 2K |  | as it is | even larger would show; 1 layers never seen |
| race-x-shelf-0.webp and 7 more, one stack | 2048x512 x8 | 44.7 | 726 | 726 | 1024x256 | 1K | 33.6 | 256x64 | never seen larger; 1 layers never seen; in a stack of their own could be: race-x-shelf-0 256x64, race-x-shelf-1 512x128, race-x-shelf-4 256x64, race-x-shelf-7 512x128 |
| race-signs.webp | 2048x4096 | 44.7 | 6694 | 6694 | as it is | 4K |  | as it is | even larger would show |
| race-sky.webp | 4096x2048 | 44.7 | over 16384 | over 16384 | as it is | 4K |  | as it is | even larger would show |
| race-x-bits.webp | 512x512 x32 | 44.7 | 390 | 390 | as it is | 512 |  | 128x128 | just right |
| race-round.webp | 256x128 x163 | 28.5 | 165 | 165 | as it is | 512 |  | 64x32 | just right |
| race-ph-walkup.webp and 1 more, one stack | 1024x2048 x2 | 22.4 | over 8192 | over 8192 | as it is | 2K |  | as it is | even larger would show |
| race-light.webp | 2048x2048 | 22.4 | over 8192 | over 8192 | as it is | 2K |  | as it is | even larger would show |
| race-x-homes.webp | 2048x2048 | 22.4 | 6804 | 6804 | as it is | 2K |  | as it is | even larger would show |
| race-shop-floor.webp | 2048x2048 | 22.4 | over 8192 | over 8192 | as it is | 2K |  | as it is | even larger would show |
| race-shop-tiles.webp | 1024x1024 x4 | 22.4 | 3221 | 3221 | as it is | 1K |  | as it is | even larger would show |
| race-shop-bumps.webp | 1024x1024 x4 | 22.4 | 3221 | 3221 | as it is | 1K |  | as it is | even larger would show |
| race-crowd.webp | 2048x1920 | 21.0 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| race-tiles.webp | 512x512 x12 | 16.8 | over 2048 | over 2048 | as it is | 512 |  | as it is | even larger would show |
| race-bumps.webp | 512x512 x12 | 16.8 | over 2048 | over 2048 | as it is | 512 |  | as it is | even larger would show |
| race-fronts.webp | 2048x1024 | 11.2 | over 8192 | over 8192 | as it is | 2K |  | as it is | even larger would show |
| race-rooms.webp | 384x160 x32 | 10.5 | over 1536 | over 1536 | as it is | 512 |  | as it is | even larger would show |
| made in gl3d.js:248 (painted by code) | 1536x1088 | 8.9 | 1169 | 1169 | as it is | 1K |  | 384x272 | just right |
| race-shop-l0.webp | 1536x832 | 6.8 | over 6144 | over 6144 | as it is | 1K |  | as it is | even larger would show |
| race-shop-l1.webp | 1536x832 | 6.8 | over 6144 | over 6144 | as it is | 1K |  | as it is | even larger would show |
| race-shop-l2.webp | 1536x832 | 6.8 | over 6144 | over 6144 | as it is | 1K |  | as it is | even larger would show |
| race-asphalt.webp | 1024x1024 | 5.6 | over 4096 | over 4096 | as it is | 1K |  | as it is | even larger would show |
| race-fx.webp | 1024x1024 | 5.6 | over 4096 | over 4096 | as it is | 1K |  | as it is | even larger would show |
| race-asphaltn.webp | 1024x1024 | 5.6 | 2735 | 2735 | as it is | 1K |  | as it is | even larger would show |
| made in gl3d.js:248 (painted by code) ×11 | 256x336 | 5.0 | not reached |  | as it is | 512 |  | as it is | loaded, never drawn |
| race-shop-round.webp | 512x256 x6 | 4.2 | 172 | 172 | 256x128 | 512 | 3.1 | 64x32 | never seen larger |
| race-homes.webp | 1024x768 | 4.2 | not reached |  | as it is | 1K |  | as it is | loaded, never drawn |
| race-under.webp | 1536x256 | 2.1 | over 6144 | over 6144 | as it is | 1K |  | as it is | even larger would show |
| made in gl3d.js:248 (painted by code) ×2 | 256x336 | 0.9 | 81 | 81 | 64x84 | 512 | 0.9 | 32x42 | never seen larger |
| 10 small ones (see sizes.csv) | | 4.8 | | | | | 0.9 | | |

## The painted town

625 MB, 0.5 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| town/folk.webp | 4096x1536 | 33.6 | not reached |  | as it is | 4K |  | as it is | loaded, never drawn |
| town/folk.webp | 4096x1536 | 33.6 | not reached |  | as it is | 4K |  | as it is | loaded, never drawn |
| town/1-town.webp | 2688x1512 | 21.7 | over 10752 | over 10752 | as it is | 2K |  | as it is | read number by number: stays |
| town/1-town-c.webp | 2688x1512 | 21.7 | over 10752 | over 10752 | as it is | 2K |  | as it is | even larger would show |
| town/near-downtown.webp | 2688x1512 | 21.7 | over 10752 | over 10752 | as it is | 2K |  | as it is | even larger would show |
| town/near-downtown-c.webp | 2688x1512 | 21.7 | over 10752 | over 10752 | as it is | 2K |  | as it is | even larger would show |
| town/near-downtown-b.webp | 2688x1512 | 21.7 | over 10752 | over 10752 | as it is | 2K |  | as it is | even larger would show |
| town/near-oldtown.webp | 2688x1512 | 21.7 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| town/near-oldtown-c.webp | 2688x1512 | 21.7 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| town/near-oldtown-b.webp | 2688x1512 | 21.7 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| town/6-sea.webp | 2430x1512 | 19.6 | over 9720 | over 9720 | as it is | 2K |  | as it is | even larger would show |
| town/6-sea-c.webp | 2430x1512 | 19.6 | over 9720 | over 9720 | as it is | 2K |  | as it is | even larger would show |
| town/3-woods.webp | 2406x1512 | 19.4 | over 9624 | over 9624 | as it is | 2K |  | as it is | even larger would show |
| town/3-woods-c.webp | 2406x1512 | 19.4 | over 9624 | over 9624 | as it is | 2K |  | as it is | even larger would show |
| town/2a-sports.webp | 2298x1512 | 18.5 | over 9192 | over 9192 | as it is | 2K |  | as it is | even larger would show |
| town/2a-sports-c.webp | 2298x1512 | 18.5 | over 9192 | over 9192 | as it is | 2K |  | as it is | even larger would show |
| town/2-river.webp | 2137x1512 | 17.2 | over 8548 | over 8548 | as it is | 2K |  | as it is | even larger would show |
| town/2-river-c.webp | 2137x1512 | 17.2 | over 8548 | over 8548 | as it is | 2K |  | as it is | even larger would show |
| town/4-mountain.webp | 2036x1512 | 16.4 | over 8144 | over 8144 | as it is | 2K |  | as it is | even larger would show |
| town/4-mountain-c.webp | 2036x1512 | 16.4 | over 8144 | over 8144 | as it is | 2K |  | as it is | even larger would show |
| town/7-coast.webp | 1966x1512 | 15.9 | over 7864 | over 7864 | as it is | 2K |  | as it is | even larger would show |
| town/7-coast-c.webp | 1966x1512 | 15.9 | over 7864 | over 7864 | as it is | 2K |  | as it is | even larger would show |
| made from town/1-town.webp + town/2a-sports.webp + town/7-coast.webp (made on the card) | 2048x1024 | 8.4 | over 8192 | over 8192 | as it is | 2K |  | as it is | even larger would show |
| made in signs.js:100 (painted by code) | 1773x688 | 6.5 | 1872 | 1872 | as it is | 2K |  | 886x344 | seen only for a moment: look again |
| made in signs.js:100 (painted by code) | 2232x528 | 6.3 | 2629 | 2629 | as it is | 2K |  | 1116x264 | just right |
| town/1-town-m.webp | 1344x756 | 5.4 | over 5376 | over 5376 | as it is | 1K |  | as it is | even larger would show |
| town/1-town-b.webp | 1344x756 | 5.4 | over 5376 | over 5376 | as it is | 1K |  | as it is | even larger would show |
| town/near-downtown-m.webp | 1344x756 | 5.4 | over 5376 | over 5376 | as it is | 1K |  | as it is | even larger would show |
| town/near-oldtown-m.webp | 1344x756 | 5.4 | not reached |  | as it is | 1K |  | as it is | loaded, never drawn |
| town/6-sea-m.webp | 1215x756 | 4.9 | over 4860 | over 4860 | as it is | 1K |  | as it is | even larger would show |
| town/6-sea-b.webp | 1215x756 | 4.9 | over 4860 | over 4860 | as it is | 1K |  | as it is | even larger would show |
| town/3-woods-m.webp | 1203x756 | 4.8 | over 4812 | over 4812 | as it is | 1K |  | as it is | even larger would show |
| town/3-woods-b.webp | 1203x756 | 4.8 | over 4812 | over 4812 | as it is | 1K |  | as it is | even larger would show |
| town/2a-sports-m.webp | 1149x756 | 4.6 | over 4596 | over 4596 | as it is | 1K |  | as it is | even larger would show |
| town/2a-sports-b.webp | 1149x756 | 4.6 | over 4596 | over 4596 | as it is | 1K |  | as it is | even larger would show |
| town/2-river-m.webp | 1068x756 | 4.3 | over 4272 | over 4272 | as it is | 1K |  | as it is | even larger would show |
| town/2-river-b.webp | 1068x756 | 4.3 | over 4272 | over 4272 | as it is | 1K |  | as it is | even larger would show |
| made in signs.js:100 (painted by code) | 1664x484 | 4.3 | 1960 | 1960 | as it is | 2K |  | 832x242 | seen only for a moment: look again |
| town/4-mountain-m.webp | 1018x756 | 4.1 | over 4072 | over 4072 | as it is | 1K |  | as it is | even larger would show |
| town/4-mountain-b.webp | 1018x756 | 4.1 | over 4072 | over 4072 | as it is | 1K |  | as it is | even larger would show |
| made in signs.js:100 (painted by code) | 1344x756 | 4.1 | over 5376 | over 5376 | as it is | 1K |  | as it is | seen only for a moment: look again |
| town/7-coast-m.webp | 983x756 | 4.0 | over 3932 | over 3932 | as it is | 1K |  | as it is | even larger would show |
| town/7-coast-b.webp | 983x756 | 4.0 | over 3932 | over 3932 | as it is | 1K |  | as it is | even larger would show |
| made in signs.js:100 (painted by code) | 1215x756 | 3.7 | over 4860 | over 4860 | as it is | 1K |  | as it is | seen only for a moment: look again |
| made in signs.js:100 (painted by code) | 1203x756 | 3.6 | over 4812 | over 4812 | as it is | 1K |  | as it is | seen only for a moment: look again |
| made in signs.js:100 (painted by code) | 1149x756 | 3.5 | over 4596 | over 4596 | as it is | 1K |  | as it is | even larger would show |
| made in signs.js:100 (painted by code) | 618x994 | 3.3 | over 3976 | over 3976 | as it is | 1K |  | as it is | seen only for a moment: look again |
| made in signs.js:100 (painted by code) | 1068x756 | 3.2 | over 4272 | over 4272 | as it is | 1K |  | as it is | seen only for a moment: look again |
| made in signs.js:100 (painted by code) | 1018x756 | 3.1 | over 4072 | over 4072 | as it is | 1K |  | as it is | seen only for a moment: look again |
| made in signs.js:100 (painted by code) | 983x756 | 3.0 | over 3932 | over 3932 | as it is | 1K |  | as it is | even larger would show |
| made in signs.js:100 (painted by code) | 1473x344 | 2.7 | 1321 | 1321 | as it is | 1K |  | 736x172 | seen only for a moment: look again |
| town/2a-sports-front.webp | 908x540 | 2.6 | 1748 | 1748 | as it is | 1K |  | as it is | even larger would show |
| made in draw.js:212 (painted by code) ×2 | 660x340 | 2.4 | not reached |  | as it is | 512 |  | as it is | loaded, never drawn |
| made in signs.js:100 (painted by code) | 1000x540 | 2.2 | 2529 | 2529 | as it is | 1K |  | as it is | even larger would show |
| made in signs.js:100 (painted by code) | 892x524 | 1.9 | 2516 | 2516 | as it is | 1K |  | as it is | seen only for a moment: look again |
| made in signs.js:100 (painted by code) | 1169x276 | 1.7 | 2250 | 2250 | as it is | 1K |  | as it is | seen only for a moment: look again |
| made in draw.js:212 (painted by code) ×2 | 540x244 | 1.4 | not reached |  | as it is | 512 |  | as it is | loaded, never drawn |
| made in draw.js:156 (painted by code) | 672x378 | 1.4 | over 2688 | over 2688 | as it is | 512 |  | as it is | even larger would show |
| made in draw.js:156 (painted by code) | 608x378 | 1.2 | over 2432 | over 2432 | as it is | 512 |  | as it is | even larger would show |
| made in draw.js:156 (painted by code) | 602x378 | 1.2 | over 2408 | over 2408 | as it is | 512 |  | as it is | even larger would show |
| 60 small ones (see sizes.csv) | | 23.9 | | | | | 0.5 | | |

## Theme: west

384 MB, 17.1 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| made in rooms.js:15 (painted by code) ×5 | 2048x2048 | 105 | 4904 | 4904 | as it is | 2K |  | as it is | even larger would show |
| west-boards-n.webp | 2048x3072 | 33.6 | over 12288 | over 12288 | as it is | 2K |  | as it is | even larger would show |
| west-boards.webp | 2048x3072 | 33.6 | over 12288 | over 12288 | as it is | 2K |  | as it is | even larger would show |
| west-sky.webp | 6144x887 | 29.0 | 12490 | 12490 | as it is | 4K+ |  | as it is | even larger would show |
| west-land.webp | 8192x523 | 22.8 | 3613 | 3613 | 4096x261 | 4K | 17.1 | 2048x130 | never seen larger |
| west-win-c.webp | 2048x2048 | 22.4 | 3942 | 3942 | as it is | 2K |  | as it is | even larger would show |
| made in rooms.js:15 (painted by code) | 2048x2048 | 21.0 | 3347 | 3347 | as it is | 2K |  | as it is | seen only for a moment: look again |
| scenes/west.jpg | 2560x1428 | 19.5 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| west-ruts.webp | 3072x1024 | 16.8 | 9663 | 9663 | as it is | 2K |  | as it is | even larger would show |
| west-lamp-n.webp | 1536x1536 | 12.6 | 1048 | 1048 | as it is | 1K |  | 384x384 | just right |
| west-lamp-c.webp | 1536x1536 | 12.6 | 1048 | 1048 | as it is | 1K |  | 384x384 | just right |
| west-lamp-o.webp | 1536x1536 | 12.6 | 1048 | 1048 | as it is | 1K |  | 384x384 | just right |
| west-win-n.webp | 1536x1536 | 12.6 | 4103 | 4103 | as it is | 1K |  | as it is | even larger would show |
| west-far.webp | 2048x1024 | 11.2 | over 8192 | over 8192 | as it is | 2K |  | as it is | even larger would show |
| west-win-o.webp | 1024x1024 | 5.6 | 4008 | 4008 | as it is | 1K |  | as it is | even larger would show |
| west-dirt.webp | 1024x1024 | 5.6 | over 4096 | over 4096 | as it is | 1K |  | as it is | even larger would show |
| made in gl3d.js:248 (painted by code) | 768x960 | 3.9 | 2564 | 2564 | as it is | 1K |  | as it is | even larger would show |
| west-lamp-g.webp | 1024x512 | 2.8 | over 4096 | over 4096 | as it is | 1K |  | as it is | even larger would show |
| 3 small ones (see sizes.csv) | | 1.2 | | | | | 0.0 | | |

## Game: archery

355 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| archery-base.jpg | 3200x2133 | 36.4 | 6870 | 6870 | as it is | 4K |  | as it is | even larger would show |
| archery-glow.jpg | 3200x2133 | 36.4 | 6870 | 6870 | as it is | 4K |  | as it is | even larger would show |
| archery-walnut-e.webp | 3600x880 | 16.9 | 4729 | 4729 | as it is | 4K |  | 1800x440 | just right |
| archery-walnut-0.webp | 3600x880 | 16.9 | 4729 | 4729 | as it is | 4K |  | 1800x440 | just right |
| archery-walnut-1.webp | 3600x880 | 16.9 | 3600 | 3600 | as it is | 4K |  | 1800x440 | seen only for a moment: look again |
| archery-walnut-2.webp | 3600x880 | 16.9 | 3600 | 3600 | as it is | 4K |  | 1800x440 | seen only for a moment: look again |
| archery-walnut-3.webp | 3600x880 | 16.9 | not reached |  | as it is | 4K |  | as it is | loaded, never drawn |
| archery-walnut-4.webp | 3600x880 | 16.9 | 3600 | 3600 | as it is | 4K |  | 1800x440 | seen only for a moment: look again |
| archery-walnut-5.webp | 3600x880 | 16.9 | not reached |  | as it is | 4K |  | as it is | loaded, never drawn |
| archery-walnut-6.webp | 3600x880 | 16.9 | 3600 | 3600 | as it is | 4K |  | 1800x440 | seen only for a moment: look again |
| archery-walnut-7.webp | 3600x880 | 16.9 | not reached |  | as it is | 4K |  | as it is | loaded, never drawn |
| archery-walnut-8.webp | 3600x880 | 16.9 | not reached |  | as it is | 4K |  | as it is | loaded, never drawn |
| archery-walnut-9.webp | 3600x880 | 16.9 | 3600 | 3600 | as it is | 4K |  | 1800x440 | seen only for a moment: look again |
| archery-walnut-10.webp | 3600x880 | 16.9 | not reached |  | as it is | 4K |  | as it is | loaded, never drawn |
| archery-walnut-11.webp | 3600x880 | 16.9 | 3600 | 3600 | as it is | 4K |  | 1800x440 | just right |
| archery-near40.webp | 1800x1200 | 11.5 | not reached |  | as it is | 2K |  | as it is | on, but never seen |
| archery-mask.jpg | 1600x1067 | 9.1 | over 6400 | over 6400 | as it is | 2K |  | as it is | even larger would show |
| archery-near0.jpg | 1291x1290 | 8.9 | 2110 | 2110 | as it is | 1K |  | as it is | even larger would show |
| archery-near1.jpg | 1290x1291 | 8.9 | not reached |  | as it is | 1K |  | as it is | loaded, never drawn |
| archery-fire.webp | 1024x1536 | 8.4 | not reached |  | as it is | 1K |  | as it is | loaded, never drawn |
| archery-near3.jpg | 1348x915 | 6.6 | not reached |  | as it is | 1K |  | as it is | loaded, never drawn |
| archery-board.webp | 760x1189 | 4.8 | not reached |  | as it is | 1K |  | as it is | on, but never seen |
| archery-near2.jpg | 865x864 | 4.0 | not reached |  | as it is | 1K |  | as it is | loaded, never drawn |

## Game: ski

297 MB, 8.4 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| ski-trees.webp | 2048x2048 | 22.4 | 6804 | 6804 | as it is | 2K |  | as it is | even larger would show |
| ski-trees-n.webp | 2048x2048 | 22.4 | 6804 | 6804 | as it is | 2K |  | as it is | even larger would show |
| ski-man-n.webp | 2048x2048 | 22.4 | 5777 | 5777 | as it is | 2K |  | as it is | photographed people: stays |
| ski-man-1.webp | 2048x2048 | 22.4 | 3733 | 3733 | as it is | 2K |  | as it is | photographed people: stays |
| ski-man-2.webp | 2048x2048 | 22.4 | 5777 | 5777 | as it is | 2K |  | as it is | photographed people: stays |
| ski-man-3.webp | 2048x2048 | 22.4 | not reached |  | as it is | 2K |  | as it is | photographed people: stays |
| ski-man-4.webp | 2048x2048 | 22.4 | not reached |  | as it is | 2K |  | as it is | photographed people: stays |
| ski-man-5.webp | 2048x2048 | 22.4 | not reached |  | as it is | 2K |  | as it is | photographed people: stays |
| ski-man-6.webp | 2048x2048 | 22.4 | not reached |  | as it is | 2K |  | as it is | photographed people: stays |
| ski-cloth.webp | 2048x2048 | 22.4 | 1187 | 1187 | as it is | 2K |  | 512x512 | just right |
| ski-far1.webp | 4096x784 | 17.1 | not reached |  | as it is | 4K |  | as it is | loaded, never drawn |
| ski-m1.webp | 640x4096 | 14.0 | over 16384 | over 16384 | as it is | 4K |  | as it is | even larger would show |
| ski-sky1.webp | 2048x1024 | 11.2 | over 8192 | over 8192 | as it is | 2K |  | as it is | even larger would show |
| ski-gear.webp | 1024x2048 | 11.2 | 903 | 903 | 512x1024 | 1K | 8.4 | 256x512 | never seen larger |
| ski-view.webp | 2048x512 | 5.6 | over 8192 | over 8192 | as it is | 2K |  | as it is | even larger would show |
| ski-snow.webp | 1024x1024 | 5.6 | over 4096 | over 4096 | as it is | 1K |  | as it is | even larger would show |
| ski-spray.webp | 1024x1024 | 5.6 | over 4096 | over 4096 | as it is | 1K |  | as it is | even larger would show |
| ski-view-b.webp | 1024x256 | 1.4 | over 4096 | over 4096 | as it is | 1K |  | as it is | even larger would show |
| ski-twig.webp | 512x512 | 1.4 | not reached |  | as it is | 512 |  | as it is | loaded, never drawn |
| 1 small ones (see sizes.csv) | | 0.2 | | | | | 0.0 | | |

## Theme: lantern

282 MB, 4.2 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| made in rooms.js:15 (painted by code) ×4 | 2048x2048 | 83.9 | 4904 | 4904 | as it is | 2K |  | as it is | even larger would show |
| lantern-town.webp | 4096x2480 | 54.2 | 13608 | 13608 | as it is | 4K |  | as it is | even larger would show |
| lantern-kit-c.webp | 2048x2048 | 22.4 | 4904 | 4904 | as it is | 2K |  | as it is | even larger would show |
| lantern-c.webp | 2048x2048 | 22.4 | over 8192 | over 8192 | as it is | 2K |  | as it is | even larger would show |
| lantern-bridge.webp | 2048x2048 | 22.4 | over 8192 | over 8192 | as it is | 2K |  | as it is | even larger would show |
| made in rooms.js:15 (painted by code) | 2048x2048 | 21.0 | not reached |  | as it is | 2K |  | as it is | on, but never seen |
| scenes/lantern.jpg | 2560x1428 | 19.5 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| lantern-moon.webp | 2048x1240 | 13.5 | 6101 | 6101 | as it is | 2K |  | as it is | even larger would show |
| lantern-kit-l.webp | 1024x1024 | 5.6 | over 4096 | over 4096 | as it is | 1K |  | as it is | even larger would show |
| lantern-koi.webp | 1024x1024 | 5.6 | 428 | 428 | 512x512 | 512 | 4.2 | 256x256 | never seen larger |
| lantern-l.webp | 1024x1024 | 5.6 | over 4096 | over 4096 | as it is | 1K |  | as it is | even larger would show |
| lantern-life.webp | 1024x1024 | 5.6 | 2198 | 2198 | as it is | 1K |  | as it is | even larger would show |
| 2 small ones (see sizes.csv) | | 0.1 | | | | | 0.0 | | |

## Theme: wizard

251 MB, 0.7 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| wizard-room-far.webp | 3200x1712 | 29.2 | 6870 | 6870 | as it is | 4K |  | as it is | even larger would show |
| wizard-room-moon.webp | 3200x1712 | 29.2 | 6870 | 6870 | as it is | 4K |  | as it is | even larger would show |
| wizard-room-desk.webp | 3200x1712 | 29.2 | 6870 | 6870 | as it is | 4K |  | as it is | even larger would show |
| wizard-room-key.webp | 3200x1712 | 29.2 | 6870 | 6870 | as it is | 4K |  | as it is | even larger would show |
| made in rooms.js:15 (painted by code) | 2048x2048 | 21.0 | 3942 | 3942 | as it is | 2K |  | as it is | even larger would show |
| scenes/wizard.jpg | 2560x1428 | 19.5 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| made in wizard.js:331 (painted by code) | 2304x1070 | 13.1 | 2433 | 2433 | as it is | 2K |  | 1152x535 | just right |
| wizard-oak.webp | 2048x1024 | 11.2 | 3001 | 3001 | as it is | 2K |  | 1024x512 | even larger would show |
| wizard-oakn.webp | 2048x1024 | 11.2 | 3001 | 3001 | as it is | 2K |  | 1024x512 | even larger would show |
| wizard-desk-key.webp | 1600x1027 | 8.8 | 5316 | 5316 | as it is | 2K |  | as it is | even larger would show |
| wizard-desk-desk.webp | 1600x1027 | 8.8 | 5316 | 5316 | as it is | 2K |  | as it is | even larger would show |
| wizard-desk-far.webp | 1600x1027 | 8.8 | 5316 | 5316 | as it is | 2K |  | as it is | even larger would show |
| wizard-desk-moon.webp | 1600x1027 | 8.8 | 5316 | 5316 | as it is | 2K |  | as it is | even larger would show |
| wizard-room-fire.webp | 1600x856 | 7.3 | over 6400 | over 6400 | as it is | 2K |  | as it is | even larger would show |
| wizard-room-ring.webp | 1600x856 | 7.3 | over 6400 | over 6400 | as it is | 2K |  | as it is | even larger would show |
| made in wizard.js:596 (painted by code) | 1280x512 | 3.5 | not reached |  | as it is | 1K |  | as it is | on, but never seen |
| wizard-desk-fire.webp | 800x513 | 2.2 | over 3200 | over 3200 | as it is | 1K |  | as it is | even larger would show |
| wizard-desk-ring.webp | 800x513 | 2.2 | over 3200 | over 3200 | as it is | 1K |  | as it is | even larger would show |
| 2 small ones (see sizes.csv) | | 1.0 | | | | | 0.7 | | |

## Game: horseshoes

233 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| horseshoes-booth-base.jpg | 3600x4050 | 77.8 | not reached |  | as it is | 4K |  | as it is | loaded, never drawn |
| horseshoes-booth-glow.jpg | 3600x4050 | 77.8 | not reached |  | as it is | 4K |  | as it is | loaded, never drawn |
| horseshoes-base.jpg | 3000x2077 | 33.2 | 2547 | 2547 | as it is | 2K |  | 1500x1038 | just right |
| horseshoes-glow.jpg | 3000x2077 | 33.2 | 2547 | 2547 | as it is | 2K |  | 1500x1038 | just right |
| horseshoes-near.jpg | 1873x1088 | 10.9 | 1085 | 1085 | as it is | 2K |  | 468x272 | just right |

## Theme: storm

219 MB, 19.2 MB could go. The laptop has a newer version of this one (tornado, truck): may be out of date.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| storm-far.webp | 6144x1536 | 50.3 | 3371 | 3371 | as it is | 4K+ |  | 1536x384 | just right |
| storm-tiles.webp | 2560x2560 | 35.0 | over 10240 | over 10240 | as it is | 2K |  | as it is | even larger would show |
| made from storm-cab.webp (made on the card) | 3200x1786 | 30.5 | 4204 | 4204 | as it is | 4K |  | 1600x893 | just right |
| storm-near.webp | 4096x1024 | 22.4 | 3477 | 3477 | as it is | 4K |  | 2048x512 | just right |
| storm-far-land.webp | 2048x2048 | 22.4 | 2048 | 2048 | as it is | 2K |  | 1024x1024 | just right |
| scenes/storm.jpg | 2560x1429 | 19.5 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| made from storm-bits.webp (made on the card) | 1024x1024 | 5.6 | 1971 | 1971 | as it is | 1K |  | as it is | even larger would show |
| storm-tufts.webp | 1024x1024 | 5.6 | 115 | 115 | 128x128 | 512 | 5.5 | 64x64 | never seen larger |
| made in storm.js:394 (painted by code) | 1024x1024 | 5.6 | 222 | 222 | 256x256 | 512 | 5.2 | 128x128 | never seen larger |
| made in storm-vesper.js:112 (painted by code) | 1024x1024 | 5.6 | 88 | 88 | 128x128 | 512 | 5.5 | 32x32 | never seen larger |
| made from storm-cabflash.webp (made on the card) | 1200x670 | 4.3 | 3385 | 3385 | as it is | 1K |  | as it is | even larger would show |
| made in storm.js:285 | 900x502 | 2.4 | not reached |  | as it is | 1K |  | as it is | on, but never seen |
| made in storm.js:285 (painted by code) ×5 | 300x300 | 2.4 | 894 | 894 | as it is | 512 |  | as it is | even larger would show |
| storm-far-trees.webp | 1024x288 | 1.6 | 60 | 60 | 64x18 | 512 | 1.6 | 32x9 | never seen larger |
| storm-flash.webp | 1024x256 | 1.4 | 2590 | 2590 | as it is | 1K |  | as it is | even larger would show |
| storm-noise.webp | 512x512 | 1.4 | over 2048 | over 2048 | as it is | 512 |  | as it is | read number by number: stays |
| storm-leaves.webp | 512x512 | 1.4 | 17 | 17 | solid color | solid color | 1.4 | 8x8 | never seen larger |
| made from storm-hood.webp (made on the card) | 1600x160 | 1.4 | 1515 | 1515 | as it is | 2K |  | 800x80 | just right |
| 9 small ones (see sizes.csv) | | 0.1 | | | | | 0.0 | | |

## Theme: forge

207 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| made from forge-hammer.webp (made on the card) | 3040x1800 | 29.2 | 5852 | 5852 | as it is | 2K |  | as it is | even larger would show |
| forge-flames.webp | 3096x1696 | 28.0 | over 12384 | over 12384 | as it is | 4K |  | as it is | even larger would show |
| made in rooms.js:15 (painted by code) | 2048x2048 | 21.0 | 4904 | 4904 | as it is | 2K |  | as it is | even larger would show |
| scenes/forge.jpg | 2560x1428 | 19.5 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| forge-fire.webp | 2400x1340 | 17.2 | 3153 | 3153 | as it is | 2K |  | 1200x670 | just right |
| forge-cold.webp | 2400x1340 | 17.2 | 3153 | 3153 | as it is | 2K |  | 1200x670 | just right |
| forge-bar.webp | 2400x1340 | 17.2 | 3153 | 3153 | as it is | 2K |  | 1200x670 | just right |
| forge-mask.webp | 2400x1340 | 17.2 | 3330 | 3330 | as it is | 2K |  | 1200x670 | just right |
| forge-bed.webp | 2400x1340 | 17.2 | 3330 | 3330 | as it is | 2K |  | 1200x670 | just right |
| made from forge-bellows.webp (made on the card) | 2760x772 | 11.4 | 4044 | 4044 | as it is | 2K |  | 1380x386 | even larger would show |
| forge-hall.webp | 2400x570 | 7.3 | 3330 | 3330 | as it is | 2K |  | 1200x285 | just right |
| made from forge-wheel.webp (made on the card) | 640x640 | 2.2 | 461 | 461 | as it is | 512 |  | 160x160 | just right |
| made from forge-gear.webp (made on the card) | 640x640 | 2.2 | 414 | 414 | as it is | 512 |  | 160x160 | just right |
| 10 small ones (see sizes.csv) | | 0.9 | | | | | 0.0 | | |

## Theme: arena

191 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| made from arena-people-0.webp + arena-people-a.webp + arena-people-1.webp (made on the card) | 512x512 x60 | 83.9 | 2004 | 2004 | as it is | 512 |  | as it is | even larger would show |
| made from arena-bg.webp (made on the card) | 3840x1600 | 32.8 | 3840 | 3840 | as it is | 4K |  | 1920x800 | just right |
| made from arena-crowd.webp (made on the card) | 2604x1720 | 23.9 | 4030 | 4030 | as it is | 2K |  | as it is | even larger would show |
| made in rooms.js:15 (painted by code) | 2048x2048 | 21.0 | 4397 | 4397 | as it is | 2K |  | as it is | even larger would show |
| scenes/arena.jpg | 2560x1428 | 19.5 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| made from arena-hues.webp (made on the card) | 1302x860 | 6.0 | 3878 | 3878 | as it is | 1K |  | as it is | even larger would show |
| made from arena-bghue.webp (made on the card) | 1280x534 | 3.6 | 3813 | 3813 | as it is | 1K |  | as it is | even larger would show |
| 9 small ones (see sizes.csv) | | 0.2 | | | | | 0.0 | | |

## Theme: pirate

190 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| pirate-lamp.webp | 2048x2048 | 22.4 | over 8192 | over 8192 | as it is | 2K |  | as it is | even larger would show |
| pirate-things.webp | 2048x2048 | 22.4 | 4397 | 4397 | as it is | 2K |  | as it is | even larger would show |
| pirate-sea.webp | 2048x2048 | 22.4 | over 8192 | over 8192 | as it is | 2K |  | as it is | even larger would show |
| pirate-things-n.webp | 2048x2048 | 22.4 | 4397 | 4397 | as it is | 2K |  | as it is | even larger would show |
| pirate-things-m.webp | 2048x2048 | 22.4 | 4397 | 4397 | as it is | 2K |  | as it is | even larger would show |
| pirate-table.webp | 1536x2560 | 21.0 | 5204 | 5204 | as it is | 2K |  | as it is | even larger would show |
| pirate-table-n.webp | 1536x2560 | 21.0 | 5204 | 5204 | as it is | 2K |  | as it is | even larger would show |
| scenes/pirate.jpg | 2560x1428 | 19.5 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| pirate-skin.webp | 1024x1024 | 5.6 | not reached |  | as it is | 1K |  | as it is | loaded, never drawn |
| pirate-skin-n.webp | 1024x1024 | 5.6 | not reached |  | as it is | 1K |  | as it is | loaded, never drawn |
| pirate-shade.webp | 900x550 | 2.6 | over 3600 | over 3600 | as it is | 1K |  | as it is | even larger would show |
| made in gl3d.js:248 (painted by code) | 512x512 | 1.4 | not reached |  | as it is | 512 |  | as it is | loaded, never drawn |
| made in pirate.js:995 | 1024x614 | 1.3 | not reached |  | as it is | 1K |  | as it is | on, but never seen |
| 1 small ones (see sizes.csv) | | 0.2 | | | | | 0.0 | | |

## Theme: nightradio

173 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| nightradio-c.webp | 4096x4096 | 89.5 | over 16384 | over 16384 | as it is | 4K |  | as it is | even larger would show |
| nightradio-l.webp | 2048x2048 | 22.4 | over 8192 | over 8192 | as it is | 2K |  | as it is | even larger would show |
| nightradio-r.webp | 2048x2048 | 22.4 | over 8192 | over 8192 | as it is | 2K |  | as it is | even larger would show |
| scenes/nightradio.jpg | 2688x1512 | 21.7 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| made in rooms.js:15 (painted by code) | 2048x2048 | 16.8 | over 8192 | over 8192 | as it is | 2K |  | as it is | even larger would show |
| 4 small ones (see sizes.csv) | | 0.6 | | | | | 0.0 | | |

## Theme: alley

162 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| made in rooms.js:15 (painted by code) ×2 | 2048x2048 | 41.9 | 4904 | 4904 | as it is | 2K |  | as it is | even larger would show |
| made from alley-static.webp (made on the card) | 3840x1600 | 32.8 | 3840 | 3840 | as it is | 4K |  | 1920x800 | just right |
| scenes/alley.jpg | 2560x1428 | 19.5 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| made from alley-hue.webp (made on the card) | 2560x1066 | 14.6 | 3751 | 3751 | as it is | 2K |  | 1280x533 | even larger would show |
| made from alley-s0.webp (made on the card) | 2240x934 | 11.2 | 3866 | 3866 | as it is | 2K |  | as it is | even larger would show |
| made from alley-s1.webp (made on the card) | 2240x934 | 11.2 | 3866 | 3866 | as it is | 2K |  | as it is | even larger would show |
| made from alley-s2.webp (made on the card) | 2240x934 | 11.2 | 3866 | 3866 | as it is | 2K |  | as it is | even larger would show |
| made from alley-s3.webp (made on the card) | 2240x934 | 11.2 | 3866 | 3866 | as it is | 2K |  | as it is | even larger would show |
| made from alley-wet.webp (made on the card) | 1920x800 | 8.2 | 3903 | 3903 | as it is | 2K |  | as it is | even larger would show |
| 13 small ones (see sizes.csv) | | 0.1 | | | | | 0.0 | | |

## Theme: deepsea

157 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| made in rooms.js:15 (painted by code) ×2 | 2048x2048 | 41.9 | 5180 | 5180 | as it is | 2K |  | as it is | even larger would show |
| made from deepsea-lever.webp (made on the card) | 3088x1760 | 29.0 | 4057 | 4057 | as it is | 4K |  | 1544x880 | just right |
| scenes/abyss.jpg | 2560x1429 | 19.5 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| made from deepsea-geo.webp (made on the card) | 2880x1200 | 18.4 | 3783 | 3783 | as it is | 2K |  | 1440x600 | just right |
| made from deepsea-bell.webp (made on the card) | 2880x1200 | 18.4 | 3783 | 3783 | as it is | 2K |  | 1440x600 | just right |
| made from deepsea-hue.webp (made on the card) | 1920x800 | 8.2 | 3903 | 3903 | as it is | 2K |  | as it is | even larger would show |
| made from deepsea-valve.webp (made on the card) | 1452x1014 | 7.9 | 1908 | 1908 | as it is | 1K |  | 726x507 | just right |
| deepsea-leverhue.webp | 1544x880 | 7.2 | 4124 | 4124 | as it is | 2K |  | as it is | even larger would show |
| deepsea-bellhue.webp | 1440x600 | 4.6 | 3846 | 3846 | as it is | 1K |  | as it is | even larger would show |
| deepsea-valvehue.webp | 726x507 | 2.0 | 1939 | 1939 | as it is | 512 |  | as it is | even larger would show |
| 3 small ones (see sizes.csv) | | 0.0 | | | | | 0.0 | | |

## The drive-in

150 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| town/drivein/tail.webp | 2496x1664 | 22.2 | 2636 | 2636 | as it is | 2K |  | 1248x832 | just right |
| town/drivein/lit.webp | 2496x1664 | 22.2 | 2636 | 2636 | as it is | 2K |  | 1248x832 | just right |
| town/drivein/dusk.webp | 2496x1664 | 22.2 | 2636 | 2636 | as it is | 2K |  | 1248x832 | just right |
| town/drivein/night.webp | 2496x1664 | 22.2 | 2636 | 2636 | as it is | 2K |  | 1248x832 | just right |
| town/drivein/near.webp | 2496x1664 | 22.2 | 2636 | 2636 | as it is | 2K |  | 1248x832 | just right |
| town/drivein/lot.webp | 2496x1664 | 22.2 | 513 | 513 | as it is | 2K |  | 624x416 | seen only for a moment: look again |
| town/drivein/cars.webp | 2496x1664 | 16.6 | not reached |  | as it is | 2K |  | as it is | read number by number: stays |
| 1 small ones (see sizes.csv) | | 0.0 | | | | | 0.0 | | |

## Game: range

146 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| range-field-base.jpg | 3000x2325 | 37.2 | 5775 | 5775 | as it is | 2K |  | as it is | even larger would show |
| range-field-glow.jpg | 3000x2325 | 37.2 | 5775 | 5775 | as it is | 2K |  | as it is | even larger would show |
| range-tee-base.jpg | 2400x2168 | 27.7 | 3153 | 3153 | as it is | 2K |  | 1200x1084 | just right |
| range-tee-glow.jpg | 2400x2168 | 27.7 | 3153 | 3153 | as it is | 2K |  | 1200x1084 | just right |
| range-field-mask.jpg | 1500x1162 | 9.3 | 5871 | 5871 | as it is | 1K |  | as it is | even larger would show |
| range-tee-mask.jpg | 1200x1084 | 6.9 | 2576 | 2576 | as it is | 1K |  | as it is | even larger would show |

## Theme: pond

142 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| made from pond-bank.webp (made on the card) | 3840x1600 | 32.8 | 3840 | 3840 | as it is | 4K |  | 1920x800 | just right |
| made in rooms.js:15 (painted by code) | 2048x2048 | 21.0 | 3733 | 3733 | as it is | 2K |  | as it is | even larger would show |
| scenes/pond.jpg | 2560x1429 | 19.5 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| pond-koi.webp | 2048x1536 | 16.8 | 1124 | 1124 | as it is | 2K |  | 512x384 | just right |
| made from pond-pads.webp (made on the card) | 2560x887 | 12.1 | 2560 | 2560 | as it is | 2K |  | 1280x443 | just right |
| pond-bed.webp | 1920x800 | 8.2 | 3903 | 3903 | as it is | 2K |  | as it is | even larger would show |
| pond-water.webp | 1920x800 | 8.2 | 3903 | 3903 | as it is | 2K |  | as it is | even larger would show |
| pond-refl.webp | 1920x800 | 8.2 | over 7680 | over 7680 | as it is | 2K |  | as it is | even larger would show |
| pond-lamp.webp | 1920x800 | 8.2 | over 7680 | over 7680 | as it is | 2K |  | as it is | even larger would show |
| made from pond-bits.webp (made on the card) | 2048x609 | 6.6 | 2842 | 2842 | as it is | 2K |  | 1024x304 | just right |
| 8 small ones (see sizes.csv) | | 0.2 | | | | | 0.0 | | |

## Game: shootout

128 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| shootout-near.jpg | 5761x2244 | 68.9 | 3723 | 3723 | as it is | 4K+ |  | 1440x561 | just right |
| shootout-base.jpg | 2600x2432 | 33.7 | 4739 | 4739 | as it is | 2K |  | as it is | even larger would show |
| shootout-glow.jpg | 1300x1216 | 8.4 | 4561 | 4561 | as it is | 1K |  | as it is | even larger would show |
| shootout-goal.jpg | 1300x1216 | 8.4 | 4561 | 4561 | as it is | 1K |  | as it is | even larger would show |
| shootout-mask.jpg | 1300x1216 | 8.4 | 4561 | 4561 | as it is | 1K |  | as it is | even larger would show |

## Theme: airship

128 MB, 1.3 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| made from airship-wheel.webp (made on the card) | 2100x1896 | 21.2 | 2612 | 2612 | as it is | 2K |  | 1050x948 | just right |
| made in rooms.js:15 (painted by code) | 2048x2048 | 21.0 | 3942 | 3942 | as it is | 2K |  | as it is | even larger would show |
| made in airship-things.js:147 (painted by code) | 1024x768 x10 | 21.0 | 869 | 869 | as it is | 1K |  | 512x384 | just right |
| scenes/airship.jpg | 2560x1429 | 19.5 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| airship-deck.avif | 3200x827 | 14.1 | 3379 | 3379 | as it is | 4K |  | 1600x413 | just right |
| airship-deck-face.avif | 3200x827 | 14.1 | 3379 | 3379 | as it is | 4K |  | 1600x413 | just right |
| airship-deck-light.avif | 3200x827 | 14.1 | 3379 | 3379 | as it is | 4K |  | 1600x413 | just right |
| made in airship-things.js:146 (made on the card) | 256x1024 | 1.4 | 248 | 248 | 64x256 | 512 | 1.3 | 32x128 | never seen larger |
| 7 small ones (see sizes.csv) | | 1.1 | | | | | 0.0 | | |

## Game: cornhole

125 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| cornhole-base.jpg | 2600x2600 | 36.1 | 4249 | 4249 | as it is | 2K |  | as it is | even larger would show |
| cornhole-glow.jpg | 2600x2600 | 36.1 | 4249 | 4249 | as it is | 2K |  | as it is | even larger would show |
| cornhole-mask.jpg | 2600x2600 | 36.1 | 4249 | 4249 | as it is | 2K |  | as it is | even larger would show |
| cornhole-near.jpg | 1537x2014 | 16.5 | 2127 | 2127 | as it is | 2K |  | 768x1007 | just right |

## Game: golf

118 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| golf-near.jpg | 3687x2918 | 57.4 | 2964 | 2964 | as it is | 4K |  | 1843x1459 | just right |
| golf-base.jpg | 2600x2181 | 30.2 | 4487 | 4487 | as it is | 2K |  | as it is | even larger would show |
| golf-glow.jpg | 2600x2181 | 30.2 | 4487 | 4487 | as it is | 2K |  | as it is | even larger would show |

## Game: bowling

117 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| bowling-base.jpg | 3400x2400 | 43.5 | over 13600 | over 13600 | as it is | 4K |  | as it is | even larger would show |
| bowling-glow.jpg | 3400x2400 | 43.5 | over 13600 | over 13600 | as it is | 4K |  | as it is | even larger would show |
| bowling-near.jpg | 2471x1483 | 19.5 | 6600 | 6600 | as it is | 2K |  | as it is | even larger would show |
| bowling-mask.jpg | 1700x1200 | 10.9 | over 6800 | over 6800 | as it is | 2K |  | as it is | even larger would show |

## Game: derby

116 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| derby-bat-base.jpg | 2400x2168 | 27.7 | 2985 | 2985 | as it is | 2K |  | 1200x1084 | just right |
| derby-bat-glow.jpg | 2400x2168 | 27.7 | 2985 | 2985 | as it is | 2K |  | 1200x1084 | just right |
| derby-field-base.jpg | 2600x1716 | 23.8 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| derby-field-glow.jpg | 2600x1716 | 23.8 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| derby-bat-mask.jpg | 1200x1084 | 6.9 | 2576 | 2576 | as it is | 1K |  | as it is | even larger would show |
| derby-field-mask.jpg | 1300x858 | 5.9 | not reached |  | as it is | 1K |  | as it is | loaded, never drawn |

## Game: pusher

115 MB, 16.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| pusher-base.jpg | 2400x2400 | 30.7 | 3714 | 3714 | as it is | 2K |  | as it is | even larger would show |
| pusher-glow.jpg | 2400x2400 | 30.7 | 3714 | 3714 | as it is | 2K |  | as it is | even larger would show |
| pusher-near.jpg | 2279x1760 | 21.4 | 1061 | 1061 | 1139x880 | 1K | 16.0 | 569x440 | never seen larger |
| pusher-refl.jpg | 1800x1800 | 17.3 | 2786 | 2786 | as it is | 2K |  | as it is | even larger would show |
| pusher-mask.jpg | 1200x1200 | 7.7 | 2874 | 2874 | as it is | 1K |  | as it is | even larger would show |
| made in metal.js:67 (painted by code) | 1024x660 | 3.6 | 593 | 593 | as it is | 1K |  | 256x165 | just right |
| made in metal.js:67 (painted by code) | 1024x560 | 3.1 | 823 | 823 | as it is | 1K |  | 512x280 | just right |
| 1 small ones (see sizes.csv) | | 1.0 | | | | | 0.0 | | |

## Game: claw

115 MB, 21.6 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| claw-base.jpg | 2400x2400 | 30.7 | 4142 | 4142 | as it is | 2K |  | as it is | even larger would show |
| claw-glow.jpg | 2400x2400 | 30.7 | 4142 | 4142 | as it is | 2K |  | as it is | even larger would show |
| claw-near.jpg | 2339x2304 | 28.7 | 1215 | 1215 | 1169x1152 | 1K | 21.6 | 584x576 | never seen larger |
| claw-refl.jpg | 1800x1800 | 17.3 | 3107 | 3107 | as it is | 2K |  | as it is | even larger would show |
| claw-mask.jpg | 1200x1200 | 7.7 | 3205 | 3205 | as it is | 1K |  | as it is | even larger would show |

## Game: bricks

104 MB, 14.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| bricks-back2.jpg | 1024x1536 | 8.4 | 1911 | 1911 | as it is | 1K |  | 512x768 | seen only for a moment: look again |
| bricks-back2-n.jpg | 1024x1536 | 8.4 | 1911 | 1911 | as it is | 1K |  | 512x768 | seen only for a moment: look again |
| bricks-back4.jpg | 1024x1536 | 8.4 | 3298 | 3298 | 512x768 | 512 | 6.3 | 512x768 | too little detail in the picture |
| bricks-back4-n.jpg | 1024x1536 | 8.4 | 3298 | 3298 | as it is | 1K |  | as it is | even larger would show |
| bricks-back1.jpg | 1024x1536 | 8.4 | not reached |  | as it is | 1K |  | as it is | loaded, never drawn |
| bricks-back1-n.jpg | 1024x1536 | 8.4 | not reached |  | as it is | 1K |  | as it is | loaded, never drawn |
| bricks-back3.jpg | 1024x1536 | 8.4 | not reached |  | as it is | 1K |  | as it is | loaded, never drawn |
| bricks-back3-n.jpg | 1024x1536 | 8.4 | not reached |  | as it is | 1K |  | as it is | loaded, never drawn |
| bricks-room.jpg | 1024x1024 | 5.6 | 3402 | 3402 | 64x64 | 512 | 5.6 | 64x64 | too little detail in the picture |
| bricks-room-n.jpg | 1024x1024 | 5.6 | 3402 | 3402 | as it is | 1K |  | as it is | even larger would show |
| bricks-wood4.jpg | 2048x256 | 2.8 | 2163 | 2163 | 1024x128 | 1K | 2.1 | 1024x128 | too little detail in the picture |
| bricks-wood4-n.jpg | 2048x256 | 2.8 | 2163 | 2163 | as it is | 2K |  | 1024x128 | just right |
| bricks-wood2.jpg | 2048x256 | 2.8 | 3733 | 3733 | as it is | 2K |  | as it is | even larger would show |
| bricks-wood2-n.jpg | 2048x256 | 2.8 | 3733 | 3733 | as it is | 2K |  | as it is | even larger would show |
| bricks-wood1.jpg | 2048x256 | 2.8 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| bricks-wood1-n.jpg | 2048x256 | 2.8 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| bricks-wood3.jpg | 2048x256 | 2.8 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| bricks-wood3-n.jpg | 2048x256 | 2.8 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| bricks-env.jpg | 1024x512 | 2.8 | 918 | 918 | as it is | 1K |  | 512x256 | just right |
| 1 small ones (see sizes.csv) | | 0.6 | | | | | 0.0 | | |

## Game: plinko

101 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| plinko-base.jpg | 2600x2600 | 36.1 | 3608 | 3608 | as it is | 2K |  | 1300x1300 | just right |
| plinko-glow.jpg | 2600x2600 | 36.1 | 3608 | 3608 | as it is | 2K |  | 1300x1300 | just right |
| plinko-near.jpg | 1397x2734 | 20.4 | 1584 | 1584 | as it is | 2K |  | 349x683 | just right |
| plinko-mask.jpg | 1300x1300 | 9.0 | 3667 | 3667 | as it is | 1K |  | as it is | even larger would show |

## Theme: meadow

99.0 MB, 4.5 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| made in rooms.js:15 (painted by code) | 2048x2048 | 21.0 | 6804 | 6804 | as it is | 2K |  | as it is | even larger would show |
| scenes/meadow.jpg | 2560x1429 | 19.5 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| made from meadow-things.webp (made on the card) | 2048x1360 | 14.9 | 2412 | 2412 | as it is | 2K |  | 1024x680 | just right |
| made from meadow-near.webp (made on the card) | 2880x880 | 13.5 | 3783 | 3783 | as it is | 2K |  | 1440x440 | just right |
| made in meadow.js:71 (made on the card) | 1280x1708 | 11.7 | 1617 | 1617 | as it is | 2K |  | 640x854 | just right |
| made from meadow-leaves.webp (made on the card) | 1584x840 | 7.1 | 1142 | 1142 | as it is | 2K |  | 396x210 | just right |
| made from meadow-mid.webp (made on the card) | 1800x586 | 5.6 | 3864 | 3864 | as it is | 2K |  | as it is | even larger would show |
| meadow-far.webp | 1440x600 | 4.6 | 3846 | 3846 | 180x75 | 512 | 4.5 | 180x75 | too little detail in the picture |
| 14 small ones (see sizes.csv) | | 1.2 | | | | | 0.0 | | |

## Theme: northern

94.9 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| made from northern-dome.webp (made on the card) | 3840x1600 | 32.8 | 3840 | 3840 | as it is | 4K |  | 1920x800 | just right |
| made in rooms.js:15 (painted by code) | 2048x2048 | 21.0 | over 8192 | over 8192 | as it is | 2K |  | as it is | even larger would show |
| scenes/northern.jpg | 2560x1428 | 19.5 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| made from northern-moon.webp + northern-cab.webp + northern-fire.webp (made on the card) | 2560x1066 | 14.6 | 3751 | 3751 | as it is | 2K |  | 1280x533 | even larger would show |
| made from northern-bits.webp (made on the card) | 2048x635 | 6.9 | 2163 | 2163 | as it is | 2K |  | 1024x317 | just right |
| 11 small ones (see sizes.csv) | | 0.2 | | | | | 0.0 | | |

## Game: discgolf

91.5 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| discgolf-1-base.jpg | 2000x2000 | 21.3 | 6291 | 6291 | as it is | 2K |  | as it is | even larger would show |
| discgolf-1-glow.jpg | 2000x2000 | 21.3 | 6291 | 6291 | as it is | 2K |  | as it is | even larger would show |
| discgolf-2-base.jpg | 2000x2000 | 21.3 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| discgolf-2-glow.jpg | 2000x2000 | 21.3 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| discgolf-1-near.jpg | 1141x520 | 3.2 | 1766 | 1766 | as it is | 1K |  | as it is | even larger would show |
| discgolf-2-near.jpg | 1071x524 | 3.0 | not reached |  | as it is | 1K |  | as it is | loaded, never drawn |

## Game: skee

91.3 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| skee-base.jpg | 2600x2600 | 36.1 | 8179 | 8179 | as it is | 2K |  | as it is | even larger would show |
| skee-glow.jpg | 2600x2600 | 36.1 | 8179 | 8179 | as it is | 2K |  | as it is | even larger would show |
| skee-near.jpg | 1295x1475 | 10.2 | 1252 | 1252 | as it is | 1K |  | 647x737 | just right |
| skee-mask.jpg | 1300x1300 | 9.0 | over 5200 | over 5200 | as it is | 1K |  | as it is | even larger would show |

## Game: foosball

90.8 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| foosball-bar-base.jpg | 2400x1774 | 22.7 | 3153 | 3153 | as it is | 2K |  | 1200x887 | just right |
| foosball-bar-glow.jpg | 2400x1774 | 22.7 | 3153 | 3153 | as it is | 2K |  | 1200x887 | just right |
| foosball-bar-lit0.jpg | 2400x1774 | 22.7 | 2535 | 2535 | as it is | 2K |  | 1200x887 | just right |
| foosball-bar-lit1.jpg | 2400x1774 | 22.7 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |

## Game: darts

87.5 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| darts-base.jpg | 2700x2700 | 38.9 | 4922 | 4922 | as it is | 2K |  | as it is | even larger would show |
| darts-glow.jpg | 2700x2700 | 38.9 | 4922 | 4922 | as it is | 2K |  | as it is | even larger would show |
| darts-mask.jpg | 1350x1350 | 9.7 | 4737 | 4737 | as it is | 1K |  | as it is | even larger would show |

## Game: hoops

86.4 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| hoops-base.jpg | 3000x2400 | 38.4 | 3941 | 3941 | as it is | 2K |  | 1500x1200 | just right |
| hoops-glow.jpg | 3000x2400 | 38.4 | 3941 | 3941 | as it is | 2K |  | 1500x1200 | just right |
| hoops-mask.jpg | 1500x1200 | 9.6 | 2589 | 2589 | as it is | 1K |  | as it is | even larger would show |

## Game: hockey

83.2 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| hockey-base.jpg | 3200x2168 | 37.0 | 4440 | 4440 | as it is | 4K |  | 1600x1084 | just right |
| hockey-glow.jpg | 3200x2168 | 37.0 | 4440 | 4440 | as it is | 4K |  | 1600x1084 | just right |
| hockey-mask.jpg | 1600x1084 | 9.2 | 2761 | 2761 | as it is | 2K |  | as it is | even larger would show |

## Theme: rain

82.2 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| rain-sill-l.webp | 2048x2048 | 22.4 | 7588 | 7588 | as it is | 2K |  | as it is | even larger would show |
| rain-sill-c.webp | 2048x2048 | 22.4 | 7588 | 7588 | as it is | 2K |  | as it is | even larger would show |
| scenes/rain.jpg | 2560x1429 | 19.5 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| made in rooms.js:15 (painted by code) | 2048x2048 | 16.8 | over 8192 | over 8192 | as it is | 2K |  | as it is | even larger would show |
| 4 small ones (see sizes.csv) | | 1.2 | | | | | 0.0 | | |

## Theme: stardeck

81.9 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| made in rooms.js:15 (painted by code) | 2048x2048 | 21.0 | 4644 | 4644 | as it is | 2K |  | as it is | even larger would show |
| scenes/starship.jpg | 2560x1428 | 19.5 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| made from stardeck-lit.webp (made on the card) | 2880x1200 | 18.4 | 3783 | 3783 | as it is | 2K |  | 1440x600 | just right |
| stardeck-hue.webp | 1920x800 | 8.2 | 3903 | 3903 | as it is | 2K |  | as it is | even larger would show |
| scenes/space-2.jpg | 1800x764 | 7.3 | over 7200 | over 7200 | as it is | 2K |  | as it is | even larger would show |
| scenes/space-5.jpg | 1800x764 | 7.3 | over 7200 | over 7200 | as it is | 2K |  | as it is | even larger would show |
| 14 small ones (see sizes.csv) | | 0.2 | | | | | 0.0 | | |

## Game: kick

81.2 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| kick-base.jpg | 2600x1667 | 23.1 | 5896 | 5896 | as it is | 2K |  | as it is | even larger would show |
| kick-glow.jpg | 2600x1667 | 23.1 | 5896 | 5896 | as it is | 2K |  | as it is | even larger would show |
| kick-mask.jpg | 2600x1667 | 23.1 | 5896 | 5896 | as it is | 2K |  | as it is | even larger would show |
| kick-near.jpg | 1664x1334 | 11.8 | 1856 | 1856 | as it is | 2K |  | 832x667 | just right |

## Game: gallery

81.1 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| gallery-base.jpg | 2600x2600 | 36.1 | 3416 | 3416 | as it is | 2K |  | 1300x1300 | just right |
| gallery-glow.jpg | 2600x2600 | 36.1 | 3416 | 3416 | as it is | 2K |  | 1300x1300 | just right |
| gallery-mask.jpg | 1300x1300 | 9.0 | 3472 | 3472 | as it is | 1K |  | as it is | even larger would show |

## Game: whack

81.1 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| whack-base.jpg | 2600x2600 | 36.1 | 2900 | 2900 | as it is | 2K |  | 1300x1300 | just right |
| whack-glow.jpg | 2600x2600 | 36.1 | 2900 | 2900 | as it is | 2K |  | 1300x1300 | just right |
| whack-mask.jpg | 1300x1300 | 9.0 | 2502 | 2502 | as it is | 1K |  | as it is | even larger would show |

## Game: chess

80.4 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| made in board-kit.js:221 (made on the card) | 3072x3072 | 50.3 | 3072 | 3072 | as it is | 2K |  | 1536x1536 | just right |
| board-study-wide.webp | 2700x1317 | 19.0 | 4660 | 4660 | as it is | 2K |  | as it is | even larger would show |
| made in board-kit.js:221 (made on the card) ×2 | 1024x1024 | 8.4 | 3794 | 3794 | as it is | 1K |  | as it is | even larger would show |
| board-study-wide-glow.webp | 900x439 | 2.1 | over 3600 | over 3600 | as it is | 1K |  | as it is | even larger would show |
| 1 small ones (see sizes.csv) | | 0.6 | | | | | 0.0 | | |

## Game: dunk

77.2 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| dunk-base.jpg | 2600x2105 | 29.2 | 4249 | 4249 | as it is | 2K |  | as it is | even larger would show |
| dunk-glow.jpg | 2600x2105 | 29.2 | 4249 | 4249 | as it is | 2K |  | as it is | even larger would show |
| dunk-barnaby.webp | 2000x1080 | 11.5 | 2356 | 2356 | as it is | 2K |  | 1000x540 | just right |
| dunk-mask.jpg | 1300x1052 | 7.3 | 4319 | 4319 | as it is | 1K |  | as it is | even larger would show |

## Theme: haunt

76.5 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| made in rooms.js:15 (painted by code) | 2048x2048 | 21.0 | over 8192 | over 8192 | as it is | 2K |  | as it is | even larger would show |
| scenes/haunt.jpg | 2560x1429 | 19.5 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| made from haunt-lit.webp (made on the card) | 2880x1200 | 18.4 | 3783 | 3783 | as it is | 2K |  | 1440x600 | just right |
| haunt-hue.webp | 1920x800 | 8.2 | 3903 | 3903 | as it is | 2K |  | as it is | even larger would show |
| made from haunt-irr.webp (made on the card) | 1440x600 | 4.6 | 5053 | 5053 | as it is | 1K |  | as it is | even larger would show |
| made from haunt-plan.webp (made on the card) | 640x640 | 2.2 | 392 | 392 | as it is | 512 |  | 160x160 | just right |
| haunt-planhue.webp | 640x640 | 2.2 | 392 | 392 | as it is | 512 |  | 160x160 | just right |
| 7 small ones (see sizes.csv) | | 0.4 | | | | | 0.0 | | |

## Game: checkers

75.8 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| made in board-kit.js:221 (made on the card) | 3072x3072 | 50.3 | 3072 | 3072 | as it is | 2K |  | 1536x1536 | just right |
| board-study-wide.webp | 2700x1317 | 19.0 | 4660 | 4660 | as it is | 2K |  | as it is | even larger would show |
| made in board-kit.js:221 (made on the card) | 1024x1024 | 4.2 | 3794 | 3794 | as it is | 1K |  | as it is | even larger would show |
| board-study-wide-glow.webp | 900x439 | 2.1 | over 3600 | over 3600 | as it is | 1K |  | as it is | even larger would show |
| 1 small ones (see sizes.csv) | | 0.2 | | | | | 0.0 | | |

## Theme: streamroom

74.3 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| scenes/stream.jpg | 2560x1429 | 19.5 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| streamroom-room.webp | 2400x1360 | 17.4 | 3516 | 3516 | as it is | 2K |  | 1200x680 | even larger would show |
| streamroom-screen.webp | 2400x1360 | 17.4 | 3516 | 3516 | as it is | 2K |  | 1200x680 | even larger would show |
| streamroom-lamp.webp | 2400x1360 | 17.4 | 3516 | 3516 | as it is | 2K |  | 1200x680 | even larger would show |
| made in streamroom.js:175 (painted by code) | 800x600 | 2.6 | 1307 | 1307 | as it is | 1K |  | as it is | even larger would show |
| 1 small ones (see sizes.csv) | | 0.0 | | | | | 0.0 | | |

## Game: pingpong

72.1 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| pingpong-base.jpg | 2600x2600 | 36.1 | 2600 | 2600 | as it is | 2K |  | 1300x1300 | just right |
| pingpong-glow.jpg | 2600x2600 | 36.1 | 2600 | 2600 | as it is | 2K |  | 1300x1300 | just right |

## Theme: dojo

71.5 MB, 1.1 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| made in rooms.js:15 (painted by code) | 2048x2048 | 21.0 | 6101 | 6101 | as it is | 2K |  | as it is | even larger would show |
| scenes/dojo.jpg | 2560x1428 | 19.5 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| dojo-day.webp | 2400x1000 | 12.8 | 3922 | 3922 | as it is | 2K |  | as it is | even larger would show |
| dojo-night.webp | 2400x1000 | 12.8 | 3922 | 3922 | as it is | 2K |  | as it is | even larger would show |
| dojo-paper.webp | 1200x500 | 3.2 | 3987 | 3987 | as it is | 1K |  | as it is | even larger would show |
| made in dojo.js:146 (painted by code) | 512x512 | 1.4 | 172 | 172 | 256x256 | 512 | 1.0 | 64x64 | never seen larger |
| 12 small ones (see sizes.csv) | | 0.9 | | | | | 0.0 | | |

## Theme: casino

71.2 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| made in rooms.js:15 (painted by code) | 2048x2048 | 21.0 | 7588 | 7588 | as it is | 2K |  | as it is | even larger would show |
| scenes/casino.jpg | 2560x1428 | 19.5 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| made from casino-lit.webp (made on the card) | 2880x1200 | 18.4 | 3783 | 3783 | as it is | 2K |  | 1440x600 | just right |
| casino-hue.webp | 1920x800 | 8.2 | 3903 | 3903 | as it is | 2K |  | as it is | even larger would show |
| made from casino-chips.webp (made on the card) | 1584x234 | 2.0 | 2081 | 2081 | as it is | 2K |  | 792x117 | just right |
| casino-chiphue.webp | 1584x234 | 2.0 | 2081 | 2081 | as it is | 2K |  | 792x117 | just right |
| 14 small ones (see sizes.csv) | | 0.1 | | | | | 0.0 | | |

## Game: penalty

71.0 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| penalty-base.jpg | 2600x2275 | 31.5 | 3416 | 3416 | as it is | 2K |  | 1300x1137 | just right |
| penalty-glow.jpg | 2600x2275 | 31.5 | 3416 | 3416 | as it is | 2K |  | 1300x1137 | just right |
| penalty-mask.jpg | 1300x1137 | 7.9 | 2643 | 2643 | as it is | 1K |  | as it is | even larger would show |

## Game: striker

65.0 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| striker-base.jpg | 2600x1924 | 26.7 | 2600 | 2600 | as it is | 2K |  | 1300x962 | just right |
| striker-glow.jpg | 2600x1924 | 26.7 | 2600 | 2600 | as it is | 2K |  | 1300x962 | just right |
| striker-mask.jpg | 1300x962 | 6.7 | 2643 | 2643 | as it is | 1K |  | as it is | even larger would show |
| striker-lit.jpg | 525x1777 | 5.0 | 1777 | 1777 | as it is | 2K |  | 262x888 | just right |

## Game: axe

63.9 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| axe-base.jpg | 2400x1920 | 24.6 | 3330 | 3330 | as it is | 2K |  | 1200x960 | just right |
| axe-near.jpg | 1600x1587 | 13.5 | 1218 | 1218 | as it is | 2K |  | 400x396 | just right |
| axe-nearbig.jpg | 1600x1587 | 13.5 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| axe-glow.jpg | 1200x960 | 6.1 | 3205 | 3205 | as it is | 1K |  | as it is | even larger would show |
| axe-mask.jpg | 1200x960 | 6.1 | 3205 | 3205 | as it is | 1K |  | as it is | even larger would show |

## Theme: hoard

63.5 MB, 3.6 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| made in rooms.js:15 (painted by code) | 2048x2048 | 21.0 | 5777 | 5777 | as it is | 2K |  | as it is | even larger would show |
| scenes/hoard.jpg | 2560x1428 | 19.5 | not reached |  | as it is | 2K |  | as it is | loaded, never drawn |
| made from hoard-lit.webp (made on the card) | 2880x504 | 7.7 | 3783 | 3783 | as it is | 2K |  | 1440x252 | just right |
| made from hoard-lid.webp (made on the card) | 2016x576 | 6.2 | 2648 | 2648 | as it is | 2K |  | 1008x288 | just right |
| hoard-relief.webp | 1024x512 | 2.8 | 383 | 383 | 512x256 | 512 | 2.1 | 128x64 | never seen larger |
| hoard-hue.webp | 1440x252 | 1.9 | 3846 | 3846 | as it is | 1K |  | as it is | even larger would show |
| made in hoard.js:89 (painted by code) | 512x512 | 1.4 | 412 | 412 | as it is | 512 |  | 256x256 | just right |
| made in hoard.js:89 (painted by code) | 512x512 | 1.4 | 202 | 202 | 256x256 | 512 | 1.0 | 128x128 | never seen larger |
| 6 small ones (see sizes.csv) | | 1.6 | | | | | 0.4 | | |

## Game: pinball

54.9 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| pinball-base.jpg | 2400x1080 | 13.8 | 6410 | 6410 | as it is | 2K |  | as it is | even larger would show |
| pinball-glow.jpg | 2400x1080 | 13.8 | 6410 | 6410 | as it is | 2K |  | as it is | even larger would show |
| pinball-near.jpg | 1169x1912 | 11.9 | 2512 | 2512 | as it is | 2K |  | 584x956 | just right |
| pinball-lit.jpg | 1169x1912 | 11.9 | 2512 | 2512 | as it is | 2K |  | 584x956 | just right |
| pinball-mask.jpg | 1200x540 | 3.5 | over 4800 | over 4800 | as it is | 1K |  | as it is | even larger would show |

## Game: finger

51.4 MB, 0.3 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| finger-paint.webp | 2048x1664 | 18.2 | 6804 | 6804 | as it is | 2K |  | as it is | even larger would show |
| finger-low-base.webp | 2400x1093 | 14.0 | 4620 | 4620 | as it is | 2K |  | as it is | even larger would show |
| finger-low-shade.jpg | 2400x1093 | 14.0 | 4620 | 4620 | as it is | 2K |  | as it is | even larger would show |
| finger-low-glow.jpg | 1200x547 | 3.5 | 4446 | 4446 | as it is | 1K |  | as it is | even larger would show |
| finger-grain.jpg | 512x512 | 1.4 | over 2048 | over 2048 | as it is | 512 |  | as it is | even larger would show |
| 1 small ones (see sizes.csv) | | 0.3 | | | | | 0.3 | | |

## Game: pool

47.4 MB, 5.5 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| pool-table.jpg | 3360x2100 | 37.6 | 4414 | 4414 | as it is | 4K |  | 1680x1050 | just right |
| made in pool.js:220 (painted by code) | 1024x1024 | 5.6 | 98 | 98 | 128x128 | 512 | 5.5 | 32x32 | never seen larger |
| pool-glow.jpg | 1120x700 | 4.2 | 4384 | 4384 | as it is | 1K |  | as it is | even larger would show |

## Game: shuffle

46.4 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| shuffle-base.jpg | 1700x2924 | 26.5 | over 11696 | over 11696 | as it is | 2K |  | as it is | even larger would show |
| shuffle-glow.jpg | 850x1462 | 6.6 | over 5848 | over 5848 | as it is | 1K |  | as it is | even larger would show |
| shuffle-mask.jpg | 850x1462 | 6.6 | over 5848 | over 5848 | as it is | 1K |  | as it is | even larger would show |
| shuffle-near.jpg | 1417x877 | 6.6 | 1763 | 1763 | as it is | 1K |  | 708x438 | just right |

## Game: curling

45.9 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| curling-base.jpg | 1700x2924 | 26.5 | 9714 | 9714 | as it is | 2K |  | as it is | even larger would show |
| curling-glow.jpg | 850x1462 | 6.6 | over 5848 | over 5848 | as it is | 1K |  | as it is | even larger would show |
| curling-mask.jpg | 850x1462 | 6.6 | over 5848 | over 5848 | as it is | 1K |  | as it is | even larger would show |
| curling-near.jpg | 1273x898 | 6.1 | 1420 | 1420 | as it is | 1K |  | 636x449 | just right |

## Game: namesong

44.2 MB, 1.2 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| namesong-wide-base.webp | 2880x1551 | 23.8 | 4220 | 4220 | as it is | 2K |  | 1440x775 | even larger would show |
| namesong-wide-glow.jpg | 1440x776 | 6.0 | 4290 | 4290 | as it is | 1K |  | as it is | even larger would show |
| namesong-wide-lit.jpg | 1440x776 | 6.0 | 4290 | 4290 | as it is | 1K |  | as it is | even larger would show |
| namesong-panel.jpg | 1024x1024 | 5.6 | 562 | 562 | as it is | 1K |  | 256x256 | just right |
| made in namesong.js:102 (painted by code) | 512x512 | 1.4 | 541 | 541 | as it is | 512 |  | 256x256 | just right |
| namesong-digits.webp | 1536x143 | 1.2 | 756 | 756 | 768x71 | 512 | 0.9 | 384x35 | never seen larger |
| 1 small ones (see sizes.csv) | | 0.3 | | | | | 0.3 | | |

## Game: tug

39.0 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| tug-wide-base.webp | 2400x2001 | 25.6 | 5747 | 5747 | as it is | 2K |  | as it is | even larger would show |
| tug-wide-glow.jpg | 1200x1001 | 6.4 | over 4800 | over 4800 | as it is | 1K |  | as it is | even larger would show |
| tug-wide-mask.jpg | 1200x1001 | 6.4 | over 4800 | over 4800 | as it is | 1K |  | as it is | even larger would show |
| 1 small ones (see sizes.csv) | | 0.6 | | | | | 0.0 | | |

## Game: tennis

31.0 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| tennis-hard-base.jpg | 1300x2239 | 15.5 | 4807 | 4807 | as it is | 2K |  | as it is | even larger would show |
| tennis-hard-glow.jpg | 1300x2239 | 15.5 | 4807 | 4807 | as it is | 2K |  | as it is | even larger would show |

## Game: boxing

29.0 MB, 0.0 MB could go.

| Texture | Now | MB | Needed, closest | Needed, usual places | Suggested (Best) | Class | Saves, MB | Smooth | Why |
|---|---|---|---|---|---|---|---|---|---|
| boxing-heavy-base.jpg | 2200x1980 | 23.2 | 2591 | 2591 | as it is | 2K |  | 1100x990 | just right |
| boxing-heavy-glow.jpg | 1100x990 | 5.8 | 2634 | 2634 | as it is | 1K |  | as it is | even larger would show |

