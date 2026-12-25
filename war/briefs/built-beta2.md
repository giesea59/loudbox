# What the builders say about their own work for beta 2, and where they would attack it

## blend
**Works:** Blend is built, switched from Sound (under Crossfade) and from quick search; the test copy is stopped. Only two things keep this from "done": one change was slightly louder than its songs alone, and the look was checked in 3 of the 9 set-and-size combinations.

Final run on the last engine code, 22 recorded changes (813 s), tapped before the limiter:
- **On the beat:** 12 pairs, 166 kick pairs; medians 1.3 to 8.8 ms, worst 18.1 ms.
- **Other moves:** 5 cuts on the drop, 3 slow fades, 1 echo, 1 filter wash.
- **Dead air:** none; the quietest 50 ms is -41.9 dB, where the songs themselves go down to -41.4 dB.
- **Tempo afterwards:** exactly 1 in all 22.
- **Music guard:** ok in all 22, no page errors.

Blend off is unchanged against the page before Blend (f46f2ed), on 3 pairs with a 4 s crossfade and with none. I compared three cases: never switched on, on then off, and the setting flipped without the switch.
- **Fader curves:** within 0.011.
- **Fade start and length:** within 0.08 s.
- **Level of a song alone:** within 0.01 dB.
- **Silence with no fade:** the same, within 0.02 s.

19 of 19 edge cases pass, played for real:
- album in order, repeat one, A-B loop, sleep at end of song;
- speed 1.25, and speed changed mid-blend;
- skip mid-blend, skip while the next song waits, click on the time bar;
- queue changed while waiting, space-bar pause, pause from outside;
- 40 s of music, next song can't be opened, one song on repeat all, last song;
- Blend off mid-blend, video opened mid-blend, parts of a song (plan only).

Switching Blend on and off 20 times leaves the heap at 3.7 to 3.8 MB with nodes and listeners unchanged. The page draws 240 pictures a second during a blend. Smoke says PASS, 17 checks.

**Not done:** - **"Never louder" is missed by a hair.** The peak during a change is up to 0.3 dB over the louder song alone, and the loudest 0.4 s up to 0.6 dB over. In one pair (Six Miles of Neon into 夜の港) the limiter moved 0.12 dB during the blend while it was at 0 for both songs alone.
- **The look was checked in three combinations, not nine:** default at 1600x900, Daylight at 1100x700, Grand Voyage at 2560x1440.
- **The audio clock stuttered by one block 5 times in 813 s of recording.** Measured separately it is a -3/+3 ms pair with no samples lost, once in 291 s with Blend; without Blend there was one 8 ms jump at the start. I did not find the cause.
- **Albums played in order get no blend and no crossfade.** That is my predecessor's decision, kept: the songs simply follow each other.
- **A song that failed to open is not blended into again** until another one fails or the page reloads.
- **The first batch of the final proof ran one commit before the tip.** The later commit only touches skipping a song Blend had taken from the list but not yet started, and I did not test that case directly; three edge tests and smoke were rerun on the tip.
- **No entry in the help window,** since there is no new key.

**Not tested:** NOT TESTED:
- How it sounds to human ears. Everything here is measurement.
- Real music: swing, live drummers, tempo changes, long intros. The test songs have exact tempos.
- Split parts of a song actually playing through a blend; only the plan was checked (no tempo matching when parts are on).
- Party votes or a phone choosing the next song, radio and live streams, podcasts with a resume point, songs over 20 minutes. These are handled in code as a plain fade or no blend.
- The desktop scene mode (Blend is off there by code), the mini player window and full screen during a blend.
- A reduced-motion picture; the rule exists (the covers cross-fade instead of sliding) but I did not look at it.
- Long sessions of hours, and a slow disk where the next song loads late.
- The real Loudbox.exe window and the Android app.

