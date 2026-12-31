# HANDOFF: Loudbox, Storm Chasers and Vesper

Written 30 December 2026. For whoever goes on in the cloud. Everything needed is on GitHub; the laptop isn't.
`WAR/` in the notes means the work folder on the laptop: those pictures and scratch files are NOT here.

## 1. Start here
1. Check out `warlord/handoff`. It is the newest joined build: free roam, the cab, the land outside Vesper, the rescue missions, 5.7 km of streets in Vesper, the train bridge, and the garage with its four rigs. Plus this file and `handoff/`.
2. Read `handoff/BAR.md`, the owner's quality bar, word for word: it decides when something is done. (`handoff/WORLD.md` belongs to it.) Then read sections 2 (rules) and 4 (what to do next).
3. Work on a new branch `claude/<name>`. Don't push to `warlord/*` or `main`.

| Branch | What it is | State |
|---|---|---|
| `warlord/handoff` | joined build, the base for everything | see section 8 for what was checked on it |
| `warlord/rigs` | the garage as it was built, before the join | finished and joined; only for looking things up |
| `warlord/stormsound` | the new storm sound | waits for the owner's ear; don't join before their yes |
| `warlord/land` | cows, birds, other animals, pasture | paused halfway; last commit is unfinished work |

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
1. Beta 5 is public (section 12). They have the same build as a try-out. What they name as faults comes first.
2. Is the new storm sound good enough?
3. May Cora's recordings be in the public download?
4. The tram's line. Suggested to them: along Railway Street and Crown Street, ending before the old street. No answer yet.

## 4. What to do next, in this order
**A. Memory: DONE in the cloud** (`claude/loudbox-memory`, 70c524a) and joined here. Counted at 2560x1440 on the top level: Vesper 4476 to 2401 MB, free roam 1242 to 887, garage 1398 to 930. Only open: measuring it on the laptop's strong card, steps in `share/memcheck/README.md`. That is the PC session's job.

**B. Vesper's streets** are joined. Open: a long wait of the self-driving truck behind a waiting car at Railway and Crown Street on the way out (56 s seen once, cause not found); the tram has no real line and no room (old street 5.7 to 5.9 m wide, Railway Street 10 m, Crown Street 12.5 m, Station Street 9 m, Market Street 10 m); the semi in the tunnel wall was mended (34 of 40 simulated rides before, 0 after) but not seen again in a picture; heavy stains on the pale houses, box-shaped trees; about 15 s, at worst 35 s, at the red signal on a weak chip. Good test spots and what they are for: `handoff/tests/`. Vesper lies on the land's own ground: whatever the land does (river, props, wind) has to be switched off in the streets (`town.on && town.a > 4` in `games/storm.js`).

**C. The garage and rigs** are joined; the join scripts as they were run are in `handoff/join/`. Own dashboards: DONE (`claude/loudbox-rig-cabs`, 139ae0e), joined here. Open: how fast damage comes (the owner should feel it first); anchors and armor cover the Cricket's lettering; crumpled bumpers fold in zigzags. Car types need a line in `BOX`, `KG`, `TOP` and `PANEL` in `games/storm-cars.js`, or the game breaks where a wreck is laid.

