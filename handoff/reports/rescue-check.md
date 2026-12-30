CHECK OF wt/rescue2 AT a2fb334 (nothing changed in any tree, git status clean, helper and browser stopped)

**Verdict:** the first minutes, the safe place and the climbing are much better. It isn't ready for the owner. If you do what the glass says, the guide leaves threatened towns, says nobody is in danger when somebody is, and sends you into the tornado.

**How I played**
- Intel chip, 2560x1600, with real clicks and keys for the menu, the first metres, bus, horn and gas.
- Longer roads were driven by the builder's road driver (`scratch/bot.js`), while I followed the orders on screen.
- 5 evenings to the end: First Light twice, Cut Off three times. They lasted 11:43 to 13:40.
- "seed" below means `StormRescue.start(mission, seed, {rig:'truck'})`, then `Q.begin(town)`.
- Pictures: `HOME/AppData/Local/Temp/claude/s/119364222369/scratchpad/rq/out/`

## Worst first

**1. The guide drives you into the tornado.**
- Cut Off, seed 7, Sutter first, following every order. At 6:24 at the school the order is "Drive to Pine Bluff. The storm has passed".
- Harlow then has the storm in about 1:10, with 132 at home and 16 waiting. The way to Pine Bluff runs through Harlow.
- At 7:38 the truck was 71 m from the storm's wall in Harlow, still under that order.
- The end page: 3 people saved, Harlow 0 of 7.
- Cause, from reading `score()` in `lead()`, `storm-rescue-play.js` line 125: it counts a threatened town only if the truck can get there in time (`room > 0`). I saw no check of whether the storm lies on the way.

**2. "Nobody is left in its way for now" is untrue.**
- Same mission and seed, but driving past the tree without the winch. At 5:54 the order is "Look where the storm turns. Nobody is left in its way for now".
- On the same screen: "Harlow, storm in 1:37, 130 at home, 16 wait to be fetched".
- Probably the same line: a town you can't reach in time drops out, and the text calls that "nobody".

**3. The first town is given up without a word.**
- First Light, started by its button. After the first five got on, the order was "Hold E and drive slowly down the street".
- The truck stands at the far end of Sutter, facing out of town towards the storm. No arrow, no line on the map, no "turn round".
- I drove straight on. A few seconds later came "Bring the 5 to Ridge School", with 82 of 103 still at home and the storm 4:34 away.
- After the school I was sent to the Flats. Sutter was not mentioned, although the storm was about 2 minutes from it.
- Result: Sutter 3 of 35, 11 saved in all, "A hard evening". A newcomer won't know why.
- Turning round by hand takes about 5 s once you know you should.

**4. The fallen tree stops nobody.**
- Cut Off, Sutter. The glass says "Nobody gets past it". I passed it at 31 m/s in the right lane, through the thin crown: no bump, no slowing (`z4.jpg`, `z5.jpg`).
- The order then changes to "Drive to Sutter" and the tree isn't mentioned again. In town you are told to send people off by car, while that road is still shut in the rules.
- The wreck at Pine Bluff: not tried this way.

**5. Holding the gas while they climb keeps the truck locked longer, with no explanation.**
- Without gas: free about 4.5 s after the fifth is counted (2 runs).
- With gas held: 10 s and 14 s. In a third run it was not free after about 36 s of holding.
- No hint appeared in any boarding run. "Wait, somebody is on the ladder" needs v > .4, but the speed is set to 0 every frame.
- My guess, not proven: the gas makes the truck creep, so the last person never quite reaches the foot of the ladder.
- "5 of 5" also shows while the fifth is still climbing.

**6. "Stop between the flares" can be done and still not work.**
- The Flats, 6:47 to 8:23: the truck stood 9 m from the stop, in the grass on one side. Five people stood waiting across the road (`i0.jpg`). Nobody came for 1:36, and the order never changed.
- Cause: people wait 12.5 m from the middle of the road and the reach is 20 m, so from the far verge they are about 21 m away.
- My driver put the truck there, but anybody who parks on the verge gets the same. Perhaps also the two-minute wait noted in the freeroam log.

**7. The one bus is pulled back and forth.**
- I sent it to Harlow (key 3). In Sutter the panel again offered "3 Send the bus". Pressing it took the bus away from Harlow without a warning.
- Then the tip asked for Harlow again. Following every tip means the bus keeps turning round.

**8. It is not one thing at a time.**
- Up to three boxes at once on the right, plus a town panel on the left that often shows another town than the order.
- While I sounded the horn in Harlow, the panel showed Sutter, so I couldn't see that it worked (Harlow went from 141 to 75 at home).
- "Slower. Then hold the horn" doesn't say which key. Sutter taught E, Harlow needs Q.
- "You see which way it leans. Now they believe you on the radio" came up as the main order, with no storm in view and nothing to do.

**9. The end page doesn't add up.**
- "11 people are home because you came", below it "Fetched with the truck 15".
- 3 saved gets "Out in the towns they wave when the truck goes by".
- The evening ended while people were still climbing down at the school.

**10. Cut Off's first page.**
- It says the tornado takes "one of the two" towns. With seed 7 it hit Pine Bluff and Harlow, and Sutter was never in its way.
- The page's map shows an open road from Sutter to Harlow. Only after the start does Cora say "The wooden bridge is gone", without saying where.

## Your four questions
- **Clear what to do and why?** Up to the first five on board, yes. After that, often not (1, 2, 3, 6, 8).
- **Is anybody brought to a place in danger?** The school itself is safe, and no town takes people any more. The way there isn't always:
  - First Light, seed 21: with five on board, 60 m from the wall on the Harlow to school road.
  - Cut Off, seed 11: with five on board, 48 m from the wall in Pine Bluff.
  - In both, my driver spent far too long on the horn (up to 4 minutes, probably circling), so don't take the metres as typical. But the guide did keep "Keep the horn on" up with five on board and the storm 1:11 away.
- **Is there time?** For the first town, yes: about 6 minutes on the clock, first five seated after about 1:15. Later no: the horn brought the Flats from 12 to 66 waiting, and the truck takes 5 a trip.
- **Do people climb in believably?** Mostly yes. They use steps and rails with hands and feet, sit down, and go down backwards. No sliding or popping in pictures about 1.5 s apart; a short pop could be missed. What spoils it:
  - Doubles: the same woman in green twice on one truck, and the seated man in the straw hat walking past himself.
  - The five who don't fit walk across behind the truck, with feet through the ladder (`B4.png`).
  - The tailgate shuts while the last woman is still half standing (`b15.jpg`).
  - Black triangular holes in the back of the tan vest (`B3.png`, `V.png`).

## Smaller, in the picture
- At the school stop the road surface is folded, with wavy yellow lines under the truck (`ground.png`).
- In Sutter a green strip of field floats in front of the houses (`21c.png`). wt/outside may have mended it.
- Only one small flare could be made out from about 130 m, although the order comes at 600 ft.

## Good
- First page, start and opening picture are clear, and the winch order comes in time.
- No page errors in the whole session. Music was playing when I checked at the start and after the first evening; I didn't watch it without a break.

## Not tested
- The RTX, frame rate, controller, sound by ear, a person driving a whole evening.
- Bus and helicopter boarding up close; calling Wren.
- Being picked up by the tornado; winching with the storm close.
- Driving through the wreck; holding the wrong horn key in Harlow.
- The other six missions; the merged state in wt/freeroam.