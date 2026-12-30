DAMAGE AND MENDING (vehicle-damage.md A to C) is built for all four rigs and for other people's cars. It is committed locally on warlord/rigs (a7c112e, eda19ff), not pushed.

**WHAT WORKS (seen in the browser unless marked)**
- **Crumpling:** metal is pressed in where it was struck, with folds and bare edges in the paint. Repeated hits add up to a limit. Dents are shallow where people sit; before that fix, a side blow left the Cricket's passenger outside the body.
- **Wear:** 14 kinds of parts wear, each with two warnings before it goes: tires, springs, wheels, steering, radiator, engine, brakes, hood, doors, tailgate, headlights, roof gear. Broken parts change the drive: flat tire, hanging corner, crooked wheel, pull to one side, less power, steam, stalling.
- **Parts that fly off:** Unit 7's hood came off in the pictures and leaves an engine visible underneath. Its doors and tailgate, and the roof gear on the other rigs, use the same code; I did not check a picture of each one.
- **Wrecks:** 20 to 23 are planned per chase, in a lane, on the shoulder or in the field. They have missing glass, open hoods and doors, and lie on their side or roof. They can be hit and pushed.
- **Cars thrown by the storm:** they tumble, land and stay. The first version hung in the air; that is fixed. I only saw this set off by hand.
- **Mending on the way:** stand still out of the wind. A tire takes 5 s, other parts 2 to 5 s.
- **Damage switch:** full, looks only or off, in the storm menu and the garage. "Looks only" leaves the drive unchanged; "off" leaves no mark.
- **Garage:** shows the damage and lists what to mend. "Mend it" is free; "Mend, keep the scars" drives as new. Checked from chase to garage to next chase: wear gone, one dent kept.
- **Also done:** the Otter's sign now says OUTRIDER.

**NUMBERS**
- **Speed on the road (Intel, low quality):** 125 / 142 / 152 pictures a second now, 129 / 150 / 131 before. With four wrecks in sight and our own truck dented: 142 / 158 / 158, with three single hitches over 50 ms (worst 227 ms), cause not found.
- **Page memory:** 69 MB now, 68 MB before. Graphics memory was not measured.
- **Undamaged Unit 7:** drove exactly as before in the Node comparison. That was run before the last tuning and not repeated.
- **Broken steering (Node):** keys alone held every rig within 6 m of its line at full gas, but a key was down 73 to 93 % of the time. I have no figure for an undamaged rig to compare.
- **Worst case top speed (Node):** truck 52, Otter 41, Cricket 63, Anvil 39 mph.
- **Checks:** smoke.js 17 of 17, check.js fine, book.js ok, no page errors in the runs that finished. The Thunderstorm theme opens without errors.

**PICTURES** (WAR/wt/rigs/scratch/shots)
- **Ten wrecks close up:** w3-0 to w3-9.png
- **Our rigs damaged:** o-truck-*, o-otter-*, o-anvil-*, o2-cricket-*.png
- **Engine bay:** b-1 to b-3.png
- **Hitting a wreck, limping:** r-before, r-hit, r-limp.png
- **A car falling:** d2-all.png
- **Garage:** g-0, g-cricket, k-hall.png
- **Theme:** storm-2.png

**FOR THE JOIN**
- Copy the new file games/storm-hurt.js. Then run scratch/join.js, join2.js and join3.js `<folder>`, in that order. join3 needs scratch/hurt/join-cars.js and join-garage.js.
- **wt/storm:** a copy took all three and every storm file parses. The joined copy was not run in a browser.
- **wt/freeroam:** stops in join.js at 2 places its own work has rewritten (stop() and the menu buttons). Those need doing by hand.
- **wt/vesper-road:** stops in join3.js at 1 place, because its storm.js has no Songs button yet.
- Details are in WAR/wt/rigs/LOG.md.

**OPEN**
- People by the wrecks, car alarms, a car on top of another, bumpers coming off other cars, glass crumbs that stay.
- Each rig still lacks its own cab.
- The old rule that the DAMAGE bar heals in 16 s still runs beside the new wear. The warlord should decide which stays.
- Some older two-line notices, such as the flood one, are still long. The new damage notices were shortened; I did not look at the shortened ones on screen.

**NOT TESTED:** mending at the gas station, the storm dropping cars by itself in a normal chase, blind test (real or painting), RTX, a real controller, phone, sound by ear.