# What testers who built nothing found: race (27 Dec)

## Said
- [bad] Two players at one keyboard: when player 1 boosts (Shift) and player 2 presses the hand brake (/), the keyboard sends '?'. The 'How to play' page opens in the middle of the race, the race stops for both, and player 2 gets no hand brake. The other way round (/ pressed, Shift pressed, / let go) the hand brake stays pulled: still 1 two seconds after every finger was off it.
  Steps: Two players, both driving. Hold Shift, then press /. Second case: press /, press Shift while / is down, let go of /, let go of Shift.
  Place: games/race.js key()/up()/TWO: compare e.code 'Slash' instead of e.key '/'. games/parlor.js onKey: '?' opens U.how().
- [bad] Escape while driving throws the whole race away and closes the game without asking. If the left arrow is still held, its key repeat then goes to the player and jumps the song back 10 s at a time, so the music is disturbed. The Game button pauses properly, and Escape in that menu goes back to the race. Only Escape at the wheel is fatal.
  Steps: Drive, hold the left arrow, press Escape, keep holding the arrow for a quarter of a second.
  Place: games/parlor.js onKey, Escape branch: ends in U.stop() when no menu is open; during a race it should open the Game menu. index.html: arrow repeats right after a game closes should not seek.
- [medium] A key still held at the finish starts the next race by itself, so nobody can read the result. The 'Another one?' menu comes 3.4 s after the finish with the focus on 'Play again'. Held Enter (boost) starts a new race at once; held Space (hand brake) starts one when it is let go.
  Steps: Cross the line with Enter or Space held (with the keyboard's own repeat) until the menu comes.
  Place: games/parlor.js U.menu('again') and its key handling: ignore repeats and keys that were already down when the menu opened.
- [medium] In the middle of a race the big yellow button in Options says 'Play', not 'Back to the game', and it starts a new race. Whoever only changes the street or the sound and presses the yellow button loses the race. The front page of the same menu does say 'Back to the game'.
  Steps: Drive for a while, Game, Options, press the yellow button.
  Place: games/parlor.js, foot of the options page (data-do=go) while a game is running. The new street buttons make this path more common.
- [medium] The best time in 'By yourself' is kept per challenge only, not per street. After a dry record, a race in the rain is measured against the dry time and can hardly ever be 'Your best yet'. The three streets are new, so this now matters. From the code the car isn't in the record either.
  Steps: Alone, Dry: finish in 1:58.42 ('Your best yet'). Choose Rain, finish in 2:07.03: 'Your best is 1:58.42.'
  Place: games/race.js reset() and over(): key race-best-race-${U.challenge}: add the street (and later the car).
- [medium] The engine goes on sounding over the music for as long as the result menu stays open. In the pause menu the race is silent.
  Steps: Finish a race on Soft, leave 'Another one?' open.
  Place: games/race.js draw(): E.tick gets quiet only when 'paused', and paused leaves out phase 'over'. Fade it out once the menu is up.
- [medium] Phone upright, 390 wide: the page is laid out 413 wide, so the race is cut at the right: the Game button, the speed dial, Drift and Brake run off the edge, and the options panel too. The cause is the song list behind the game, not the race.
  Steps: Touch on, 390 x 844, open Street race, Play.
  Place: index.html, song list: NAV.views is 14 to 412 wide at 390 (its last tab sticks out).
- [small] Phone lying, 844 x 390: the Boost button lies on the lower part of the speed dial and hides part of the boost bar, the one thing you need to see before pressing it.
  Steps: Touch on, 844 x 390, race.
  Place: games/race.js CSS, @media(max-height:408px): .rt .n against .rs. That rule is the same in base6.
- [small] Phone lying: in Options the three new street buttons are below the edge of the panel. Only the challenge row and one line of text fit, and nothing but a thin scroll bar says there is more. A tap where the streets should be hits the foot of the panel.
  Steps: Touch on, 844 x 390, Options.
  Place: games/race.js menu: (streets put below the challenge text) with the parlor.js options panel at low height.
- [small] With two players the hint at the start shows the keys of one player ('arrows or A D Steer, up or W Gas'), which is wrong here: A D and W are player 1's, the arrows player 2's. It also lies on player 2's car during the countdown.
  Steps: Two players, look at the lower half during 3-2-1.
  Place: games/parlor.js, key hint strip (.pmkeys): use HOW.two.keys when two play; games/race.js: its place when the picture is split.
- [small] Two different things are called Normal. With the challenge on Easy, the yellow button still says 'Against five computer drivers · Normal', as if the choice hadn't been taken. That word is the computer drivers' level, which is chosen on another page.
  Steps: Challenge Easy, look at Play or Play again.
  Place: games/parlor.js wayText() (U.level) next to U.challenge.
- [small] The white focus ring round 'Play again' is cut off on its left side.
  Steps: Finish a race, look at the yellow button.
  Place: games/parlor.js, front menu: something clips at the button's left edge.

Held: Grip is really dry > after > rain. Braking from 100 mph: 64 / 68 / 73 m; hardest cornering 13.8 / 12.9 / 11.7 m/s². The computer drivers' race times follow: 113 to 123 s dry, 125 to 136 s in rain.
Real keys, Marten, Normal: braking into a bend still steers. A hand-brake slide reached 35 to 40 degrees on all three streets. In a dry bend it was straight again .2 to .3 s after letting go on Easy and Normal, .3 to .4 s on Hard and Pro.
All six cars differ: braking 60 to 71 m, slide 28 to 50 degrees, 0 to 60 in 3.2 to 3.8 s. Hard and Pro touched the wall in the same bend where Easy and Normal did not.
Nose in the wall: free in 2.2 s backing out, 1.8 s on the gas alone. Facing the wrong way: turned round in 2.8 s.
The Game button stops the race exactly (0.00 m, same time) and it goes on. The street choice survives a reload. Whole races by real keys (dry Normal, rain Easy): laps, places, order and result text agree. A second race straight after the first starts cleanly.
Opened and closed ten times: heap 7.1 to 7.6 MB, no growth; closed with Done, the race's sound is given back within 2.5 s. Off is silent, Full is about 7 dB above Soft. The song changing during a race is fine. Apart from the Escape fault: no pause, stall or jump of the music, no page errors.
NOT TESTED: Speed and smoothness (graphics card), how the sound is to the ear, a real phone, a real controller, tilt steering.
Lifting one finger while others stay down: my touch script did not release single fingers properly, so the stuck Drift and Boost in touch-*-brake.png are the script's fault, not a finding.
Two players to the real finish line by keys: my key-pressing script ran out of time in lap 2; the two-player result was only seen with the cars moved forward. Two players on a phone. Touch in the rain.
Whole races on Hard and Pro (only slides measured there). How hard the race is to win: my script came 6th twice, but it drives badly (23 and 11 wall touches), so that says nothing.
Cars can't be chosen in this menu; I set them through the stored setting, everybody else always gets the Marten. The garage branch is meant to bring the choice.
I looked only at the simplest picture level, so nothing here judges the looks of the top level. The race was mostly stepped without drawing, with real key presses.
The older copy base6 on port 43870 is still running. Scripts and pictures: <war>/wt/race/scratch/test-drive/

## Checked by somebody else
- (yes) 1. Two players: Shift plus / opens 'How to play', no hand brake; the hand brake stays pulled the other way round
  Cause: race.js key() and up() go by e.key. With Shift the same key is called '?', which is not in KEY, so key() returns false and parlor.js onKey opens U.how(). On release up() deletes '?' while '/' stays in DOWN.
  Mend: games/race.js, key(): when S.kind === 'two' and e.code === 'Slash', take k = '/'. up(): if e.code === 'Slash', always delete '/'. Keep it to two players: alone, '?' must go on opening the help (the hint promises it). With two players the help stays on H and the ? button, so the hint must not offer the ? key there.
- (yes) 2. Escape at the wheel throws the race away; a held left arrow then jumps the song back
  Cause: parlor.js onKey: Escape with no menu open ends in U.stop(), which calls gxClose(), and pool.play goes false. The next repeat of the arrow reaches index.html's own keys, which jump the song 10 s each.
  Mend: games/race.js, in the table() definition: esc: () => U.on() && !U.open() && !U.night && S.phase !== 'over' ? (U.menu(), true) : false. The hook def.esc is there already. index.html: in gxClose() set a flag; in the main keydown, right after 'if (pool.play) return', ignore e.repeat while the flag is set; clear the flag at the first keydown that is no repeat. The second part is still needed for the Done button.
- (yes) 3. A key still held at the finish starts the next race
  Cause: The menu puts the focus on 'Play again'. While a menu is open, parlor.js onKey lets Enter and Space through to the button, the keyboard's repeats included.
  Mend: games/parlor.js onKey, first thing in the branch if (open()): if (e.repeat && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); return; }. Tried as an overlay on the page (h.js): held and let go, the menu stays for both keys; Enter pressed anew starts the race. Nothing about keys held at opening is needed.
