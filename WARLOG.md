# Warlog

The running log of the "waves": one branch (`warlord/main`), three new things and the worst bug per wave, every third wave bugs only.
A fresh session can carry on from this file alone. Nothing private belongs in here: this repository is public.

## Carry on from here

- **Started from** tag `v2.1.0` (6853ab8). `main` was eight commits behind it, so `warlord/main` was made from the tag.
- **Ends** 24 December 2026, 11 PM Central, or when the owner says stop. Then finish or shelve the open wave and write the final report.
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
| 1 | Eight new games, "Sounds like this" and the sky map, "Find the line", covers and drawn sleeves, the sleep bug, big libraries, test versions in the updater, readable words over every scene | all merged in the arena (health check 17 of 17, all 42 games open), tested: no crash, no lost music; nine findings (one bad: looking up a line forgets the place in that episode) are being mended, and so are the three things a critic called cheapest (words on pictures, the games' menus, the big stage) |
| 2 | Radio Loudwater, Blend, Fan edit | Radio is half built and waits for the first beta |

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
| B2 | Pictures inside song files are never read: a library of your own files shows only grey discs | 1.0 | wave 1 |
| B3 | A plain grey scroll bar in the "now playing" panel on lower windows | ? | wave 1; the Sound and the watch-list windows still have one |
| B4 | Big libraries: with 5,000 songs the list runs at 14 pictures a second and every song change stalls for a second | 1.0 | mended, wave 1: 134 to 146 pictures a second with 1,000 to 15,000 songs (before: 73, 12 and 4) |
| B5 | Small words over bright or busy scenes can't be read (225 kinds of words in 63 sets under a contrast of 3, many invisible) | 2.0 | mended in the arena: about 25 kinds left, none invisible |
| B6 | With only the helper frozen a playing song stalls when its buffer runs out (83 s) and the notice comes after 110 s | 1.0 | open, small |

## Decisions

- 23 Dec: at most four builders and two testers at once. The week's usage limit is the wall, not the computer; more agents also spoil each other's speed measurements and pile up merges.
- 23 Dec: a wave's testers get a frozen copy of the arena, so merging can go on beside them. Finishing the open wave goes before starting the next one's builders when the usage window runs low.
- 23 Dec: `warlord/main` starts at `v2.1.0`, not at `main`.
- 23 Dec: the strongest model builds and breaks, cheaper ones search.
- 23 Dec: tests use made-up songs and shows with made-up names, so pictures can be shown to anybody.

## Test results

- 23 Dec, everything of wave 1 merged: 17 of 17 checks, song list 237 pictures a second, memory 3.9 MB; all 42 games open, start and close at 92 to 240 pictures a second without an error and without a pause in the music (chess and checkers take 9 seconds to open with three other browsers busy).
- 23 Dec, a real sleep of 23 minutes in the middle of a test: the page was alive afterwards, the browser had paused the music, one press on Play and it went on, the next song too.
- 23 Dec, 18 minutes of restless use until that sleep: no error, no pause, no stall; memory 5 to 33 MB in one step (watch lists and the Acid Trip set get loaded once), flat afterwards.
- 23 Dec, all 63 sets of 2.1.0 with music on: 172 to 177 pictures a second each, no errors, no missing files, the music never stopped.
- 23 Dec, updating 2.1.0 to the arena's version in a sandbox: 6 seconds, likes, volume, equalizer, own titles, the set, half-watched videos and 40 media files unchanged, in the old window and in a new one.
- 23 Dec, 2.1.0 untouched, test copy, Edge 159: 17 of 17 checks pass; song list 176 pictures a second, slowest one 24 ms; memory after a reload 2.8 MB; nothing asked from the internet.

## Not tested, and why

- Anything on a real phone or in the Android app; real loudspeakers and headphones (tests run muted, measured inside the sound chain); macOS and Linux.
