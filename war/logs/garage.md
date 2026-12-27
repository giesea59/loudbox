# The garage of Street race (branch warlord/garage, port 43845). Newest at the bottom.
Brief: briefs/garage.md. Own files: games/race-garage.js (all of it), later the workshop's mesh and pictures (games/race-shop*).
## 26 Dec, start
- Read brief, race26, bar, racedrive's log, race.js, race-drive.js, race-cars.js, parlor.js (table), index.html (backup and joining of settings).
- Decisions: money is never stored, it is worked out: income and losses counted per window (the higher number wins when two windows join), minus what was paid for what one owns. So joining never doubles and never loses.
  The worth of a car is its measured lap (a computer driver alone, flat out, no mistakes), in seconds; classes are cut from that number.
- Next: the economy and the ladder as data and functions + simulation.
## Step 1 stands: the book (games/race-garage.js, first half)
- Money = income counted per window minus what was paid for what one owns. index.html: STATE_KEYS has 'loudbox-race-garage', stJoinG joins two copies (higher count, later choice), a window whose garage is gone or broken takes the helper's. Test: scratch/book.js (all fine).
- Worth = a lap measured by lapOf (20 ms on a computer, in bites). scratch/steps.js: 504 single steps, 490 make the lap quicker, the other 14 change nothing (at most .02 s).
- Next: scratch/hours.js, a new driver's evenings simulated with the model person; tune prices, pay, levels.

**From the Warlord, 16:10: THE LAPTOP IS SHUT AT ABOUT 16:25. Commit what runs NOW (small commits, files by name), write your next step into this log, start nothing that takes longer than a few minutes, no render or long test after 16:20. Whoever goes on afterwards reads this log first.**

