# HANDOFF: Loudbox, Storm Chasers and Vesper

Written 30 December 2026. For whoever goes on in the cloud. Everything needed is on GitHub; the laptop isn't.
`WAR/` in the notes means the work folder on the laptop: those pictures and scratch files are NOT here.

## 1. Start here
1. Check out `warlord/handoff`. It is the newest joined build: free roam, the truck's cab, the land outside Vesper, the rescue missions. The same files as local commit 10ee6d0, plus this file and `handoff/`.
2. Read sections 2 (rules) and 4 (what to do next).
3. Work on a new branch `claude/<name>`. Don't push to `warlord/*` or `main`.

| Branch | What it is | State |
|---|---|---|
| `warlord/handoff` | joined build, the base for everything | health check 17/17, free roam 28/28, two missions played to the end by script |
| `warlord/vesper-streets` | 5.7 km of drivable streets in Vesper, in one commit (the older `warlord/vesper-road` on GitHub does not have them) | last tester said "not ready to show"; mended since, NOT checked again; not joined |
| `warlord/rigs` | one garage, four rigs, parts, paint, damage and mending | built; its tester had not finished when this was written; not joined |
| `warlord/stormsound` | the new storm sound | waits for the owner's ear; don't join before their yes |
| `warlord/land` | cows, birds, other animals, pasture | paused halfway; last commit is unfinished work |

`warlord/vesper-streets` (about 140 MB) goes up when its builder stops. If it isn't there yet, the laptop hasn't sent it: start with A or C.

If a branch is newer than this file, its own notes win (`handoff/logs/` has a copy from today).

## 2. Rules from the owner
- The bar: "could be a triple a game", "details matter more than anything". Things must look solid and really there, not painted.
- Never fake a result. What nobody saw, heard or held is written down as NOT TESTED.
- New things match Loudbox's look, work offline and never interrupt the music.
- Nobody tests their own work: someone who built nothing checks it.
- Look at pictures in pieces of about 900x900 at original size. Crop, never zoom or shrink.
- More progress, no showcase films unless they ask.
- This repo is PUBLIC: no names, addresses, laptop paths, song titles or pictures with songs in them. Check binary files too, and don't commit `__pycache__`.
- Never force-push, rewrite history, or delete or replace tags and releases. Don't spend money.
- No public release without the owner's yes. No Android release unless it is signed with the existing key (not in the repo) and tested. Never make a new key.
- Not to touch: PR #8, the Arena files, `warlord/forge-new`, Tryyn's Solfege code.
- Cora's recordings stay out of public packages until the owner says otherwise.
- Names: town Vesper, station The 11:40, host Cora, machine Nine, rescue unit Outrider ("Outrider One" on the radio, the menu button stays "Storm Rescue", never as a game title). No real brands or agencies.

## 3. What waits for the owner
1. They have a try-out of the joined build and have not played it yet. **Is it good enough to go public as beta 5?** What they name as faults comes first.
2. Is the new storm sound good enough?
3. May Cora's recordings be in the public download?
4. The tram's line. Suggested to them: along Railway Street and Crown Street, ending before the old street. No answer yet.

## 4. What to do next, in this order
**A. Memory (before beta 5).** A try-out window of the older build 4e8e105, left open since 23:02, held 9.1 GB at 05:54 (7.8 in the graphics process) and 3.6 GB at 08:23 (2.5 in the graphics process). So it does not simply grow, but something made a high peak. Not known: what made it, and whether the joined build still does it. Script memory is fine: 82 MB after each of five visits to Vesper. Watch the graphics process of the joined build in the chase, in free roam, in pause, in the background, and going in and out ten times.

**B. Vesper's streets.** Faults: `handoff/reports/streets-check.md`. Mended after that report, by the builder's word: stuck self-driving truck, line through the picture and stripes, slab behind the truck, van doors, empty streets, headlights, pavement corners, shop windows, trees, lawns before the arch, black arch. Have someone else check all of it, then join. When joining into this branch:
- A test merge clashes in two files, `games/storm-town.js` and `rooms/storm-fields.js`. In `storm-town.js` this branch has `D.free`, `D.early`, its own ZONES and the tram at the far end; the streets have `town/roam-drive.js`. Keep both.
- The mends at the arch in this branch must survive (`handoff/logs/freeroam.md`).
- Semi in the tunnel: 34 of 40 simulated rides had something in the wall before the fix, 0 after. Not seen in a picture.
- Tram: the old street's roadway is 5.7 to 5.9 m, too narrow for tram and truck. Railway Street 10 m, Crown Street 12.5 m, Station Street 9 m, Market Street 10 m.