- (yes) 4. Options in the middle of a race: the yellow button says 'Play' and starts a new race
  Cause: parlor.js U.menu: the foot of the options is always built with data-do=go and 'Play'; only the front page looks at run.
  Mend: games/parlor.js U.menu, .pmfoot: when run is true, make the yellow button data-do=back 'Back to the game' and put a plain 'New game' button (data-do=go, with its small line) beside it, for whoever changed the players or the mode.
- (yes) 5. The best time alone is kept per challenge only, not per street or car
  Cause: race.js reset() reads and over() writes race-best-race-${U.challenge}; neither street nor car is in the name. The street can also be changed in the middle of a race, so it has to be the one the race was driven on.
  Mend: games/race.js: one helper for the name, used in reset() and over(), with street and car. Keep the old name for dry with the first car, so nobody loses a record. If the street was changed during the race, count no record (or only the most slippery street driven).
- (yes) 6. The engine goes on sounding while the result menu is open
  Cause: race.js draw(): paused leaves out phase 'over', and E.tick only gets quiet from paused. After the finish the computer drives your car on, and you hear it.
  Mend: games/race.js draw(): for E.tick and E2.tick use quiet = paused || S.phase === 'over' && U.open(). race-sound.js already fades by itself. The picture may go on.
- (yes) 7. 390 wide: the page is laid out 413 wide and the race is cut at the right
  Cause: index.html .views: six tabs need 398 points and can't shrink. The sixth, Videos, only shows with the helper; without it the page fits (views end at 341).
  Mend: index.html beside line 600: html.narrow .views { overflow-x: auto; scrollbar-width: none; max-width: 100%; } and html.narrow .views button { flex: none; }. Tried on the page: 390 and 360 come out exact.