## 26 Dec, evening, in the cloud: a new builder
- Read all of it. The book rewritten: the loss of a sale stands in the thing's own entry (before: a counter of its own; two windows that sold or raced the same thing lost money). A window whose garage vanished takes a new name for its count. Cars of a newer version stay paid for. A gift that was bought before gives its price back. A private window keeps it while it's open.
- scratch/keep/kit.js (street, driving and garage without a page), book.js: 241,596 checks over 2,000 random stories with up to four windows and the helper between them, all fine. The same test on the old file finds four faults.
- Next: person.js (the model person), hours.js (a new driver's evenings), tuning.
- 26 Dec 19:59 (the Warlord): the computer restarted; the open edits are committed as work in progress. Go on from there.
## Step 2 stands (numbers), step 3 (the menu) is written, not yet tried through
- scratch/keep/person.js: the model person (200 ms late, keys on or off, now and then the wrong moment; new, middling, good) in a whole race run like race.js. People differ by 5 to 25 % from what a car is worth, so no fixed pace of the others can be fair to all.
- DECISION: the book keeps how you drive ("form": your race time against what the car is worth, corrected after every race) and on Normal the others drive about as well as you do; Easy 3.4 % slower, Hard 1.6 % quicker, the same in every class. Said openly in the menu. level.js: a middling person wins 33 to 50 % on Normal in every class, Easy about 85 %.
- hours.js (scratch/keep/hours-1.txt, hours-2.txt): the ladder takes 5.5 to 6.6 h (six drivers simulated: 5.0 h on Easy, 7.0 h for somebody who never learns); worst race of a new driver brings 85 to 150, the cheapest part costs 100. Races without touching a wall are one lap now (before 8 to 14 tries in vain).
- Prices per step 150, 750, 1800, 3300, 5500 (times .65 to 1.35 by part). Evenings worth 51.6, 49.6, 48.5, 47.8, 47.2, 46.6, 46.1.
- race-garage.js second half: RaceGarage.open: the door, seven pages, the counting. race.js: hooks only. parlor.js: one line, B on a controller does what Escape does on a game's own page.
- Next: merge warlord/race, numbers again, try the menu through, then the workshop (games/race-shop.js).
- 26 Dec, 20:15 merged warlord/race (e7f1b02 line). race.js: theirs plus my hooks. sky() asks the garage first (GA.street()), reset() changes the street when it has to; the form is only learned on a dry street. Worth of every car and the 33 to 38 % on Normal are the same after the merge. The menu runs in the real page (scratch/keep/g.js on top of race-kit.js). Next: look at all pages, then race-shop.js.
- Step 4 begun: games/race-shop.js (room, glass, street, cloths, camera) + race-shop-*.webp. Made by scratch/keep/bake.js + bake.cpp.txt (a path tracer: g++ -O3 -march=native -ffast-math -pthread), pack.py.txt, tex.py.txt. First pictures stand. Weight now helps a little everywhere (race-drive.js tune(): +.4 % grip, +1 % brakes a step; before, the steps did nothing in a car full of parts), laps measured again; steps.js: 540 of 540 steps make the lap quicker; hours.js 5.4 h.
- Next: less noise in the baked light, lamps of parked cars off, more light on the car's side; then pages, count, phone.
- 26 Dec 21:18 (the Warlord): the computer restarted again; the open edits are committed as work in progress.
- 26 Dec, 21:20 merged 3c983e9. race.js: record() names the best time alone by challenge, street and car (dry + Marten keeps the old name); no record when the street was changed on the way. The final bake (40 samples) is under way. Keys still held at the finish press nothing in the counting.
- The final light is baked and in.
- The final light is baked and in.
- A whole evening race in the real page: started out of the garage, driven, counted, paid. Fault found: c.n was the car's normal already (the counts were lost), now c.tally.
- Step 5: all pages on a phone, 390x844 and 844x390 (level 0), looked at. Next: every click, key and controller; pictures; check, smoke, two-windows.

FROM THE LAPTOP, 26 Dec, 21:50 (the Warlord, afa4ad3 on the big card, level 2, 2560x1440): superb, keep it. Three small things: (1) the baked light is grainy on the pegboard and round the neon sign (dark specks); (2) the neon's mirror on the Marten's bumper is a hard little rainbow block; (3) with the parts page open the numbers lie over the car's dark wheel: a little more shade behind them.
- The laptop's three remarks: (1) the grain is gone with the finer bake (dd59c42, after what the laptop saw); (2) the gap under the door and the sign are blurred and dimmed in race-shop-round.webp; (3) more shade behind the words.
- clicks.js: the whole garage by real clicks, arrows and Enter, and a made-up controller: see the end of the log for its result. Fault mended: the paint page put the focus on the first color instead of the car's own.
- check.js fine, smoke.js PASS 17, two-windows.js all ok but the one line the tool can't do here. clicks.js ALL FINE. levels-1.txt: middling wins 21 to 54 % (mean 39) on Normal from class E to S.
- Third round of mends under way: the hoist and the work lamp out of the camera's way, softer window, new bake.
- FAULT FOUND AND MENDED (windows.js, the real player with two profiles): a garage deleted or broken while a window ran was copied to the helper as nothing, and everybody's money was gone. index.html: stGarage() puts back what the window saw last. windows.js now ALL FINE.
- 26 Dec, 23:40 merged 470216a. The Shrike: SPEC grip 1.375, rain .6 (laps 50.15 to 43.95, as hard to drive as the Marten); it can only be won (CARS.won: 'rafa'); Rafa drives it and shows up in four races of the first four evenings (rafa? in EVENINGS). dress(look, up) turns steps into RaceCars.KIT names: tires -> wheels B, C and wide arches, engine -> hood1, engine or turbo -> pipe1, suspension -> drop and lip, brakes -> caliper color. The tall wing is stock. race.js: my lift trick is out again (KIT.drop does it).
- Options, Players: 'What you race in': my own car or any stock car (the Shrike first), paid as the lowest class. clicks.js ALL FINE, book.js fine, hours.js 5.6 h.
- Pictures of the end in scratch/show (looked at): garage-shrike, garage-shrike-no-words, upgrades-before, upgrades-after, evenings, counting, on the street. Small, for the car builder: the Shrike's front lip is lit white by its own headlights.
- Merged warlord/race again (ae3d17a, the testers' faults mended), no conflict.
- 26 Dec 23:29 (the Warlord): paused for beta 3; open edits, if any, are committed as work in progress. Go on from there.
