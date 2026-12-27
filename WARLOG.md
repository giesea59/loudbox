# Warlog

The running log of the "waves": one branch (`warlord/main`), three new things and the worst bug per wave, every third wave bugs only.
A fresh session can carry on from this file alone. Nothing private belongs in here: this repository is public.

## Carry on from here

- **Started from** tag `v2.1.0` (6853ab8). `main` was eight commits behind it, so `warlord/main` was made from the tag.
- **No end date** since 24 December: the owner wants it to go on, at a pace that leaves usage for their other projects (NOTES.md in the war room has the line for the week).
- **Off limits:** the owner's installed copy (its folder is read-only for us), their songs, likes and settings; force-pushes, rewritten history, deleted tags or releases; spending money; the Solfege code of a friend (no written permission yet); friend play (pull request 8) until the owner has tried it; an Android release (it can't be tested here).
- **The war room** is a folder of its own, `%USERPROFILE%\Loudbox-War` (not in the repo):
  - `repo` this clone, always on `warlord/main`. Only the Warlord merges.
  - `wt/<name>` one worktree per builder with its own made-up songs, videos, data and port. `node tools/war.js` makes, starts, stops and removes them.
  - `wt/arena` (branch `warlord/arena`, local, port 43300) is where finished work meets first: merge, health check, then the two testers. Builders of the next wave start from it, so nobody waits for the slowest one. `warlord/main` gets the branches one by one after the testers.
  - `tools/smoke.js <port> <outdir>` the health check (17 checks, 20 s). `tools/drive.js` a real browser with real clicks, and `guard()`, which writes down every stop, stall or jump of the music.
  - `tools/rehearse.js` a release tried out without GitHub: `zip` makes it and searches every file (songs, keys, names, paths), `clean` installs it into an empty sandbox, `update` lets a filled 2.1.0 update itself and compares likes, settings and every song to the byte.
  - `tools/test-updates.js` the updater against a pretend GitHub, `tools/contrast.js` how readable every word is over every scene, `tools/desk.ps1` an invisible desktop: test copies run there, so no window ever opens on the owner's screen.
  - `tools/shift.js` the long tests in one go, for pauses: `tools/ladder.js` climbs the arena's history merge by merge with a health check at every step (that is how `warlord/main` gets one branch at a time), then all games, all sets, readability and 40 minutes of restless use.
  - `tools/allgames.js` opens, plays and closes every game; `tools/soak.js` hours of restless use, measured (it survives a sleeping computer); `tools/wait.js` and `tools/reports.js` say who has reported.
  - `GOBLIN.md` the rules every builder and tester gets. `MISSION.md` the owner's orders, word for word.
  - `lab` the games' workshop: `next/` (games being raised, WORLD.md, BAR.md), `games3d/` (Blender scripts), `art/`, `parts8/<game>/LOG.md` (where each game stands).
