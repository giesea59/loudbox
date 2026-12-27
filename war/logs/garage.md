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
