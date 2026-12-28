# How large does each texture have to be?

This folder measures how large every texture ever gets on the screen, so that none is larger than it shows. It changes no file of the app.
The result is in [SIZES.md](SIZES.md) (what matters, scene by scene) and [sizes.csv](sizes.csv) (every texture).

## How it measures
`meter.js` sits between a page and its graphics card. Whatever a scene draws is drawn once more, unseen, with its own program rewritten: instead of a color each dot
says how many texels of a texture lie under it. 1: just large enough. 4: a quarter of the width would look the same. .5: twice the size would still show.
The closest look of a whole visit counts, without the closest half percent of the dots of a drawing (seams). It is worked out for a window 2560 wide, whatever the real one is.
A picture that is drawn into another one first is followed through to the screen. What lies behind something already drawn doesn't count.

"Needed" is the longest side that would be sharp at that closest look. It can be larger than the texture: then the texture is soft there today.

## On the laptop, in the real page
1. Open Loudbox in a browser window, F12, Console. Paste all of `meter.js`, then `TexMeter.install(window)`. Do it before the scene is opened: only surfaces made afterwards are watched.
2. Open the scene. `TexMeter.sample(500)` measures one picture every half second (it stutters meanwhile). Walk around, go close to things. `TexMeter.sample(0)` stops.
3. `TexMeter.save('room-west')` downloads the list. Put such files into one folder (`room-…`, `game-…`), then
   `python table.py <folder> <the repo> <where to write>` sorts them (needs `numpy` and `pillow`).

`TexMeter.cut({ 'rooms/west-land.webp': 1 })` shows the scene as if that one were half as large already, `TexMeter.cut({})` puts it back: the quickest way to see whether anybody would notice.
`TexMeter.report('x').errors` names programs that couldn't be rewritten; their textures count as not reached. **This way was only tried in a stand-in page so far, not in a real browser on Windows**; long loops in a shader may make the rewritten program slow to build there.

## Without a browser, on Linux
`npm i jsdom koffi @napi-rs/canvas sharp` in this folder (and in `share/roam/bench` for the streets), `apt install libegl1 libegl-mesa0 libgles2 libgl1-mesa-dri libgles-dev`, `pip install pillow numpy`. Mesa draws with the processor.
- `node check.js`: does the meter measure right? Pictures of known size.
- `node room.js west out`: a theme. `VIEWS`, `SECONDS`, `W`, `H`, `JPG=still.jpg`, `SHOW=1`. With `TRY='{"rooms/west-land.webp":1}'` it compares the view with and without smaller textures.
- `node street.js out`: Lantern Lane and Crown Street, every sight, then as close as the camera may go. `PART=0/2` and `1/2` share the work.
- `node game.js race out`: a game, its menu and a little play (`GARAGE=1`: the race's garage instead). `node town.js town out`, also `drivein` and `sky`.
- `measured/` holds what SIZES.md was made from. Put lists from the laptop beside them and run `python table.py measured ../.. .` again: the closest look of all of them counts.
- `python table.py out ../.. .` writes `sizes.csv` and `SIZES.md` (its first part is `SIZES.head.md`, written by hand).

`bench/` is the stand-in for a browser (the page in jsdom, Mesa as the card), taken from the tools the themes and the race were made with.
