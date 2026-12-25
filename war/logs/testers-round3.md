# Testers, round 3 (25 Dec, cloud, no graphics card)

Two testers who had built nothing, on all branches together. "old" = also in the beta 2 (bb56efd) that runs on the owner's Loudbox.

| # | Where | What | Became |
|---|---|---|---|
| 1 | all rooms, old | page zoom other than 100 %: the picture didn't fill the window, clicks landed beside the songs | mended (lantern: rooms.js), checked at 75, 100, 125 % |
| 2 | Wizard's Study, old | at 20 pictures a second or fewer a book pointed at flew away for good | mended (wizard) |
| 3 | Pirate | the chart ignored the order menu when the songs stayed in the same row | mended (`sorted` in rooms.js + pirate) |
| 4 | Pirate, old | reduced motion: header words without their dark edge | mended for every room (index.html, `.roomon`) |
| 5 | Lantern, West, old | Japanese, Thai and very long words squeezed into one line | mended (`Rooms.lines`) |
| 6 | Pirate | Z swallowed right after a search was cleared | mended |
| 7 | Lantern, old | the keyboard's choice hardly marked | mended: burns bright, rides higher |
| 8 | Clips, old | G in a room or in the sky saved the cover card | mended: the room and the sky are in the clip. In a game it is still the card |
| 9 | Clips, old | a late picture made the clip jump to the cover card | mended: the last picture stays for up to 1.5 s |
| 10 | Wizard's Study | low window: the seek bar ran through the title page | mended |
| 11 | Wizard's Study, old | after the library was read anew the playing book lay on the desk and stood on the shelf | mended |
| 12 | Sky | window 420 wide: the title cut to one letter | mended |
| 13 | Pirate | about 30 finds in a window 1400 to 1700 wide: names about 9 px | OPEN on purpose: the chart shows every find at once, the loupe and the wheel read it. At 2560 wide the names are nearly twice as big. Look at it on the laptop |
| 14 | Clips | G within the first 4 s of an edit saves the scene before it | OPEN on purpose: a clip of under 4 s is worth nothing |

Not proven: speckled patches in the pirate sea in one picture. Look for them on the laptop.

Not tested by anybody: speed, sound by ear, the RTX, 240 Hz, the Loudbox window.

## beta2 after all merges (25 Dec, evening, cloud)
- `room-guard.js`, 70 s each in lantern, pirate, west and wizard, a busy hand on the room all the time: the music never paused, stalled or jumped; listeners and memory stay level.
- `allsets.js`: all 64 sets open with a song playing, no errors. The one "jump" at 178 s is the check itself starting its song again near the end.
- `allgames.js`: 29 games open, start and close without an error. 25 are marked BAD only because the check wants more than 20 pictures a second, which drawing on the processor can't give. Run it again on the laptop.
- `drive.js`: `play()` closes an open room first; after a guard the last room stayed open and the click for a song landed in it.
- `warlord/mobile` is ahead of beta2 (the app, and touch in `sky.js`). Before merging it: look at the sky with a mouse on the PC.