**How to break it:** - **Real songs.** The beat grid is fitted to kicks and snares of made-up songs with exact tempos. Try a live recording, a song that speeds up, swing, a song with no drums, or a wrong double/half-time guess. The fallback is "never settled on the beat" and another move, but a confidently wrong grid would give a train wreck.
- **Pitch kept (3 to 8 % tempo difference).** The browser's stretch moves kicks by 6 to 34 ms depending on the song; a listening worklet corrects it. This is the weakest part: worst 18.1 ms here. Try bass-heavy songs without clear kicks.
- **A slow machine or a busy page.** The lock loop runs on a 25 ms timer and reads `currentTime`. Under heavy load (a game open, a hidden throttled window, a minimised app) the lock may never settle or may drift during the mix.
- **Next song loading late** (network drive, huge FLAC), right at the cue point.
- **Fast actions:** skip twice within 100 ms during a blend, toggle Blend while a song is cued, change speed during the tempo glide, seek back into the old song's last seconds right after a blend.
- **The next song changing under it:** party votes or shuffle with repeat-all at the end of the list (the next song is unknown until taken), or the queue edited in the same quarter second as the hand-over.
- **Skip-silence edits** (`store.edits`) that move a song's end after the plan was made.
- **Very quiet classical endings** into a loud start; check the loudness there.
- **An album in order whose songs do not run into each other:** it gets a hard change.

## bugs
**Works:** Points 1-9 were built and committed by the goblin before me (cut off by the 0:57 stop); I checked the files were whole and did the final runs, changing no code.
- check.js fine; smoke.js PASS, 17 checks.
- Ten-minute soak: 13 kinds of clicks, 36-37 times each; guard ok (0 pauses, stalls, jumps), 0 errors.
- two-windows.js PASS, 17 checks, on the second run.
- allgames 0 2 and 1 2: all 42 games open, close and reopen, no errors, no missing files.
- fit.js, 64 sets at 1100x700, 1000x700, 1067x667: header one row, nothing touching except Alike|Lyrics 5.8 px (sakura, pond).
- Leak test (watch lists, More menu, effect sets, chess 20 times each, race 10): listeners 414 -> 418, nodes 5432 -> 5590.
From the log: contrast smoke 1.29 -> 4.87, ink 1.11 -> 3.76, lava 1.02 -> 5.59, caustics 2.48 -> 5.59; sideways bar 0 of 1200 frames; race shows its picture from 0.25 s instead of 2.4 s black; Acid Trip keeps 1.8 MB instead of 38.2.

**Not done:** - allgames never said "0 bad": each run marks one game BAD for speed only (race 25-51, ski 34, shootout 34 fps), a different one each time. Test browsers draw on the Intel chip since 1 AM; on the big card the three give 173-174 fps.
- allgames part 0 counts 1 music pause: name that song stops the music for its quiz. Not compared with the code before this branch.
- two-windows.js failed 3 old checks on the first run: the test browser drops a localStorage write made 450 ms before close() in 2 of 5 tries (scratch/flush.js, a key the player never touches). A real window closed that fast could lose a like the same way.
- Point 10 (the unexplained skip): not caught in 98 tries, nothing changed.
- Header words still weak: casino "Stats" 2.41, comic 2.6, arcade 2.5.
- An unlike can come back when the other open window still has the like.
- No "hidden songs" key exists, so nothing is merged there.
- metal showed "page wider 2" once in fit.js; not reproducible, and no scroll bar can appear.

**Not tested:** - Soak heap went 3.7 -> 61.7 MB after 8 games and 14 sets; not split up and not compared with the code before this branch.
- I did not re-run the per-point before/after tests (contrast, pad, open, mem, gone, q4); those numbers are the earlier goblin's, from the log.
- No real game controller (made-up navigator.getGamepads only).
- No real second Loudbox.exe window; two-window merge was only tried in test browsers.
- Light and painted sets at 2560x1440 for the watch-list cards: pictures exist only for classic, comic, voyage at 1600x900 and classic at 1100x700.
- The 150 % page size was tried as 1067x667 and with look.zoom, not on a real 1600x1000 screen.

**How to break it:** - Two windows: unlike a song in one while the other still has it liked (it comes back); edit the same song's title in both; kill a window within half a second of a like; three windows; a helper that answers slowly while both save.
- spillWords: page size 150 %, very long titles, the Albums and Videos views, fast scrolling and resizing in smoke/ink while a song changes; watch frames per second on a weak chip.
- fitShelf: widths between 1000 and 1240 with the radio on, a long playlist name, page size 125 %, keyboard-only use of the More menu, sets with frames at 1067x667.
- Controller: a real pad with a drifting stick, and one plugged in while the menu is already up.
- Loading cover: close a game while the cover fades, open a second game at once, reduced motion.
- Visualizer: leave and re-enter Acid Trip right at the one-minute mark while a crossfade runs.
- Memory after many different games in one long session (61.7 MB in my soak, unexplained).

