STREETS part 3 of 3: done. Everything is committed on warlord/vesper-road (5 commits, e38e959..d69255f) and nothing is pushed. The relayed message about vehicle doors in first person belongs to wt/storm; I did not touch it.

## Streets one can drive now
Three new streets, 1118 m. The town now has 5681 m in all.
- **Foundry Street (441 m):** leaves Station Street under the railway's iron arches, passes a fire station with two engines in open bays and a bell foundry, and ends facing a theatre.
- **Theatre Row (118 m):** runs from the Meridian theatre to Tower Square, with the tower straight ahead and a hotel on the way.
- **Garden Street (559 m):** seven mansion blocks opposite a garden with a lit palm house, a long pool, firs and beeches. It leads back into Foundry Street.

They join Station Street and Tower Square. There are four new crossings with lights, parked cars, lamps, street plates and people. The new streets load in six pieces of their own.

## Also mended
- **Traffic lights, whole town:** they looked unlit in every picture I checked, including one from part 2. Cars obeyed them, but nobody could see them. They light up now. I saw one red light in a picture; amber and green are NOT TESTED by eye.
- **Self-driving truck:** it turned left in front of oncoming cars and once got jammed for good. It now gives way. Cars also wait longer for a fast truck.

## Numbers
| What | Result |
|---|---|
| Self-driving, busiest routes, before the fix | 18 of 270 drives touched a car |
| The same after the fix | 0 of 390 |
| All 19 ways through the town | all arrive; no person touched |
| Traffic, 10 min on each of three routes after the fix | no car touched another |
| Reckless driver aiming at people, 10 min from each new street | nobody touched, nearest 0.42 m |
| Intel chip, 1600x900, first 1026 m of the test drive | middle 18 ms, 95 of 100 under 33 ms, longest 71 ms, no freezes |
| Intel chip, Theatre Row and the stretch before it (232 m) | middle 17 ms, 95 of 100 under 31 ms, longest 68 ms, no freezes |
| Page memory while driving | 416 to 503 MB (JavaScript only; graphics memory not measured) |
| Town files on disk | 110 MB |
| Smoke test | 17 of 17; room check without errors |

- The traffic and self-driving tests are simulations without a picture. They ran before the last bake, which changed only ramps, signs and plants.
- The 1026 m timing was also taken before that bake. The 232 m one came after it.

## Limits I broke
- **Memory:** one count of the pieces used 3190 MB, over the 2 GB limit, for about 15 s. I now count in small groups; each run stayed under 1.8 GB. While baking I also ran up to three tests at once. I did not measure the sum, and it may have passed 2 GB.

## Open
- **Tram line (the owner's question):** not started. Part 2 measured the old street at 5.7 to 5.9 m, too narrow for tram and truck side by side. The line must end before it or run single track there with a light.
- **Semi in the tunnel:** mended in part 2, still NOT seen in a picture.
- **Older crossings:** the road in a crossing lies 5.5 cm below the street's middle, which showed as a thin pale line. The four new ones have ramps. I did not look for it at the older ones.
- **Look:** I judged the pictures myself; the blind "real or painting" test was NOT done. Weakest up close are the bare beeches, the smooth lawn and the plants in the palm house.
- **Not tested:** driving the new streets from inside Storm Chasers, by hand, on the RTX chip or on a phone.

## Hook for wt/storm
No new hook is needed. The wish from part 1 stands (`games/storm-town.js`, line 42). `roam-drive.js`, `roam-live.js` and `roam-city.js` changed, so watch for them when joining branches. This is all in LOG.md.

## Files
- Map: `WAR/wt/vesper-road/scratch/show/71-map-of-the-streets.png`
- Pictures, 2560x1440, in the same folder:
  - `72-foundry-street-under-the-railway.png`
  - `73-the-bell-foundry.png`
  - `74-the-fire-station.png`
  - `75-foundry-and-garden-crossing.png` (with the lit traffic light)
  - `76-the-meridian-theatre.png`
  - `77-theatre-row-to-the-tower.png`
  - `78-theatre-row-from-the-square.png`
  - `79-garden-street.png`
  - `80-the-palm-house.png`
- Best to show first: 76, 77, 74.
- New code: `WAR/wt/vesper-road/Music/Player/share/roam/city/d7.js` and `parts7.js` beside it
- Log: `WAR/wt/vesper-road/LOG.md`