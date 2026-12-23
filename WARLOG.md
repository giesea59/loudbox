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
  - `tools/smoke.js <port> <outdir>` the health check (17 checks, 20 s). `tools/drive.js` a real browser with real clicks, and `guard()`, which writes down every stop, stall or jump of the music.
  - `GOBLIN.md` the rules every builder and tester gets. `MISSION.md` the owner's orders, word for word.
  - `lab` the games' workshop: `next/` (games being raised, WORLD.md, BAR.md), `games3d/` (Blender scripts), `art/`, `parts8/<game>/LOG.md` (where each game stands).
- **Every wave:** pick, build (at most four builders, own worktrees), break (two testers who didn't build it), fix (two rounds, then shelve), merge one branch at a time with a health check after each, polish what a critic finds cheap, write this file, commit, push, beta, report, next wave.

## Status

| Wave | What | State |
|---|---|---|
| 1 | Eight new games, "Sounds like this" and the sky map, "Find the line", covers from the files, the sleep bug | building |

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
| 28 | **Play along:** the chords of the song run past while it plays | karaoke | 6 | 4 | 6 | |

## Known bugs

| # | Bug | Since | State |
|---|---|---|---|
| B1 | The helper closes itself when the computer wakes from sleep: the player goes dead until it's opened again | 1.0 | fix written and tested, wave 1 |
| B2 | Pictures inside song files are never read: a library of your own files shows only grey discs | 1.0 | wave 1 |
| B3 | A plain grey scroll bar in the "now playing" panel on lower windows | ? | open |

## Decisions

- 23 Dec: `warlord/main` starts at `v2.1.0`, not at `main`.
- 23 Dec: the strongest model builds and breaks, cheaper ones search.
- 23 Dec: tests use made-up songs and shows with made-up names, so pictures can be shown to anybody.

## Test results

- 23 Dec, 2.1.0 untouched, test copy, Edge 159: 17 of 17 checks pass; song list 176 pictures a second, slowest one 24 ms; memory after a reload 2.8 MB; nothing asked from the internet.

## Not tested, and why

- Anything on a real phone or in the Android app; real loudspeakers and headphones (tests run muted, measured inside the sound chain); macOS and Linux.
