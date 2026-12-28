# Which texture sizes Loudbox needs

Measured on 28 December on `warlord/tryout-1228` (54806e1) with the tools in this folder. No app file was changed. Every texture is in [sizes.csv](sizes.csv).

## What came out
- **Hardly anything is too large.** All scenes together hold 10.3 GB of textures (never at the same time). Without any difference to be seen in a window 2560 wide, only 184 MB could go. Most pictures are shown at their size or larger already.
- **So smaller sets are a choice, not free.** The column Smooth is a proposal for that: 10.3 GB become 8.0 GB, a third less in the street race. Automatic can use the set of Best: only the two streets have places where "usual" and "nose on the wall" differ, and there nothing falls below its size.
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
- **Not reached:** what a visit of 1 to 3 minutes doesn't show. Themes: walking through the songs only, not the toys on X, breaking things or special moments. Storm: the drive, not the tornado throwing the van, not the walk on Vesper's land; its grass, leaves and trees may come closer than seen here, so look before shrinking those. Games: the first scene and a little play, not every table, bow, course or car. Race: the street, not the garage, where one stands close to the cars.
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