- (yes) 8. Touch, 844 x 390: Boost lies on the dial and the boost bar
  Cause: race.js CSS: the rule @media(max-height:408px) asks for the window's height, but the dial hangs from the top and Boost from the bottom of the game's own layer. Below about 303 points they meet.
  Mend: games/race.js CSS, in that @media rule, .rt .n: right: calc(var(--ir,0px) + 214px); bottom: calc(var(--ib,0px) + 26px), so Boost stands left of Drift. Tried: dial and bar are free (mend-844-race.png). The hint strip's max-width must then lose about 40 points more (440px to 480px), or it touches Boost.
- (yes) 9. Touch, 844 x 390: the three streets are below the edge of the options
  Cause: Tabs and foot take 118 of the 244 points of the panel, and the challenge's two lines of explanation stand before the streets.
  Mend: For low heights only (@media max-height:408px): games/parlor.js, .pmopt puts the tabs and the foot on one line; games/race.js, hide the explanation (.ch + .sm) and tighten the pane. Tried: all three streets with their names in sight (mend-844-opts.png).
- (yes) 10. Two players: the hint at the start shows the keys of one player and lies on player 2's car
  Cause: parlor.js keys2() always takes h.keys or h.touch and never h.two; the strip hangs from the bottom of the whole picture, also when it is split.
  Mend: games/parlor.js keys2(): when U.mode === 'two' and h.two has a list for this device, use that one. games/race.js HOW.two.keys: put 'A D Player 1 steers' and '← → Player 2 steers' first, because only two lines are shown. games/race.js CSS: when the halves lie one above the other, put .pmkeys on the line between them. Leave out 'More: ?' for two, see fault 1.
- (yes) 11. Two different things are called Normal
  Cause: parlor.js wayText() adds cap(U.level) without saying whose level it is.
  Mend: games/parlor.js wayText(): for games that have a challenge, name it, for example 'drivers: normal'. If the challenge is shown there too, call wayShow() in the ch: branch, or the line stays old after a choice.
- (yes) 12. The white focus ring round the yellow button is cut off at the left
  Cause: parlor.js CSS: .mn>div.pmf { overflow: auto } without any space at the left.
  Mend: games/parlor.js CSS, .parlor .mn>div.pmf: padding-left: 6px; margin-left: calc(var(--mg) - 6px). Tried: the ring is whole and the button stands where it was (mend-ring.png). Check it once on an upright phone, where --mg is 0.
- (yes) NEW, not in the list, found while checking fault 6 (I call it bad): after some races the race's sound goes dead and stays dead until the game is closed
  Cause: race-sound.js, class Motor: the engines have different numbers of turns (diesel 235, ten 375). When a car gets another engine in V.own() or V.other(), the old turn number k stays. If it is past the end of the new list, T[k] is undefined, the sample is 'not a number', and the filters and the echo keep that for good. The other drivers' order is drawn anew for every race, so it happens to everybody sooner or later.
  Mend: games/race-sound.js, V.own() and V.other(): when the engine is changed, also set k = [0, 0, 0] and o = [-1, -1, -1] on that Motor. Tried on a copy with nan.js: 0 of 60 dead. As a second guard, V.play() could empty its filters and echo when a sample is not finite.
