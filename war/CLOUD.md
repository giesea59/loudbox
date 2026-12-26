# Working on a cloud computer (Linux, no graphics card)

- War root: any folder outside the checkout, with `tools/` (a copy of `war/tools`), `repo` (a link to the checkout), `wt/`, `test/base/`. Not inside the checkout: `.gitignore` of this branch lets everything under `war/` through.
- Needed: node 22, ffmpeg, deno (`npm i deno` in a folder of its own; name the program in `LOUDBOX_DENO`), Chromium (`LOUDBOX_BROWSER`, else `/opt/pw-browsers/chromium`).
- Once: `node tools/music.js 0 4` … `3 4` and `node tools/videos.js 0 2`, `1 2` make the songs and films; `deno run -A scan-library.js` in a copy makes `library.js`, `library-cache.json` and `covers/`: put them into `test/base/data`.
- First make the local branches (`git branch warlord/x origin/warlord/x`), then `node tools/war.js new x <port>`; without them it cuts new ones from `warlord/main`.
- `node tools/room-shot.js <port> <set> <folder>`: a room with 3,000 made-up songs, two pictures. The processor draws it: right picture at full sharpness, .5 to 1 picture a second. So: stills can be judged, movement only by setting the clock, speed not at all. Two browsers at once at most.
- `rtx-room.js` gave its songs names in fields the library doesn't have (title, artist, file instead of t, a, f): every earlier picture with "3,000 songs" showed 24 titles in blocks. Mended here; on the laptop take the new file.
- Since 26 Dec evening: `tools/linux/` holds drive.js and war.js for Linux (the ones beside it are the laptop's), env.sh and sync.sh (pushes a branch, its log and its kept test scripts in one go). Rules for builders there: `CLOUD-GOBLIN.md`. Test scripts are kept in `tests/<name>/` from now on, so that nobody has to write them again.
