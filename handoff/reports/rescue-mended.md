wt/rescue2: mended and committed in e13e030, 8ca4693 and aa3b24e. Nothing pushed, helper and browser stopped.

**Verdict:** all ten main findings are answered in code; the weak spots are under "Left". In the evenings I watched, the guide no longer drives the truck into the tornado. My test driver does only what the glass says, on the Intel chip. In the last run of each evening the nearest the truck came to the storm's wall was 340 to 759 m, over 6 evenings with 5 seeds. The checker had 48 to 71 m. In Cut Off seed 3, before the last changes, it was 454 m.

## Mended, in your order
1. **Driven into the tornado.** Every way is now reckoned against where the radar thinks the storm may be, and when. The order is then another road, flares to wait at, or "Get out of the storm's way". Nobody is sent into a town without a safe way out.
2. **"Nobody is left in its way".** It appears only when it is true. Otherwise it reads, for example, "63 people there, and the storm is there before you. When it has passed, a white light shows who needs you."
3. **First town given up.**
   - The order is now "Turn round: 87 people behind you haven't heard you", with flares at the far end of the street and a line on the map.
   - The four minutes of horn had two causes. With a loud song the horn reached 53 m, but the back row stands at 56 m. And the check for "all have heard" left out the far end of town.
   - "Back to Sutter it is too late" is said, for about 14 seconds.
4. **Tree and wreck.** Both stop a truck at 27 m/s in either lane.
   - The poles across a road got the same block, but I didn't ram one.
   - One can still get round on the grass at the edge. If that town is still threatened, the order becomes "Turn round: the tree still shuts the road".
   - The tree is dragged further away, because the first version blocked the way back for almost a minute.
5. **Gas held while they climb.** The truck is held in place and the glass says "Wait, somebody is on the ladder". It was free 4.5 s after the fifth was counted, as without gas. The count now shows who is sitting.
6. **"Stop between the flares" and nobody comes.** The reach is 27 m instead of 20. If it still isn't enough, the glass says which way to move. I did not provoke that line in a test.
7. **The bus.** It leaves a town that still needs it only after a second press. Tips go first to the town the storm reaches first. I did not try the second press.
8. **One thing at a time.** There is one box on the right, and the left panel shows the order's town (or the school). The horn order always names its key.
9. **End page.** The big number is explained, and the ending fits how many were saved. The evening waits until the last one is off the truck. Whoever still has people aboard at the end gets 60 s more.
10. **Cut Off's first page.** It says the storm goes either through Pine Bluff to Harlow, or to Sutter. The tree and the wreck are named on the map. The broken bridge has a cross there and a sentence on the page.

## Found on the way
- **No trailer was ever drawn.** A calculation gave "not a number", and the land put a two-storey house in the place of each one. Sutter is mostly trailers, so this was part of "the houses all look identical". The trailers now stand there. The same stand-in was used at the shut bridge and at the school.
- **The folded road with wavy yellow lines** came from mixing the two sides of neighbouring roads where they meet. It is mended in `rooms/storm-fields.js`, so it should help every crossing. I looked only at the one by the school.
- **People:** only as many walk to the truck as there are seats. In the last boarding picture all five were different. The tailgate stays down until the last one sits.

## Tests
- Rule checks: all ok.
- All eight missions, 14 evenings each: 15 of 15 gates. "Looking at the storm" was red before with 60 evenings of the two open missions; I did not repeat that one.
- Smoke test: 17 of 17.
- Real clicks and keys: menu, start, bus, pause, leave, chase, free roam, no page errors. The music was playing at the end.

## Left
- Orders can still change several times within half a minute while the storm is near. In Cut Off seed 11 between 5:43 and 6:11: "Leave here", "Leave Harlow now", "Leave here", "Wait here", "Drive to the flares". All were safe, but restless.
- When orders are followed exactly, 4 of the 6 last evenings still end as "A hard evening".
- The dark hole in the back of the tan vest is still there when that man climbs.
- There are only five kinds of people, so doubles stand at the roadside.
- The green strip in Sutter: not touched, wt/outside may have mended it.
- The flares are made brighter from afar, but I did not compare them at 130 m.
- **Not tested:**
  - the RTX, frame rate, a controller, sound by ear, a person driving a whole evening
  - bus and helicopter boarding close up, being picked up by the storm, winching with the storm close
  - the other six missions in the picture
  - the state merged with wt/freeroam

## For the join with wt/freeroam (b54bbc1)
The only conflict is in `games/storm-rescue-way.js`, in two places. Take free roam's side both times, then:
1. Give `route()` its last parameter `okE = null` again, with `|| okE && !okE(e)` behind the test of `ok`.
2. Change every `'home_'` to `'bar_'`.

This is also in `WAR/wt/rescue2/LOG.md`. The test driver is `WAR/wt/rescue2/scratch/n/run.sh` (start `srv.js` beside it first).