**D. Beta 5: DONE**, public since 31 December (section 12). Do not publish it again and do not move its tag. How it was planned: (only after the owner's yes to 3.1). Texts in `handoff/beta5/`, with "TO FILL IN" places. Title "Loudbox 2.2.0 beta 5: Free roam", tag `v2.2.0-beta.5`, pre-release; "latest" stays v2.1.0. Release from this branch's history with `HANDOFF.md` and `handoff/` taken out, not from the laptop's `warlord/freeroam`: that one has laptop paths in old commits.

**E. Then:**
- Six more rescue missions: the rules pass their tests, but nobody has seen them in the game.
- Bringing the painted Vesper to life, piece by piece: `handoff/briefs/vesper-alive.md`.
- Animals: `handoff/briefs/animals-and-life.md`. `warlord/land` clashes in `games/storm-herd.js`, `rooms/storm-fields.js` and `rooms/storm.js`.
- Storm sound, once the owner has said yes: clashes in `games/storm-blows.js` and `rooms/storm.js`.

The owner's rule since 30 Dec: think of the random things a player would find fun or try, and make them work: `handoff/briefs/player-tries.md`.

## 5. Known rough spots in the joined build
- Rescue: orders can change several times in half a minute when the storm is near. 4 of 6 evenings played exactly by the orders ended as "A hard evening". Only five kinds of people.
- Outside: elm leaves too big at 35 to 90 m, trailers nearly all grey, moving cars too alike, poplars change slightly in brightness at about 70 m.
- Cab: dash top and song pages blocky up close, the roof lining changes material above the doors.
- Start 25 to 41 s, and 41 to 49 pictures a second at the lowest detail, on the laptop's Intel chip.
- Memory: about 9 GB in the graphics process was measured before Duet's savings (see A). Not measured again on the laptop yet.

**NOT TESTED:** the strong graphics card (look, speed, heat), a controller, sound by ear, a person driving a whole mission, bus and helicopter boarding close up, the real Loudbox.exe with this build. The laptop has shut off hard under graphics load before; the cause is not proven. This build is held to 60 pictures a second.

## 6. How to run and test
- Plain JavaScript and WebGL2, no build step. `index.html` (CRLF line ends, keep them), `server.js` (Deno), `rooms/`, `games/`, `town/`. New files may need `git add -f`.
- `handoff/tools/smoke.js <port> <outdir>`: health check, 17 points. `handoff/tests/roam-28.js`: free roam. `handoff/tests/mission/`: plays a rescue mission doing only what the screen says (start `srv.js`, wait for "ready", then `run.sh first 5 sutter` or `run.sh bridge 11 bluff`). `handoff/tests/arch-drive.js`: the way through the arch.
- They were written for the laptop: paths and ports have to be changed, and `handoff/tools/drive.js` starts Edge on Windows. In the cloud, point it at the Chromium there. **None of them has been run in the cloud.**
- Rules without a browser: `node games/storm-rescue-test.js`. It takes over ten minutes, so run it in the background.
- Use your own port and data folder. Don't use 43117 or 43118: those are the owner's real player.

## 7. What is in `handoff/`
`briefs/` the plans, `reports/` what builders and testers found, `logs/` the builders' notes, `tests/` and `tools/` the scripts, `beta5/` the release texts. Line numbers in them may be off by now.

## 8. What was checked on this build
Health check 17 of 17, free roam 28 of 28. All four rigs drove by script in free roam, on the train bridge and into Vesper without an error. Every meter of every lane in Vesper was checked for the land's river. The self-driving truck drove from Linden Street back towards the arch without getting stuck.

Both rescue missions were played to the end by script on this build: First Light 33 people home, Cut Off 21, no errors.

**NOT TESTED:** winch, anchors and flood in free roam, the strong graphics card, a controller, sound by ear, a phone, a person playing for an hour.

## 9. Added on 30 December, afternoon (read this first)
Asked for by the owner: a map one can mark, controller support that works, a truck that doesn't always land on its wheels, less jank on the train tracks.
- **Map:** `games/storm-map.js`, pictures `storm-map.webp` (land) and `storm-map-city.webp` (Vesper). Small one only in the outside view (the owner's wish: in the cab there is the radar), M opens the big one. Marks, names, "Show me the way", "Drive there". Reviewed once, all findings fixed.
- **Controller:** `games/storm-pad.js`. Steam types and clicks along with a controller (left stick = arrow keys, and the down arrow is the brake): that took the gas away. Such keys and clicks are now ignored. Every button has one job, listed on the "Controller" page in the pause menu. The owner plays with a DualSense Edge.
- **Landings:** `games/storm.js`, `fly()`, `springs()`, `lying()`. About four of ten falls end on the side or the roof; gas or steering rocks it up again.
- **Train tracks:** `games/storm-rail.js`. The wheels feel the bank. The bridge can now be driven to y -1235 and ends in Foundry Street at the same spot, in the same direction (`D.enter` in `games/storm-town.js`).
- **The tornado takes what stands in its way:** a standing truck used to be pushed aside by the storm's own wind (`stay_` and `T.grab` in `games/storm.js`, `ground()`; it takes hold only within some 12 m of the funnel, so that a close pass stays possible); other drivers are lifted too (`move()` in the same file, `traffic()` in `games/storm-roam.js`). In rescue missions the other cars stay safe on purpose.
- **Checked:** controller 25 of 25 (a made-up one, no real controller), free roam 28 of 28, player 17 of 17, map on the land 15 of 15 and in the city 3 of 3, storm on a standing truck 5 of 5, storm on other cars in free roam and chase. Two whole rescue missions ran to their end. Two reviews (controller, landings and tracks; the tornado) found 21 faults, all fixed. NOT TESTED: a real controller, the horn by ear, a strong graphics card.

## 10. Joined from the cloud on 30 December
- `claude/loudbox-rig-cabs` (139ae0e): own cabs for Cricket, Otter and Anvil; the Otter swims.
- `claude/loudbox-memory` (70c524a): pictures packed on the graphics card, what is out of sight is given back.
- `claude/loudbox-vesper-traffic` (242d1e7): the left turns, and the plan of the whole town (`town/vesper-plan.js`, `share/roam/model/`).
They are all in this build, word by word merged with the map, the controller, the landings and the tornado. Joined up to the commits named above. `claude/loudbox-vesper-traffic` goes on (the harbor) and `claude/loudbox-night-out` (the bar) is new: neither's later work is in here yet. `games/storm-map.js` belongs to the PC session. All four cabs were driven in the real game on the laptop's Intel chip without an error. Still NOT TESTED: the strong graphics card, sounds by ear, a real controller.

### Also new in this build
- The right stick turns the head in every cab (`sideways()` in `games/storm.js` keeps it from turning past the painted cab).
- The camera behind the truck no longer dodges. Things between it and the truck are seen through: `seeT` / `seeW` in the land's shaders (`rooms/storm.js`), set in `picture()` in `games/storm.js`. A new shader for something that stands in the land needs the same line.

- Lantern Lane opens again from the painted town (0f51cad, the same line as 3b7b8c0 in the cloud). `tests/lane.js` goes in and out the way a person does; run it whenever `town/roam.js` changes.

## 11. Where it stands, 30 December 16:30 (the laptop goes to sleep now)
- This build (0f51cad) passed the full tests and is in the owner's try-out. New since section 10: the stick turns the head in the cabs, the camera behind the truck goes round nothing, Lantern Lane opens again from the town (thanks for 3b7b8c0).
- A showcase film was being made (`tests/film.js`, one scene per call); the PC session finishes it.
- **Next on the PC, please don't start these in the cloud:** 1. a switch that keeps the music playing with the lid closed on battery (Windows' own lid setting, put back afterwards, also after a crash), 2. a new phone app: the released one is still 2.1.0, no 2.2 beta carried one, and the signing key is only on the laptop.
- Phones: the PC side passed the app's own steps (`tests/phoneapp.js`: pair, library, songs, resume). Anything that changes `phone/phone-server.js` or `phone/control.js` should keep that test good.
- Not joined here yet: later work on `claude/loudbox-vesper-traffic` (harbor) and `claude/loudbox-night-out` (bar). Go on with those.

## 12. Beta 5 is public, 31 December 05:42

- https://github.com/giesea59/loudbox/releases/tag/v2.2.0-beta.5, a pre-release; "latest" stays v2.1.0. Nothing went to main.
- It is commit 0899f63 on `warlord/beta5`: the cloud's aa423aa + dc60b6f (the bridge stays solid behind the truck; aa423aa still shows a grainy patch there) + 0899f63 (music can go on with the laptop's lid closed, off by default). The owner said yes to that build. Start new work from `warlord/beta5` or from this branch, not from aa423aa.
- Loudbox.zip has the SHA-256 6deecca5f245a265beb009b1f192a71bafb606a39c0b5cedd5bc3557b001da20. It is not the cloud's package (421ffb23...), which never reached the laptop.
- The text is the owner's, with one line changed at their word: the hard shut-offs of the laptop are not mentioned, people are asked to report heat, slowness and shut-offs. `handoff/beta5/notes.md` is an old draft and was not used.
- Passed: the full tests on the laptop, the search of the package, a fresh install, updates from 2.1.0 and beta 4. Asked against the real GitHub: beta 4 is offered beta 5, 2.1.0 is not.
- NOT TESTED: the bar played by a person, a real controller, a real lid closed with music on, sounds by ear, a strong graphics card, whether songs play on the phone.
- Next on the laptop: a new phone app (signed with the existing key, which only exists there).

