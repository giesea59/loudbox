# Cows, animals and life in the land round Vesper

Written 29 Dec 2026. Somebody who saw the storm film with the new sound: "it was great but needs more cows and animals and life" (passed on by the owner). Counts for Storm Chasers AND the storm theme. Place: wt/land, branch warlord/land. Goes over briefs/land.md where they differ.

**The goal in one sentence:** in every ten seconds of driving one sees at least two kinds of animals and one sign that somebody lives here, and all of them notice the storm before it arrives.

## 1. What is there
- `games/storm-herd.js/.bin` (sources lab/storm/herd): cattle with bones; they graze, look up, turn their backs to the wind, bunch, run from truck and storm, jump aside (nobody ever hits one), fly round in the storm and come down running. KEEP that behaviour, it is the heart of it.
- `rooms/storm-yard.*`: five people and a dog at farms and at Bitter Creek.
- Seen and not good enough (wt/land/LOG.md 04:10): cattle like barrels on thin short legs, one plain brown, smeared hair; the old man stiff with his arms held out.

## 2. The cattle first
- A real body: hips and pin bones, ribs, shoulder, brisket, dewlap, a straight back and a belly that hangs, udder in its place, legs as long as the body is deep, thick at the top, knees and hocks, cloven feet; ears, eyelids, wet nose.
- Coats: black; red with a white face; black and white spotted; one pale. Calves (their own shape, not a small cow). One bull. No two neighbours alike in size, coat and pose.
- More of them: herds of 12 to 30 in several pastures, some at the fence by the road, at the water tank, lying and chewing, a calf drinking, one scratching itself on a post.
- Compare with photographs from memory of the breed, from the side, front and at 5, 15, 40 m.

## 3. More animals (in this order; leave the rest out rather than make it badly)
1. **Birds:** a flock of blackbirds or starlings that turns as one body, sits on the wires and rises when the truck or the storm comes; crows on fields; one big hawk circling high. They leave FIRST, all away from the storm: the earliest warning in the land.
2. **Horses**, two or three in one paddock (bay, grey, chestnut), mane and tail in the wind; they gallop along the fence.
3. **Chickens** in farm yards, a farm **dog** that runs beside the truck for a little way along its fence and then back to its person; a **cat** on a porch or a hay bale.
4. **Deer** or pronghorns at the edge of a field that spring away; a **jackrabbit** across the road, far enough ahead that nobody has to brake.
5. Sheep or goats at one farm.

## 4. What the storm does with them
By seconds before the wall arrives (the same measure as `games/storm-torn.js` in wt/storm):
- 40 to 20 s: birds up and away; cattle lift their heads, stop chewing; the dog barks towards it.
- 20 to 8 s: cattle bunch and trot off sideways, calves in the middle; horses run; chickens to the coop; people wave each other in and go to the cellar.
- under 8 s: everybody runs who can. Whoever is taken (cows, chickens, a goat; never horse, dog, cat or people) turns slowly in the outer dust, legs paddling, clearly to be seen from the truck, and comes down on its feet, shakes itself and runs on. A cow that sails past close to the truck about once in a few drives, not in every one: it must stay a surprise.
- **No animal is hurt, none lies there, no blood.** Funny and astonishing, never cruel.

## 5. Life besides animals
- A tractor working its field with a train of dust and birds behind it; a combine; a pickup that turns out of a yard; people driving away from the storm on the other lane, lights on, now and then a school bus or a trailer with a horse.
- At farms: washing on the line, a windpump that turns with the real wind, smoke from a chimney that bends, somebody carrying hay, mending a fence, sitting on the porch and standing up when the sky goes dark; a swing; lamps that go on.
- Small things near the road: butterflies and grasshoppers rising from the verge, swallows low over the wheat before rain, fireflies at dusk.
- The people from 29 Dec stay, but nobody stands with stretched out arms: everybody does something.

## 6. Limits
- Speed: at most +.4 ms on the RTX (2560x1440, level 3) and +.5 ms on the Intel chip (level 0) in the busiest view; far animals as cards or a few triangles, birds as one draw. Files at most 4 MB more in all. Memory of the graphics card at most 40 MB more.
- Everything our own work (lab sources beside it), no foreign models or photographs without a clean licence, no downloads.
- The storm's course and what happens to whom depend on seed and time, not on the picture rate (later two players shall see the same storm).
- No new voices or animal sounds now: the sound is being rebuilt in wt/stormsound. Leave named calls (say('moo', ...), 'bark', 'wings', 'hooves') with place and strength, that cost nothing while nobody answers.

