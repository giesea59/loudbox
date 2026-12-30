# Vesper's traffic without a browser

Runs the town's own files (`town/roam-net.js`, `roam-live.js`, `roam-drive.js`) and the game's own truck in Node. No card, no browser, nothing to install.

- `node out.js 25 1 theme` or `game`: 25 drives from the curb in Lower Crown Street out of town. `small` is the traffic of a weak chip. `root=/other/checkout` runs another version of the town.
- `node town.js 5 1 352,60`: five minutes of traffic round a place, without the truck: longest stand, cars inside one another.
- `cat *.txt | node sum.js` adds up several runs.

The signals are read out of `roam-city.js`, so a new crossing needs no second list. The two pilots in `sim.js` are copies of the ones in `rooms/storm-door.js` and `games/storm-town.js`.
