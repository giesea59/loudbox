# freeroam: LOG (branch warlord/freeroam from warlord/storm 6335a65, port 43930)
- 29 Dec: BEGUN: the join: storm 6335a65 + vesper-road 9a98f18 + rescue 9311767. No rigs.
- THE WARLORD, 29 Dec: THE OWNER CHOSE THE NAME of the rescue unit: OUTRIDER (radio: 'Outrider One'). It replaces 'Vesper Storm Rescue' and 'Porchlight' in every text, sign, badge and voice line. The menu button stays 'Storm Rescue'.
- 29 Dec: THE JOIN STANDS on warlord/freeroam 2387477: storm 6335a65 + vesper-road up to 9a98f18 (not its newer streets) + rescue 9311767. No rigs, no garage. FREE ROAM ITSELF (0b) IS NOT BEGUN.
- Changed besides the joining: games/storm.js way_() = Vesper's way, or null while a rescue is on (V, Enter, forks, its eye and hands rest); the song page gets the keys before the rescue; small lamp board off in a rescue, the rescue's words hidden under the song page; games/storm-town.js draws Crown Street through the cab's windshield and mirror too (q.at, q.tilt, q.back), its words stand at the top now, end() from outside; games/storm-truck.js `inside` is a variable, not `this` (Vesper and the rescue wrap draw/after: the game broke at opening).
## KEYS
| key | chase | rescue | Vesper (on the way, in Crown Street) | song page |
|---|---|---|---|---|
| arrows, WASD, mouse | drive | drive | drive (hands off: drives by itself) | arrows: choose, turn pages |
| Space | look back | look back | look back | types |
| C | cab / outside | same | same | types |
| B | songs | songs | songs | types |
| Tab | songs | next place (Shift: back) | songs | shuts it |
| R | again, back to the road | back on the road, evening goes on | ends the way, new storm | types |
| V | ask for Vesper / not after all | asleep | - | types |
| Enter | - | - (briefing, ending: presses the button) | turns round in Crown Street | plays |
| Q, E | - | horn down, horn out (held) | - | types |
| F | - | winch (held) | - | types |
| M | - | map | - | types |
| 1 to 4 | - | radio: warn, hall, bus, Wren | - | types |
| Escape | pause | shuts the map, else pause | pause | empties the search, then shuts |
Controller: stick/triggers drive, RB or R3 look back, Y cab, Menu pause. Chase: X songs, B again, Back = V, A = Enter. Rescue: X horn down, LB horn out, A winch, Back map, B songs, L3 pressed = back on the road; map open: left/right choose, A X Y RB = radio 1 to 4.
## TESTED (Intel chip, real browser)
smoke 17/17; scratch/h/chase.js (pass, taken, down, R, next song's storm, pause, leave), h/use.js, h/find.js, f/real/break3.js; b/real.js, b/keys.js (27 of 27), b/play.js first 7 towns and bridge 11 city to their ending (steered by a program in fast steps); v/gamein.js there and back, from outside and with CAB=1; v/theme.js (the theme's own drive in, W, walking). No page errors in the last runs.
NOT TESTED: RTX, speed, sound by ear, a real controller (made-up one only), Back and A on it for Vesper, songs picked while in Crown Street, 16:10 and 21:9 after the join, long drives, Vesper's bell.
OPEN: storm rescue opened from a paused chase, then Back: the chase is gone (front menu). Leaving Storm Chasers into the theme Thunderstorm stands still 7 to 10 s on Intel (7.8 s in 6335a65 too). Tail board says STORM in Crown Street. The truck waits about 8 s at the red signal on Intel, first time.
- 29 Dec, free roam builder: BEGUN. First state committed: games/storm-roam.js + small hooks (R_ in games/storm.js, D.free in storm-town.js, Way.spare in storm-rescue-way.js, W.town in rooms/storm-way.js). Tests: scratch/r.
- THE WARLORD, 29 Dec: warlord/storm is FINISHED at 3d9525a (tested, all findings mended; head turns to the storm in the cab, new wheel, dash and doors). Take it in before the testers begin or while mending; turning() in games/storm.js must rest in free roam while the storm is far (wt/storm LOG.md, end).
- THE WARLORD, 29 Dec 22:33: the laptop goes to sleep for a while. COMMIT your state now. If you were cut off: uncommitted files are yours or your predecessor's, go on from there.
- THE WARLORD, 29 Dec: warlord/storm is finished at 3d9525a: take it in (conflict only in games/storm.js); turning() rests in free roam while the storm is far. The tornado must be able to take the truck in free roam (t5.js: 'taken by the storm' FAILED at 4e8e105).
- THE WARLORD, 29 Dec 23:10: the internet dropped at 22:42 and cut off the builder of this step. Its work stands in the commits and in the files here: go on from there (git log, git status, newest files in scratch).
- THE WARLORD, 29 Dec 23:20: the owner played 4e8e105: briefs/outside-29.md. Faults of ground, houses, orbs, trees, grass and far tornado are mended in wt/outside, the rescue missions in wt/rescue2, NOT here. Here: free roam itself. If one can drive into the backdrop near Vesper (truck sinks in a tan surface), keep the player out until wt/outside has mended it.
- THE WARLORD, 29 Dec 23:40: the session restarted and cut the builder off. Uncommitted files are that builder's work: git status, git diff, newest files in scratch, go on from there. COMMIT often.
- THE WARLORD, 30 Dec 00:05: briefs/city-road.md, last section, from the owner: (1) a semi comes out of the wall in the tunnel to Crown Street, (2) the tram needs a real line and room.  wt/vesper-road mends both; testers: drive in through the arch several times and watch for it.
- free roam builder (second), 29/30 Dec: DONE as far as this step goes: 4c426ec (the storm takes whoever drives right up to it: world.reach 5 m in free roam, chase unchanged at -1.5) and the commit after it (Free roam is a yellow button). Final state: scratch/r/t5.js 28 of 28, smoke 17 of 17, b/keys.js without an error. r/long.js 22 min, r/hour.js 60 min in fast steps, r/real.js real time 2560x1600 (pictures r/real), r/visits.js 5 times into Vesper: memory back at 82 MB each time.
- NOT DONE: warlord/storm 3d9525a is NOT taken in (it was asked in URGENT.txt, not in the builder's task): then turning() has to rest in free roam while the storm is far. The player is NOT kept out of the backdrop beside Vesper (reachable at about -1050, -1005; r/back/w1.png): wt/outside mends the land. OUTRIDER names not changed.
- OPEN: 15 to 25 s wait at Vesper's gate on Intel, at EVERY visit (the street is loaded anew). NOT TESTED: RTX, sound by ear, a real controller, a person driving.
- chk (checker, no code changed), 30 Dec, on 1baf05f: rest of the try-out checked. Scripts, texts and pictures in scratch/chk (hud, mission, theme, faults, extra). ENDED, browsers closed, helper on 43930 left on.
- THIRD builder (mend), 30 Dec 02:05: BEGUN: taking in warlord/storm 3d9525a, warlord/cab 0e5db2f (the door), warlord/outside 5d0ad83, then the testers' findings. Scratch: scratch/m.
- mend (third builder), 30 Dec: IN: storm 3d9525a + cab 0e5db2f (real doors) + outside 5d0ad83 + rescue2 a2fb334. MENDED and tested (scratch/play m1 to m4): arch from every lane, tram at the far end, no land traffic by the arch, nobody gets out of the land (84 drives), R never behind the arch.
- mend (third builder), 30 Dec: DONE at the commit b54bbc1. IN: storm 3d9525a, cab 38c31a6 (real doors), outside b2ae5c0 (land, houses, trees, far storm), rescue2 a2fb334. NOT IN: vesper-road's new streets, rigs/garage, outside's later work.
  Changed by me: games/storm-town.js (funnel into the arch, tram at -13.6, D.early() fetches the street sooner), rooms/storm-vesper.js (gate_: no land traffic on the way to the arch), games/storm-roam.js (V frees itself, spot kept, city() only in the street, R never behind the arch), storm-hud.js (search ranking), storm.js, storm-rescue-play.js (Q.cab, Q.note).
  FOR wt/vesper-road's JOIN: the funnel, gate_ and beside()/city() must survive or be made again with roam-drive.js.
  Tests scratch/play/m1 to m9, r/t5.js 28 of 28, smoke 17 of 17, h/chase.js, res/obey.js first.
  OPEN: rescue 'first' seed 4: about two minutes of standing at the Flats' flares before the last two climb on; eye inside a house when the truck slides along it (-454, -1793); from behind one can drive through the railway arch; Crown Street is 23 m, then the tram.
