# What the game asks of the graphics card

`mem.js` counts, piece by piece, what a page puts on the graphics card. It changes no file of the app.

## Before and after (30 December 2026, branch `claude/loudbox-memory`)
**Counted, not measured.** Window 2560x1440, top level of detail, a strong card pretended, drawing done by software. The numbers are what the page asks the card for; browser and driver add their own on top. Before = `14638bc`, or the same build with packing switched off where the two are equal.

| Part of Storm Chasers | Before | After |
|---|---|---|
| Start menu | 990 MB | 775 MB |
| Free roam, open land | 1242 MB | 887 MB |
| On the train bridge | 1331 MB | 976 MB |
| Rescue missions (First Light, Cut Off) | 1242 MB | 888 MB |
| Garage with the four rigs | 1398 MB | 930 MB |
| Vesper, 16 pieces of the town around | 4476 MB | 2401 MB |
| Unpacked pictures waiting while Vesper loads | up to 410 MB | up to 183 MB |
| After the game is closed (after five minutes) | 56 MB for every opening | 0 |

Two visits to Vesper one after the other: the same numbers both times, nothing piles up.

**What was done**
1. Pictures lie packed (BC7) on the card, a quarter of the room. The card packs them itself after loading (`games/pack.js`); no file changed. Only on strong cards. Bumps and mirror pictures stay unpacked: packed, a tram rail came out in another color up close.
2. In Vesper nothing of the open land is drawn, so the sheets it is drawn into, as big as the window, are given back after five seconds and made again on the way out.
3. A closed game gives up its whole drawing surface at once.
4. Fewer pictures are unpacked at the same time while the streets load.
5. While pictures are being packed nobody steps down in quality for a slow picture.

**Looks**, packed against not packed: eight views in Vesper from arm's length to the length of a street 49 to 54 dB, no dot off by more than 24 of 255; two places in the race's street 54 and 58 dB; the garage the same to the last dot. Cab and open land compared by eye, no difference seen (nothing there stands still long enough for a number).

**NOT TESTED**: a real graphics card, a real browser, the RTX 5080, speed, heat, how long the packing takes there, how much the graphics process in Task Manager really goes down. The 9 GB of this morning were such a reading; these counts can't be set against it directly.

**Left where it is** (next in size): the shapes of the town (about 330 MB with 16 pieces), Lantern Lane and its people, which are loaded although one doesn't see them from the truck (about 250 MB).

## The same on the laptop, about ten minutes
The real window has no console, so use a test copy of this branch on its own port (HANDOFF.md, section 6) in Edge or Chrome.

1. Open the page, press F12, choose **Console**. Before opening the game, paste:
```js
{ const s = document.createElement('script'); s.src = 'share/memcheck/mem.js'; s.onload = () => MemMeter.install(window); document.head.append(s); }
```
2. Open Storm Chasers and go to the place. Wait until `GlPack.busy` in the console says 0. Then:
```js
MemMeter.report()
```
3. At the same moment read the browser's own task manager (Shift+Esc), line **GPU Process**, column **GPU memory** (right click on the column titles if it isn't there), and in Windows the process **GPU Process** under Details, column **Dedicated GPU memory**.
4. The before: paste this, load the page again and do the same tour.
```js
localStorage.setItem('loudbox-pack', 'off')
```
5. And back:
```js
localStorage.removeItem('loudbox-pack')
```
Places worth a reading: start menu, free roam, middle of Vesper after ten seconds, back on the land, garage, and five minutes after closing the game.

Is it really the strong card? The console says so:
```js
{ const g = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' }); g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL) }
```
If it names the Intel chip, packing is off on purpose. Set Edge to "High performance" in Windows, Settings, Display, Graphics, and open it again.

## Counting without a browser
`bench/` is how the table came about (Linux with Mesa, Node 22): `npm install` there, then for example
```
COUNT=1 DRAW=0 STEPS=mem/visit.js N=2 node mem/go.js 2560 1440 3
COUNT=1 DRAW=0 PART=garage STEPS=mem/rest.js node mem/go.js 2560 1440 3
UNPACK=1 VIEWS=near2,ground,kerb,crown node mem/pics.js out/after 1200 900
```
`PART` is garage, rescue or bridge. `NOPACK=1` in front gives the unpacked count.
