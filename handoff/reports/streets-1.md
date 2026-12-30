STREETS, part 1 of 3: finished and committed on warlord/vesper-road, last commit 6d27785. Nothing is pushed and the working tree is clean.

**NOT DONE, needs your decision**
While I worked, `wt/vesper-road/URGENT.txt` and the last section of `briefs/city-road.md` ("Added 30 Dec, 00:05") appeared. They ask for two things: the semi that comes out of the tunnel wall, first and as its own commit for beta 5, and a real tram line. They reached me as files, not as my assigned step, so I started neither.
- **A lead on the semi, from reading only, not reproduced:** `rooms/storm-vesper.js` line 181 creates the chase traffic, including the kind 'truck'. The brief itself says free roam's own traffic has only pickups and sedans.
- **The remark about vehicle doors in first person** belongs to wt/storm. I did not touch it.

**STREETS ONE CAN DRIVE NOW: 3574 m, of which 2146 m are new**
- **Already there:** Lower Crown Street, Railway Street west and east, Crown Street, Mill Street, the gate.
- **New:**
  - Station Street east with the station, running on into River Row along the river (666 m)
  - Upper Crown Street, with the lit tower at its end (377 m)
  - Tower Square, a loop round the tower (250 m)
  - Station Street west (326 m)
  - Lantern Place, a loop round a bandstand with lantern strings and bare trees (178 m)
  - Neon Alley, narrow and paved with setts (349 m)
- There are 6 crossings with lights. Railway Street, Mill Street, Station Street and Neon Alley make rings, so one can drive round.
- An earlier builder had laid out Station Street east, River Row, upper Crown Street and Tower Square. I took them over uncommitted, repaired them and gave them light. Station Street west, Lantern Place and Neon Alley are mine.

**MAP AND PICTURES** (2560 px wide, except 59, which is 1600x900)
- WAR/wt/vesper-road/scratch/show/50-map-of-the-streets.png
- WAR/wt/vesper-road/scratch/show/51-lantern-place.png
- WAR/wt/vesper-road/scratch/show/52-neon-alley.png
- WAR/wt/vesper-road/scratch/show/53-station-street-west.png
- WAR/wt/vesper-road/scratch/show/54-upper-crown-street-and-the-tower.png
- WAR/wt/vesper-road/scratch/show/55-tower-square.png
- WAR/wt/vesper-road/scratch/show/56-river-row.png
- WAR/wt/vesper-road/scratch/show/57-station-street-east.png
- WAR/wt/vesper-road/scratch/show/58-lantern-place-from-the-corner.png
- WAR/wt/vesper-road/scratch/show/59-driving-in-from-the-storm.png

All but 54 were taken before the sign repair below. In 57 the PAWN sign still looks cut; take a new picture before showing it.

**FAULTS FOUND AND MENDED**
- Walls were black where two pieces of town meet.
- Lantern Place was not drawn at all, because the code took everything west of 76 m for the old street.
- Hanging signs flickered into their boards or turned black from a distance.
- The self-driving truck ran into queues standing behind a bend. It could also stand for ever because of people on the pavement in a bend, or cars turning left.

**NUMBERS**

Speed on the Intel chip at 1600x900, camera driven at 11 m/s, programs warmed up first with `heat()`:

| Drive | Middle | 95% under | Longest |
|---|---|---|---|
| Crown Street, Station Street west, Lantern Place, Neon Alley | 18 ms | 29 ms | 79 ms |
| Station Street east and River Row | 17 ms | 24 ms | 57 ms |
| Upper Crown Street and Tower Square | 22 ms | 37 ms | 81 ms |

- The first drive was cut off by the time limit at 1030 of 1162 m, so the last 130 m of the alley are missing from it.
- Several earlier runs were much rougher (95% under 71 to 138 ms), on the old streets as well. I take that for other load on the laptop, but did not prove it.
- Without `heat()` there are two freezes of 1.4 to 2.9 s. The calls to it are in the Storm Chasers code; it must stay that way.
- **Loading:** a piece comes at 240 m and goes at 330 m. The town is compact, so up to 15 of the 16 pieces are loaded at once.
- **Memory:** the page's script memory was 420 to 620 MB over the runs. I did not compare it with the state before, so the brief's limit of 0.5 GB more is NOT TESTED. Memory on the graphics card was not measured either.
- **Files:** the town's files are 66 MB in all.

Driving and traffic, simulated without a picture:
- **Truck by itself:** after the repair 270 of 270 drives arrived, with one 5 cm brush against a van. 54 more drives with the later version had no contact with a car or person.
- **Known small touch:** about 5 cm at the curb in Lower Crown Street on every parking drive. It was there before.
- **Worst possible driver:** 10 runs, nobody touched, nearest 0.30 m.
- **Traffic:** two final runs, no car touched another, a parked car or a wall. The longest wait was 58 s.

In the real test browser Storm Chasers drives in through the gate and parks, at 18 ms and without errors. `check.js` is fine and smoke passes 17 of 17.

**HOOK FOR wt/storm** (also in LOG.md)
- No new hook is needed.
- One wish: `games/storm-town.js` line 42 also calls `A.most(...)` while the truck drives itself. That can still stop it in a bend for somebody on the pavement. It should pass `true` as the 5th argument in that case. I did not change that file.

**OPEN**
- The bare stone of the tower has faint green and yellow stains, probably from the compressed light picture.
- Puddles in Neon Alley have some straight edges.
- The spot check for gaps in the walls was read in full only before the alley's bend was changed. After that I saw only the end of its output.

**NOT TESTED**
- Free roam on foot in the new streets, and getting out of the truck there
- Steering by hand through the new streets in the browser
- Driving Storm Chasers itself through the new streets (it was only driven in by the old way, to the curb)
- Controller, sound in the new streets, the RTX chip, the real Loudbox.exe
- The repair on the vans' back doors, close up
- A blind test of the pictures

**TO REPORT**
- One of my check scripts went over the 2 GB limit for a few seconds (2241 MB). After the repair no baking step passed 1.8 GB.
- A stray test of mine (holes.js, node, process 34028) was still listed as running when I last saw its status. Stopping it with `taskkill` was refused, and I did not work around that. It has an end of its own, but please check it.