- **Every wave:** pick, build (at most four builders, own worktrees), break (two testers who didn't build it), fix (two rounds, then shelve), merge one branch at a time with a health check after each, polish what a critic finds cheap, write this file, commit, push, beta, report, next wave.

## Status

| Wave | What | State |
|---|---|---|
| 1 | Eight new games, "Sounds like this" and the sky map, "Find the line", covers and drawn sleeves, the sleep bug, big libraries, test versions in the updater, readable words over every scene, new menus for all 42 games, the big stage | all merged here, step by step, each step with a health check; two test rounds done (11 and 2 faults, all mended); **out since 23 Dec, 14:04 as [2.2.0-beta.1](https://github.com/giesea59/loudbox/releases/tag/v2.2.0-beta.1)**, a test version, "latest" stayed v2.1.0 |
| 2 | Night radio The 11:40 (host Cora, town Vesper), Blend, Cut to the music, speed of the list | in 2.2.0-beta.2 |
| 3 | bugs, speed, memory, consistency only, then the first stable 2.2.0 if all five gates hold | all ten points and five of the testers' findings are in 2.2.0-beta.2; the stable 2.2.0 waits until people have used it |
| 4 | **Asked for by the owner on 23 Dec: other sets show the songs in their own way, more going on in the sky** | four rooms are built (Wild West, Wizard's Study, Pirate Storm, Lantern Festival) and the livelier sky; the owner looked at them on 25 Dec and everything they named was built the same day, by the laptop in the morning and a cloud session in the afternoon. In 2.2.0-beta.2, with a new archery range and bow. In work since 26 Dec: five more bows, themes one can tell apart, the sky as a theme, the menu as the town itself (first its look). Still to build: Classic (record crates), Mad Lab (jars) |
| 5 | Cut to the music round 2, tug of war with photographed people, brick breaker's glass hall, sing for points | briefs are ready; they wait behind the rooms |
| 6 | bugs only, then the first stable 2.2.0 | after 2.2.0-beta.2 |
| later | Bass Hills, The band (both wait for pictures), scene maker, channels, song court | |

## Backlog

Points from 1 to 10. Risk: 10 is dangerous. Checked against the code of 2.1.0 on 23 December: none of these existed. (u) = unhinged.

| # | Idea | Part | Wow | Daily | Risk | State |
|---|---|---|---|---|---|---|
| 1 | **Eight new games in one town:** street race, downhill, chess, checkers, brick breaker, tug of war, name that song, fastest finger | games | 9 | 6 | 4 | wave 1 |
| 2 | **Sounds like this:** Loudbox listens to every song once and finds the ones that fit together; a sky map of the whole library to fly through | library | 9 | 9 | 4 | wave 1 |
| 3 | **Fan edit:** pick a show or film you have, and Loudbox cuts it to the beat of the song, live | videos, scenes | 10 | 5 | 5 | next |
| 4 | **Blend:** songs run into each other like a DJ mixed them, beat on beat | sound | 8 | 9 | 5 | next |
| 5 | **Sing for points:** the microphone follows your voice along the real melody, with a score and duets | karaoke | 9 | 6 | 5 | |
| 6 | **Find the line:** type what somebody said, jump to that second of that episode | videos | 8 | 8 | 3 | wave 1 |
| 7 | **Radio Loudwater** (u): a night host talks between your songs, knows your habits and judges them; adverts and traffic news from the town | sound | 9 | 4 | 3 | next |
| 8 | **Scene maker:** drop in any photo, brush over the water, the fire, the lamps, the sky, and it comes alive with the music | scenes | 10 | 6 | 6 | |
| 9 | **The band:** a real band on a stage plays your song; the drummer hits the song's own kicks and snares | scenes | 10 | 5 | 7 | |
| 10 | **Song court** (u): the song you always skip goes on trial, your listening history testifies | library | 8 | 6 | 2 | |
| 11 | **Channels:** your shows as TV channels with a guide; something is always on | videos | 7 | 8 | 3 | |
| 12 | **Next door** (u): the song from the bathroom at the party, a car boot, the bottom of a pool, an empty stadium | sound | 7 | 5 | 2 | |
| 13 | **Party buzzers:** name that song for the whole room, the phones are the buzzers | parties | 8 | 6 | 5 | |
| 14 | **Frankensong** (u): the voice of one song on the drums of another and the bass of a third | sound | 9 | 3 | 6 | |
| 15 | **Record player:** grab the record and scratch with the real sound; it spins down when you pause | sound, scenes | 8 | 4 | 4 | |
| 16 | **Covers:** the picture inside a song file is shown; a song without one gets a poster drawn from its own beat | library | 6 | 9 | 2 | wave 1 (first half) |
| 17 | **Word by word:** lyrics light up word for word | karaoke | 7 | 7 | 4 | |
| 18 | **Dance floor:** every party guest gets a dancer on the big screen and moves it from the phone | parties | 8 | 5 | 6 | |
| 19 | **Library doctor:** finds doubles, broken files and missing names, and mends them with a click | library | 4 | 9 | 4 | |
| 20 | **Rough morning** (u): the alarm only stops when you win a round of a game | games | 6 | 5 | 2 | |
| 21 | **Carry on:** start on the PC, go on at the same second on the phone | phone | 6 | 7 | 5 | |
| 22 | **Chop shop:** the song cut on its beats onto sixteen keys; play it, record it, keep it | sound | 8 | 3 | 4 | |
| 23 | **Kazoo choir** (u): the singer replaced by kazoos that hit every note | karaoke | 7 | 1 | 4 | |
| 24 | **Peek:** a small picture over the video's time bar where the mouse is | videos | 5 | 8 | 3 | |
| 25 | **Train:** a workout whose hard parts start on the drops | sound | 6 | 5 | 4 | |
| 26 | **Dust** (u): songs you haven't played for months gather dust; blow into the microphone to clean them | library | 7 | 3 | 2 | |
| 27 | **Crate:** flip through your records in a wooden box with the mouse | library | 7 | 5 | 5 | |
| 29 | **Test versions:** a switch in Customize, More; whoever wants gets the betas | updates | 3 | 6 | 3 | wave 1 |
| 30 | **Tug of war with people like in a photo**, brick breaker with stained glass windows as walls (pictures are there) | games | 7 | 3 | 4 | |
| 28 | **Play along:** the chords of the song run past while it plays | karaoke | 6 | 4 | 6 | |

## Known bugs

| # | Bug | Since | State |
|---|---|---|---|
| B1 | The helper closes itself when the computer wakes from sleep: the player goes dead until it's opened again | 1.0 | mended, wave 1; the page itself was seen to survive a real sleep of 23 minutes |
| B2 | Pictures inside song files are never read: a library of your own files shows only grey discs | 1.0 | mended, wave 1 |
| B3 | A plain grey scroll bar in the "now playing" panel on lower windows | ? | wave 1; the Sound and the watch-list windows still have one |
| B4 | Big libraries: with 5,000 songs the list runs at 14 pictures a second and every song change stalls for a second | 1.0 | mended, wave 1: 134 to 146 pictures a second with 1,000 to 15,000 songs (before: 73, 12 and 4) |
| B5 | Small words over bright or busy scenes can't be read (225 kinds of words in 63 sets under a contrast of 3, many invisible) | 2.0 | mended, wave 1: songs 32 to 5 kinds, albums 78 to 1, mixes 45 to 2; the rest are four sets that draw their effect in front of the words (B8) |
| B7 | Two windows with storages of their own (a browser and Loudbox.exe) could lose the last likes and settings: the copy went to the helper every 20 seconds, and a window that was only opened counted as newer | 1.4 | mended, wave 1; found by the update rehearsal. Left: both open and both changed at the same time, then the later one wins as a whole |
| B8 | Smoke, ink, lava lamp and caustics draw their effect in front of the words | 2.0 | mended, 2.2.0-beta.2 |
| B11 | Over heavy moving scenes the song list draws fewer pictures a second than 2.1.0 when something else uses the graphics card too (Alley: 90 against 170 to 200 at rest, 50 against 75 to 84 while scrolling; 10 to 35 % in the others). Alone on the card it stays over 200 at rest. Cause not found; it is not the faces under the words | 2.2 beta 1 | the worst known bug: wave 2 |
| B12 | Older games hold the page for 0.3 to 0.65 seconds the first time they open (pool, coin pusher, bowling, air hockey, boxing, gallery) | 2.0 | mended, 2.2.0-beta.2 (pool and the coin pusher still stop the picture for a second or two) |
| B13 | A game controller lying on the desk can press Play in a game's menu | 2.1 | mended, 2.2.0-beta.2 |
| B9 | On windows about 1100 wide the player bar's labels touch, and with the radio the buttons at the top wrap into two rows; at 1067x667 (page size 150 %) the player bar covers the list in framed sets | 2.1 | mended, 2.2.0-beta.2 |
| B10 | Memory rises once by 30 MB in the first minutes of restless use, then stays | 2.1 | mended, 2.2.0-beta.2 |
| B14 | Street race, only in the simplified street for slow machines and phones: the shine of the lamps on the wet road sometimes ends in a straight edge. Seen three times with the pictures held at 30 a second on the big card, not once on the small one; the full street has no such edge | 2.2 beta | mended, 2.2.0-beta.2 (40 pictures over 740 m, no straight edge) |
| B15 | The gap between two songs grew from about 61 to 112 ms (without crossfade) | 2.2 beta | mended, 2.2.0-beta.2 (0 to 59 ms at the end of a song, 35 to 56 by key, as in 2.1.0) |
| B16 | After the graphics card was lost (sleep, a new driver) three of the four rooms, the sky and the games stay black; the wizard's room comes back | 2.2 beta | mended, 2.2.0-beta.2 (card lost twice in two minutes: rooms, sky and games all came back, the music never stopped) |
| B17 | Memory grows over many games and sets (3.7 to 61.7 MB after 8 games and 14 sets) | ? | mended, 2.2.0-beta.2: a game put away is given back after five minutes |
| B18 | The music stopped once for 0.7 seconds when the sky opened (one of 262 rounds) | 2.2 beta | mended, 2.2.0-beta.2: the sky and the games wait for a song that is just beginning |
| B6 | With only the helper frozen a playing song stalls when its buffer runs out (83 s) and the notice comes after 110 s | 1.0 | mended, 2.2.0-beta.2: the notice comes after a quarter of a minute, also over games and films |
| B19 | After the sleep timer a song that had broken off started again by itself; a window could stay deaf after a hiccup of the helper; pool against a friend on their phone showed a table that stood still; dealing cards broke the Casino's toy | 2.1 and 2.2 beta | mended, 2.2.0-beta.2; found by the testers of wave 3 |
| B20 | Pirate Storm opened on a bare table for 1 to 8 seconds on a small graphics chip | 2.2 beta | mended, 2.2.0-beta.2: a room is shown only when all of it is there, the plain list stays and works until then |
| B21 | The clock behind the moving sets starts again every hour, the picture probably jumps then (read in the code, not watched) | 2.0 | open |
| B22 | On the sea chart in a window of 1100x700 the names get tiny from about 95 finds on | 2.2 beta | open, small |

## Decisions

- 23 Dec, 11:30 PM: the connection was gone from 2:35 PM to 11:20 PM, all builders stopped, nothing was lost. The owner's two requests (themes, sky) go before the rest of the backlog.
- 23 Dec: a test version is cut with `node tools/publish.js <version> <notes> "<title>" --really`: final zip, clean install, update rehearsal in the real window, tag, upload, checksum, "latest" unchanged. It stops at the first thing that isn't right.
- 23 Dec: at most four builders and two testers at once. The week's usage limit is the wall, not the computer; more agents also spoil each other's speed measurements and pile up merges.
- 23 Dec: a wave's testers get a frozen copy of the arena, so merging can go on beside them. Finishing the open wave goes before starting the next one's builders when the usage window runs low.
- 23 Dec: `warlord/main` starts at `v2.1.0`, not at `main`.
- 23 Dec: the strongest model builds and breaks, cheaper ones search.
- 23 Dec: tests use made-up songs and shows with made-up names, so pictures can be shown to anybody.

## Test results

- 26 Dec, 2.2.0-beta.2 as it came out (8a02724): 17 of 17 checks, two windows, all 64 sets with music (no error, no pause), clean install and the update from 2.1.0 in the real window from the very zip. The update rehearsal now also waits until the installer has ended by itself (7 seconds); before, it could end the installer's own check and leave a message box behind.
- 25 Dec, two testers on wave 3 (117ca39), about two hours in a real browser: 150 changes of song, a helper frozen and ended, the card lost twice, 24 quick openings of games; 4 bad and 5 small faults, the bad ones mended.
- 25 Dec, everything for 2.2.0-beta.2 together (4d38190), on the laptop with its own graphics card and 3,000 songs: 17 of 17 checks, 225 to 239 pictures a second in the song list; the four rooms and the sky used for 45 to 64 seconds each (search, skips, list, set change) without one pause of the music; all 42 games opened, played and closed twice, no error; Street race driven with keys alone and by two on the big card; updating an older test copy keeps likes and 129 settings. Found by looking: white specks on the storm sea of Pirate Storm (the hollows of the waves were cut flat and mirrored the lamp), mended, measured 5.3 before and 1.7 after in the same place.
- 23 Dec, second test round on the finished wave: the street race did not open a second time in one window (mended; now every game is opened twice in the same window by `tools/allgames.js`: 42 of 42), a game opened on its Options when they had been left open (mended). Everything of 2.1.0 held: 23 checks of playing, a party with two guests, share codes, settings written by 2.1.0 read value by value, the big stage in 16 sets, words in 23 looks at three sizes. Slower over heavy scenes: B11.
- 23 Dec, the update rehearsal in the real window (Loudbox.exe of 2.1.0 on an invisible desktop, driven like a person would): likes, volume, equalizer, own titles, the set, plays and the half-watched video are all there after the update, in the same window and in a new browser; 40 media files unchanged to the byte.
- 23 Dec, two windows against each other (`tools/two-windows.js`): two likes made half a second before closing survive another window opening in between (the version before lost them: 5 likes became 3).
- 23 Dec, all 42 games really played for some seconds after the new menus (seen on pictures): no error, the music never stopped except where name that song does it on purpose.
- 23 Dec, 40 minutes of restless use (261 rounds): no error, no pause, no stall.
- 23 Dec, 19 merges climbed one by one: each passes check.js and the 17 checks of smoke.js.
- 23 Dec, first test round: two testers, 11 faults, the worst one an empty song list after scrolling when the page was zoomed; all mended.
- 23 Dec, everything of wave 1 merged: 17 of 17 checks, song list 237 pictures a second, memory 3.9 MB; all 42 games open, start and close at 92 to 240 pictures a second without an error and without a pause in the music (chess and checkers take 9 seconds to open with three other browsers busy).
- 23 Dec, a real sleep of 23 minutes in the middle of a test: the page was alive afterwards, the browser had paused the music, one press on Play and it went on, the next song too.
- 23 Dec, 18 minutes of restless use until that sleep: no error, no pause, no stall; memory 5 to 33 MB in one step (watch lists and the Acid Trip set get loaded once), flat afterwards.
- 23 Dec, all 63 sets of 2.1.0 with music on: 172 to 177 pictures a second each, no errors, no missing files, the music never stopped.
- 23 Dec, updating 2.1.0 to the arena's version in a sandbox: 6 seconds, likes, volume, equalizer, own titles, the set, half-watched videos and 40 media files unchanged, in the old window and in a new one.
- 23 Dec, 2.1.0 untouched, test copy, Edge 159: 17 of 17 checks pass; song list 176 pictures a second, slowest one 24 ms; memory after a reload 2.8 MB; nothing asked from the internet.

## Not tested, and why

- Anything on a real phone or in the Android app; real loudspeakers and headphones (tests run muted, measured inside the sound chain); macOS and Linux.

## 2.2.0-beta.3, the small one (26 December, night)

The owner asked for something to try tonight, so the finished parts came out before the big ones. In it: five bows with their ways to play, the picker, The Sky as a set, lighter sets, the map's way back and a ship that never stands still, voices that check what's inside, an archery computer that can be beaten, plays counted by what was heard. Still in the works for beta 4: the video editor, Street race with new driving, sounds, streets, a garage and the first new car, the town as a menu, the last round on the bows. NOT TESTED on the joined version: a full round by two outside testers (still owed), the graphics card beyond a short look, ears, the real voice download.