**C. The garage and rigs.** `handoff/reports/garage.md`, `rigs-and-parts.md`, `damage.md`. A test merge into the joined build clashes in 7 files: `games/storm-cars.js`, `storm-ground.js`, `storm-solid.js`, `storm-tracks.js`, `storm-truck.js`, `storm.js` and `index.html`. The end of `handoff/logs/rigs.md` says what each hook is for. Its join scripts were scratch files on the laptop, so this has to be done by hand. Each rig's own cab hangs on `H.cab.side(id)`. Known: the open engine bay is plain boxes and the roof grille a dotted pattern.

**D. Beta 5** (only after the owner's yes to 3.1). Texts in `handoff/beta5/`, with "TO FILL IN" places. Title "Loudbox 2.2.0 beta 5: Free roam", tag `v2.2.0-beta.5`, pre-release; "latest" stays v2.1.0. Release from this branch's history with `HANDOFF.md` and `handoff/` taken out, not from the laptop's `warlord/freeroam`: that one has laptop paths in old commits.

**E. Then:**
- Six more rescue missions: the rules pass their tests, but nobody has seen them in the game.
- Bringing the painted Vesper to life, piece by piece: `handoff/briefs/vesper-alive.md`.
- Animals: `handoff/briefs/animals-and-life.md`. `warlord/land` clashes in `games/storm-herd.js`, `rooms/storm-fields.js` and `rooms/storm.js`.
- Storm sound, once the owner has said yes: clashes in `games/storm-blows.js` and `rooms/storm.js`.

**Since this was first written (30 Dec, 09:00):** the streets are joined on the laptop (`warlord/freeroam` fa06b54), and one can drive up the railway and over the great train bridge into Vesper (`games/storm-rail.js`). If this branch has no `games/storm-rail.js`, that build has not been sent yet. The owner's new rule: think of the random things a player would find fun or try, and make them work: `handoff/briefs/player-tries.md`.

## 5. Known rough spots in the joined build
- Rescue: orders can change several times in half a minute when the storm is near. 4 of 6 evenings played exactly by the orders ended as "A hard evening". Only five kinds of people.
- Outside: elm leaves too big at 35 to 90 m, trailers nearly all grey, moving cars too alike, poplars change slightly in brightness at about 70 m.
- Cab: dash top and song pages blocky up close, the roof lining changes material above the doors.
- Start 25 to 41 s, and 41 to 49 pictures a second at the lowest detail, on the laptop's Intel chip.
- Only a short piece of Crown Street can be driven in this branch; the rest is in `warlord/vesper-streets`.

**NOT TESTED:** the strong graphics card (look, speed, heat), a controller, sound by ear, a person driving a whole mission, bus and helicopter boarding close up, the real Loudbox.exe with this build. The laptop has shut off hard under graphics load before; the cause is not proven. This build is held to 60 pictures a second.

## 6. How to run and test
- Plain JavaScript and WebGL2, no build step. `index.html` (CRLF line ends, keep them), `server.js` (Deno), `rooms/`, `games/`, `town/`. New files may need `git add -f`.
- `handoff/tools/smoke.js <port> <outdir>`: health check, 17 points. `handoff/tests/roam-28.js`: free roam. `handoff/tests/mission/`: plays a rescue mission doing only what the screen says (start `srv.js`, wait for "ready", then `run.sh first 5 sutter` or `run.sh bridge 11 bluff`). `handoff/tests/arch-drive.js`: the way through the arch.
- They were written for the laptop: paths and ports have to be changed, and `handoff/tools/drive.js` starts Edge on Windows. In the cloud, point it at the Chromium there. **None of them has been run in the cloud.**
- Rules without a browser: `node games/storm-rescue-test.js`. It takes over ten minutes, so run it in the background.
- Use your own port and data folder. Don't use 43117 or 43118: those are the owner's real player.

## 7. What is in `handoff/`
`briefs/` the plans, `reports/` what builders and testers found, `logs/` the builders' notes, `tests/` and `tools/` the scripts, `beta5/` the release texts. Line numbers in them may be off by now.