## 7. Proof
Pictures 2560x1440 of each animal at 5 and 15 m and of a herd at 40 m; a row of pictures of a herd from 40 s before the wall to 5 s after; frame times before/after in turns; a film of 20 s (test/film.sh, full and under 3 MB): along a pasture, birds rise from the wires, horses run, the storm comes, a cow sails past and lands running.

## THE OWNER, 29 Dec 07:45, after seeing the black and white cow (wt/land/scratch/life/p/c-back.jpg; cut pieces scratch/life/owner/k-head.jpg, k-grass.jpg)
"someone said the head looked like a horse. also, why does the grass look like that? it doesn't blend very well"

### The head (true: it IS a horse's)
Seen: long narrow face running down to a thin nose, high arched thick neck, ear pressed to the head, no width anywhere. A cow's head: about as long as 2.2 times its width across the eyes (a horse 3 and more); wide, flat forehead with a broad poll and a tuft; eyes big, far out at the sides, low under a bony rim; ears stand out SIDEWAYS below the poll, broad as spoons, hairy inside; muzzle nearly as wide as the forehead, square, wet, naked, nostrils at its outer corners, chin and lower lip soft; deep jaw with a round cheek; throat with loose skin into the dewlap. Neck thin and rather flat from the side, carried level with the back or lower, never arched. Body: level back, sharp hip and pin bones, tail set between them, deep belly behind, hollow flank, hocks bent. TEST: the head alone as a black silhouette from the side, from the front and from behind at an angle: does a stranger say "cow" at once? Do it for cow, bull (short, broad, curls, thick neck with a crest) and calf (short face, big eyes and ears).

### The grass of the pasture
Seen: (1) a blurred, dark, painted ground, on it a few sharp, bright yellow blades: nothing between the two, so the blades look strewn on it; (2) their color (straw yellow) and brightness do not belong to the ground below (olive brown); (3) clumps end abruptly, bare streaks between, farther off it becomes green in stripes; (4) broad-leaved weeds are single flat rosettes in a much purer green; (5) the cow throws NO SHADOW and does not press the grass: it looks pasted in; (6) a foggy bluish green patch lies always at the same place of the PICTURE (lower left), so it is no part of the ground: find what it is (reflection of the glass?).
Wanted: a grazed pasture: a close short sward everywhere (many short blades, each root in the ground's own color, darker at the foot, the ground taking its light and color from the blades above it), taller tufts where cattle leave it (round dung, thistles), trodden paths, bare trampled earth at gate, trough and feeder; the change near to far without a step; same light on ground and blades; soft contact shadow and long evening shadow under every animal, person and thing.

### THE OWNER again, 07:50, with a cut piece of the ground before the chapel ("here to be specific"; the same spot at original size: scratch/life/owner/shade-line.jpg)
It is the chapel's own shadow. Wrong: (7) its edge runs ruler-straight through the tall grass, as if two photographs were glued together: no blade reaches out of the shade into the light, the edge isn't broken by the uneven grass and has no soft rim, though the sun stands low in haze; (8) on one side everything is orange brown, on the other grey green: light and shade differ in COLOR as if it were another plant and another earth (shade = the same grass under the light of the sky and what the lit ground throws back, somewhat cooler, not grey); (9) in the light the blades glow while the ground under them stays dark brown, in the shade blades and ground are one flat tone; (10) weeds are flat, dark green cut-outs in both.
Wanted: each blade lit at its own height (its tip can stand in the sun while its foot is in the shade), a rim that gets wider with the distance from what throws the shadow, ground and blades in the same light, the same color of plant on both sides. Test: photograph the same spot with the shadow's edge through grass, wheat, mown yard and road; cover one half of the piece: does the other still look like the same meadow?
Causes seen in the code (rooms/storm.js): lit0() reads the shade map at four places half a dot apart = the same thin rim everywhere, whatever throws the shadow; amb() gives the shade a teal light from above (.165, .205, .235) under an orange evening. The game replaces it already by (.198, .196, .186) in games/storm-ground.js; wt/playable is moving such mends into rooms/: look there first, do not do it twice.
