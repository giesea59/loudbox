# outside: LOG (branch warlord/outside from 4e8e105, port 43700)
- 29 Dec: BEGUN, part A points 1-4 and 6.
- THE WARLORD, 29 Dec 23:40: the session restarted and cut the builder off. Uncommitted files are that builder's work: git status, git diff, newest files in scratch, go on from there. COMMIT often.
- 29 Dec 23:41: went on after the restart; nothing was uncommitted. Map of the land: scratch/map.png; tests scratch/a1.js (places beside Vesper), a2.js (which draw makes the orbs).
- PLAN (23:50): causes found. Orbs = lamps of the wide land (2191 static, no post, never under a dot, lit by day). Ground: the far mesh rises over z=0 off the roads (up to 70 m W, 16 m under the city); wheels run at 0. River: no bed under the wheels. hills-west runs through a mesa, river/west-south/south node in the river. Mending: side arms of the river close the drivable land (scratch/arms.js, find.js), all flat inside, backdrop houses inside become real ones, houses/trees/lamps outside stand on the real mesh.
- 30 Dec 00:00: SPECKLED/FLICKERING WINDOWS, cause: even() in games/storm-ground.js takes 'flat' off float values; interpolated they differ by a hair per pixel, floor()/dice flip (second window grid, lit/dark). Not z-fighting.
- 30 Dec: test note: the ground WITH river banks (DEEP) is made in the quiet; on the Intel chip the full one needs >70 s. River pictures only count when made.low.ok/full.ok is 1 (kit.js K.fine). River stops the truck (b1.js) and lets it back out.
- 30 Dec: commits 2e3c6f4 (point 4 windows), af87c98 (point 3 by day), next one points 1+2+3 (one piece: the real houses need the flattened ground). OPEN: point 6 (corn hides the truck), drive series, rescue + chase check.
- 30 Dec: corn lane committed. Test spots must be INSIDE (StormRescueWay.outside(rings,..)===0), beyond the river the backdrop lies on top by design. NEXT: towns' ground (dirt/gravel yards, streets), then rescue + chase check, drive series, report.
- 30 Dec: towns' lanes committed. NEXT: rescue/chase/gate check, series, speed, then node tools/war.js down outside and report.
- 30 Dec: 5d0ad83 river seen again. Rescue, chase, arch checked. DONE except: RTX never tested, day look of lamps in town etc. Helper stopped.
- 30 Dec: PART A second half (points 5, 7, 8, look). Trees committed (6 views, tests p/tree.js). NEXT: far tornado (rooms/storm-funnel.js: window + cloud tower, test p/far.js), then merge e2b407f, variety, ground.
- 30 Dec (builder 2, end): points 5, 7, 8 and the look done and committed. Pictures: scratch/o (fc far storm, li dying, ka and fi town, ca cars, tc trees, ch chase). OPEN: small chips drive on the plain ground for a whole drive (gl.hold, games/storm.js frame()), there a mown patch is flat green; two cloud dots show as blocks at 1300 m; the card needs seconds for the storm's program at the start as before; RTX not measured.

## Outside, second round (after the checker)
Mended: the funnel has a walk of its own and is sharp from 130 m to 3 km; crops lie down also when backing up or standing (st.x is the EYE while drawing: use st.car_); real houses by Vesper's arch; Sutter's trailers; far trees are photographed with the few big bunches they have where the photograph takes over; no pale glitter in crowns at 50 m; the straw mat round barns (grassAt: the dry zone ended at m.z 4.99).
Found late: in a rescue NO trailer was drawn (h.lean undefined, 0 * undefined). The big plain houses had hidden it, and between df05df9 and this commit there were invisible walls in Sutter.
Correction: d2da309 says the yard's grass was mended. It was not, its change was at the wrong place and is out again; this commit mends it.
Open: elms' leaves too big at 35-90 m; trailers nearly all grey; tall grass along Sutter's road; garden plants and scarecrow plain; flat dark band in a corn field from outside; far cloud soft on level 0.
Not tested: RTX (look, speed, flicker), real night or rain, controller, a person driving, a whole mission, torn trailers, the blind test.