## 13. One world, joined on the laptop, 31 December 07:00

- This branch is now `warlord/one-world`: beta 5 (0899f63) + `claude/loudbox-one-world` (a4a9ebf). Go on from here.
- **The Last Round is switched ON here (`LAST_ROUND = true` in index.html), for the owner's try-out only.** Beta 5 went out with false. A public build needs false again, or the owner's yes to the bar.
- The bar ran in a real browser for the first time (laptop, Intel chip, 1600 x 900): drive in, E, walk to the counter, Esc and back, 60 pictures a second at the wheel, on foot and inside, no errors. The test is `handoff/tests/bar.js`.
- **Done here, please do not start it:** the vehicle one gets out of is the one that was driven (`RoamTruck(..., rig)` in town/roam-truck.js: model, parts, both colors dot by dot, lettering, plate; StormBar knows its size). Test: `handoff/tests/rigpark.js otter signal belt`, then look at the pictures.
- **Done here: the controller on foot** (`pads` in games/night-out.js, called from `pads()` in games/storm.js through `B.pads` in games/storm-bar.js). Left stick walks, right looks, Cross / Square / Triangle / Up are the lines on the screen, R2 and L2 the fists, R1 shoves, Circle dodges, jumps and steps away, L1 drinks, Options pauses. Getting out: stand still before the bar, Cross. Hints name the controller's own buttons (`said_`: a new hint about the mouse needs its line there). Tests: `handoff/tests/barpad.js`, `bargames.js`. NOT TESTED: a real controller, a whole fight.
- Full tests passed on ca9d999, 31 December 07:45; one handbrake failure in a first run did not come back in three repeats. In `bargames.js` pool or darts can be taken by guests: the test frees only pool.
- The truck is reached from 4.7 m (a car may be parked between).

## 14. 31 December, afternoon (from the PC)
- `b3458aa` is the state to go on from. New: the parked vehicle is the driven one; 603 bar lines with `rain|`, `storm|`, `late|`, `cell|` in front of those that need it (`games/night-words.js`); the bar opens on a second try; the dashboard's lettering is cut in (`cut_` in rooms/storm.js); in the storm theme nobody drives through the truck from behind (`handoff/tests/lane2.js`); phone app 2.2.0-beta.5 builds.
- Beta 5 is on the owner's PC. Not tested: the new app on a real phone, the head-on crash in the theme, a real controller, sounds by ear.
- GPT got `GPT.md` and has done its jobs 1 and 3. Job 2 there (rescue calls in free roam) is open: whoever takes it writes it down here first.
