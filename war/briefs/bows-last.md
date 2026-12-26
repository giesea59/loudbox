# Archery: the second and last round of mends (26 Dec, 14:40)

Both testers' findings, word for word with their proof: briefs/bows-findings-26.json (first entry: how it plays; second: how it looks). Scripts: wt/bows/scratch/t3 (play), wt/bows/scratch/t4 (looks). Base: warlord/bows a25491b.
The Warlord looked himself: the bows, glove, arrows, range and cards are right and STAY as they are. Agreed with the testers on the flame (a sheet pasted over the target), the glass (pure color, no paper), the scarecrow (a plastic toy in a photograph) and the rockets.

## PLAY (worktree wt/bows, branch warlord/bows, port 43720)
All findings of the first entry, the bad ones first:
1. Sight "None": the bow and hand never hide what you aim at (no growing; look at all six bows in all eight modes).
2. Foam trail for two: both players get the same knowledge; who goes first changes.
3. Quick quiver: a full draw must be worth it. Points, speed or spread by how far it's drawn, so that tapping never beats drawing, with every bow; prove it with the tester's own scripts.
4. A friend's match in Scarecrow never stands still (state(): arrows without u), also when a message from the other side is broken.
5. The small ones, all of them: Splitter's words and its punishment, special arrows belong to who earned them, words that stand long enough to be read, the wind in narrow windows also with two digits and in Long shot, Quick quiver and Balloon strings with the song paused, no loading while the game rests, Fire worth something in Long shot, choosing a bow in the lesson, Done leads back into the game, hint against "Let go", the small phone held sideways, the controller.
"None" also takes away the frame, ring and telescope that belong to the bow, or the page says plainly what stays (with the LOOKS builder: you do the rule and the words, they the pictures).
The computer opponent is being set anew by somebody else (warlord/quick, LV, cpuTick, oddCpu): don't touch those lines.
Walnut + Medium + ring stays as it is (same.js: 0 games different), except where a finding says otherwise.

## LOOKS (worktree wt/bowlook, branch warlord/bowlook, port 43725; it stands at a25491b)
1. **Fire arrow**: a real small flame on a burning tip: it wraps the head of the arrow, streams back in flight and stands up when it sticks, soft where it begins, with embers, a thread of smoke and a warm light on the straw around it, and a scorched spot that stays. Never bigger than about a hand on the target. The arrow stays to be seen.
2. **The target seen through telescope and lens**: printed paper on straw like outside: fibres, slight waves, torn paper round the holes with depth, shade, the light of the evening; sharp at 2560x1440. Same for the lawn and grass in Foam trail through glass. The edge between glass and frame is smooth. One aiming mark, not two.
3. **The crossbow's loading and every draw**: no two see-through pictures at once: more in-between pictures, or a moving bolt and string of their own over a still bow. Also a finger that stops halfway shows one bow. The next arrow is laid on by a hand or comes from below, it doesn't fade in.
4. **The scarecrow**: made anew, a photograph like the range: burlap with weave, seams and wrinkles, a felt hat, a flannel shirt with real folds and cuffs, straw that sticks out in hundreds of thin blades, a wooden cross behind him; the snacks on his hat the same (a pumpkin with skin, ribs and a dry stem ...). He keeps his faces and moods, his size and the places arrows can hit (so nothing in the play changes). Weather-beaten, a bit funny, not cute plastic.
5. **Light the fuse**: rockets of paper tubes, cord and sticks, shadows that belong to their sticks and to the lawn, lanterns that shine at night.
6. The small ones of the second entry: the flying arrow as dark as in the hand, foam trail's pins, the stag's grass, flags of cloth on their poles, the bow in sight on a phone held sideways, Moonlit's light on posts, lawn and lanterns, the balloon behind the bunting.
Archery's files may grow to 24 MB, pictures under 250 KB each, all loaded lazily; the phone page gets nothing heavier for an ordinary match.

## At the end
Each half: check.js, smoke.js, same.js, the testers' scripts for what was mended. Then one joins (merge warlord/bowlook into warlord/bows), plays all modes, and one tester who built nothing looks only at the mended points and for new damage.
