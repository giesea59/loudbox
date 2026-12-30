# rescue2: LOG (branch warlord/rescue2 from 4e8e105, port 43936)
- 29 Dec: BEGUN: briefs/outside-29.md PART B. Plan: one safe place (Ridge School, node 'hills' moved to -2600,-1450), first storm not before 5:00, one order at a time with marks on road and map, the truck gets a rescue bed (cargo, rack bars, dish, lamp board off; benches, step, handrails), climbing by two-bone sums for hands and feet.
- THE WARLORD, 29 Dec 23:40: the session restarted and cut the builder off. Uncommitted files are that builder's work: git status, git diff, newest files in scratch, go on from there. COMMIT often.

## STATE (30 Dec 2026): PART B done on warlord/rescue2, first version, not merged
Missions
- First Light: a tornado is coming to Sutter, where hardly anybody has a cellar, so the people are brought to the school on the ridge before it comes. Then the same in the next town on its way, the Flats or Harlow.
- Cut Off: a wreck shuts the road out of Pine Bluff, a fallen tree the road out of Sutter, and the tornado takes one of the two. The roads are cleared with the winch so that people and bus get through to the school.
Changed
- Ridge School (node hills, moved to -2600,-1450, new road cross-hills) is the ONLY drop place; 608 m from every way of the storm; lit, yard, buses, cars, helpers, helicopter. No town takes people any more.
- First town reached at 5:13 at the earliest (400 evenings), open missions 8:35 to 13:22, on average 12:25 and 11:49.
- One order at a time with its reason, flares at the stop, arrow signs, way on the map; the chosen town comes first; a wreck is announced before one reaches it; radio keys shown only when they are of use.
- New storm-rescue-ride.js: walk to the tailgate, ladder with rails, hands and feet by two-bone reach, sit, off again the same way. One after the other.
- Somebody waiting at a white light now stands at the kerb (before, the truck could stop and never be near enough).
Hooks outside games/storm-rescue*.js
- index.html: 'storm-rescue-ride' in the GX.storm list, before 'storm-rescue-play' (CRLF)
- games/storm-truck.js: mesh keeps ib, d, v; bed(on) swaps the load on the bed in and out
- rooms/storm-fields.js: live() leaves people with p.led alone; Yd.person takes joints
- free roam shares the node 'hills': the school building itself is only built in a rescue
Checks
- storm-rescue-test.js checks: all ok. All 8 missions x 14: 15 of 15 gates. The two open ones x 60: 14 of 15.
- RED: "looking at the storm ... worth something": in the open missions never looking still gets 99 % (First Light 30.3 against 30.2, Cut Off 23.2 against 23.9). Longer sight and more belief were tried and did not help; taken back. With one storm and one fork a look has little to tell.
- Browser (Intel, scratch/obey.js: does only what the glass says): both missions start to end, no errors. scratch/real2.js: real clicks and keys, leaving, chase, free roam, music kept playing.
Weak / not tested
- seen and played on the Intel chip only; frame rate not measured; controller, sound by ear, the RTX: not tested
- the bus and Wren loading people: not looked at closely; the other six missions only as sums, not in the picture
- school and other See-things cast no real shadow; door still says STORM WATCH, not Outrider
- the last seconds before the end: whoever is still on the truck counts as fetched
- the test driver leaves the street now and then; not a fault of the game
- the guide is only fair, not clever: First Light seed 9, it went to the white lights in Sutter while the storm turned to Harlow, where 0 of 17 were saved (17 of 44 in all). lead()'s score() in storm-rescue-play.js should weigh a town after the turn higher
- "61 people there have no car" (after the horn) counts everybody waiting, not only those without a car: the words are too narrow

## MEND after the check of a2fb334 (30 Dec 2026)
- Guide: plan(), cross(), stand() in storm-rescue-play.js. Every way is reckoned against where the radar thinks the storm may be; another road, or flares to wait at, or "Get out of the storm's way". "Nobody lies in its way" only when it is so.
- Street: turn round, flares at the far end, sorted houses that heard; "Back to X it is too late" said once. One box right, panel left = the order's town (or the school).
- Bus: not taken from a town where it is needed without a second press; radio tips by who is hit first.
- Tree, wreck, pole hold a truck. Truck is pinned while somebody is on the ladder. Reach 27 m. Horn reach 64 to 78 m (the back row at 56 m never heard it over a loud song: the four minutes of horn).
- FOUND: trailers were never drawn (NaN), and the word 'home_' made the land draw a two-storey house in their place, on the shut bridge and at the school. Now 'bar_' (not drawn, only solid). Free roam gains by it, too.
- FOUND: false winding road with a yellow line where two roads meet: mapOf() in rooms/storm-fields.js mixed left and right sides. Mended for every crossing.
- JOIN with wt/freeroam b54bbc1: conflict only in storm-rescue-way.js: take freeroam's side both times, then (1) route(..., ok, okE = null) with "|| okE && !okE(e)" behind the test of ok, (2) 'home_' to 'bar_' everywhere.
- Test: scratch/n/run.sh <mission> <seed> <town> with srv.js running: does only what the glass says.