## the sky
**Works:** All on branch warlord/sky2, 3,062 invented songs unless said.
- THIRD LOOK taken over (ring-fix, dark-fix) and its leftovers mended: the hole's shadow edge now comes from the true impact distance (no dotted rim), one thin ring of light, bent stars read with four taps, the thin second disc image fades instead of dotting; from far it is no black blob (the copy of the sky behind it was too small, that was the dark halo). Small planets get detail to the pixel, lacy clouds, land relief; sunlit ring has body and lines.
- SECOND LOOK: the sky keeps what you look at. f1.js: in orbit busy=true, 0 re-layouts inside, 1 after going home; forced set in orbit keeps open=1.00 and the planet within 11 px; changed data at a sun: sun stays at 800,450. Planets and moons grow out of a point and the dark, never see-through.
- Sun keeps colour and shape at any exposure; system seen from higher so planets show a lit half.
- Level by the graphics card's clock. fps: RTX 1707x1000 whole 174, system 176 (det 6, 3414x2000 inside), ringed planet 160, hole 175, drift 174. Intel 1600x900: 103, 99, 73, 88, 76.
- Guard: 601.9 s of Drift, 10 songs, 0 pauses, 0 stalls, 0 jumps (before the level code); 90 s again with final code, ok.
- Memory: 20 openings 4.8 -> 5.2 MB, nodes and listeners unchanged.
- Keyboard: Tab order complete, period steps and speaks, Enter goes, Escape steps back then closes; reduced motion: camera still, no Drift.
- Smoke PASS, 17 checks.

**Not done:** - Moons on the night side are plain black discs; planets under about 10 px read as coloured beads; sea-planet continents are still flat from 60 px away.
- The comet picture is badly framed (comet small, system cut at the bottom edge).
- A level change shows as a small pop of detail; on the Intel chip heavy views drop to det 2, no lens, scale .85 to hold 73+ fps, and at 2560x1440 that chip only reached 46 to 61 fps in the earlier run (not re-measured after the last level change).
- "Half of today's cost when nothing moves" was not measured again.
- The 600 s guard ran before the level code; only 90 s were repeated with the final code.
- The pictures named s1-*-default are really the Northern and Pirate sets (the test copy had kept the set); the classic set is shown by the wall-*.png files instead.
- After reduced motion hid the Drift button and the keyboard fix (planets reachable after arriving at a sun), k1.js was not run again.

**Not tested:** - The top level on the owner's real screen (DPR 1.5, 240 Hz): only one headless RTX run at DPR 1.
- Carry-over while the real library is being heard for 90 minutes: only a forced set() and a changed-data test.
- Light and painted sets were judged only at 1600x900; the 1100x700 and 2560x1440 files exist but were not looked at.
- The keyboard path to planets inside a system after the ringL fix, and the hidden Drift button under reduced motion.
- Rest cost (t10.js), the satellite, constellations, double stars and pulsars after this start's shader changes.
- wall-all, wall-system, wall-sunny, wall-hole, wall-holefar and wall-small were taken but not opened after the last change (their c5 to c8 forerunners were).

**How to break it:** - The level: fly quickly between the whole view and a ringed planet on a weak chip and watch for detail popping or the sharpness pumping; a 30 Hz display or a capped browser makes "under 48 a second" true while the card is idle, so it may step down for nothing. On a DPR 1 screen with a strong card it goes to 4x the pixels: watch memory and heat.
- Carry-over: let the library really be re-heard while sitting in orbit for a long time (the sky never updates until you leave), then go home and see whether suns jump; press "Let it out" at the hole and watch the orbiting songs re-shuffle.
- The hole: look at it face-on and edge-on, and with a bright sun right behind it; the second disc image is cut by a 2x2 pixel test and may show steps; pixels off the window are read from the clamped edge.
- Opening a system slowly at its edge: planets swell from a point, hover there and see whether names and click targets match the small ball.
- Sun gain: a sun covered by a planet, and the drop's flare, now that the disc is held at 2.7 times white.
- Reduced motion switched on while the sky is open.

