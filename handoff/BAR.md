# The bar: the sky

**Read `WORLD.md` first (one page). It's the owner's newest word and wins over everything here and in BRIEF8.md:** a still at full size passes as a real photo (compare with `BAR-photo.jpg`), and at the same time nothing is still: every game is a place in one living town, real 3D on `gl3d.js`, no flat picture as scenery, the camera moves through it, everything moves that would move in reality, and from every place you see and hear the others.

How to get "is that a photo?" out of a game engine, in the order that pays most:
1. **Light like in Blender's path tracer**: bake it (every lamp state its own map, mixed live), so every corner has true bounce and true darkness; the live lights and the engine's top level come on top.
2. **Photographic surfaces**: scanned or drawn ones, seen flat, evenly lit, with their size in meters, plus a second, larger pattern of dirt, wear and wetness over them so that no repeat shows. Roughness differs inside every surface.
3. **Real silhouettes**: round edges, sagging wires, crooked posts, chipped corners, grass and weeds along every foot of a wall. Thin things.
4. **A camera with a lens**: exposure for the brightest lamp and not for the average, focus on what matters, soft burn-out, a little grain. No vignette you notice, no purple haze, no glow round everything.
5. **Put your still next to a photo of the same thing** (one from the main session, or one of your own renders turned into a photo by it) and name the three things that give yours away. Fix those. Again.

What gives a computer picture away fastest: even light, clean surfaces, repeated trees and people, straight lines, shadows without contact, dark things that are gray, everything equally sharp, everything equally important.

The owner, 22 December, after playing the first version of the street race:
"I want these all to be to the polish and standard of the racing game."
And an hour later: "I lied about the quality, the bar is there, but I feel like we can be ever higher. When I say jump, there shouldn't be a 'how high', it should be the sky."

So the street race as it was this morning is the FLOOR, for every game, and the race goes up too. Nobody asks how far to go. Nobody reports "good enough". When something works, ask what the best version of it in the world would look like, and build the next step toward that. BRIEF8.md still holds for where to work, what a game needs and how to test; this page replaces its paragraph "The bar".

## Real or painting (the owner's standard for everything, 29 Dec 2026, binding)

The owner about the arch of Vesper: "It looks like your going to hit one of those fake walls that have the tunnels painted on", and then: "I want real or painting to be the standard for all, until 99% Of the time it's real."

1. **Two questions, two numbers** (the owner, 29 Dec: "Solid and really there, but keep pushing the photo score").
   - **SOLID, must reach 99 of 100**: does this stand there, with thickness, weight, things behind things, light that goes from one to the next, or is it flat, painted, pasted, hollow, floating? A computer picture may be solid. Below 99 a thing isn't done.
   - **PHOTO, climbs with every wave**: could a camera have taken it? Real photos get 99 here, ours got 0 on 29 Dec 2026. No gate, but it is told each time and must never fall.
   "Hm, not sure" counts as no, in both.
2. **How**: whole pictures at 2560x1440 and pieces of 900x900 at original size from random places, mixed with real photos (lab/realphotos/cut) and painted scenes, so that one sees whether the judges can tell; eyes that built nothing and don't know where the pictures come from. `python -P tools/realtest.py cut | count`. Never pick the good pieces, never leave a bad one out, never ask the same eyes twice.
3. **What gives a painting away**, in the order to look: no thickness (edges, reveals, inner sides of openings), light that doesn't cross from one thing to the next (a lamp that lights nothing, no shadow where it touches the ground, headlights that stop), a break in the ground at a straight line, things seen flat and square on with nothing passing behind them, one color per surface, repeats, everything clean or everything equally dirty, soft where it should be sharp, too few sizes (big and small, nothing between).
4. **Moving too**: the same question for films: does it move as if it had weight and depth, does the far move against the near?
5. The owner's own eyes and those of the people they show it to stand above every count. One "painting" from them is bad, whatever the number says.

## Four tests, always at full size (`tests/look.js`, DPR 1.5, 1707x1000)
1. **The still.** Stop anywhere, also in the menu. The picture could sell a paid game: one clear light with a source you can point at, colored bounce, contact shadows, something near, something far, no empty or dead third, nothing that reads as a placeholder at arm's length or when the player leans in.
2. **Five seconds of nothing.** Film five seconds without touching anything. At least four things live at different speeds (a person, a light, air or water or cloth, a machine or an animal). Nothing loops where you can see it, nothing moves in step with its neighbor.
3. **The moment.** Every game has one moment a player would record and send to a friend: camera, slow motion, light, sound and consequence, and it isn't the same twice. It must come up in ordinary play, not once in an hour.
4. **The hand.** Under 50 ms from the key to something you see AND hear. Weight in everything: it gets ready, it follows through, it settles. No dead time over two seconds that can't be skipped. A new try starts in under a second.

## Picture
- Three levels of detail in every surface that comes near: shape, texture, wear. Beveled edges that catch the light. Dirt where dirt gathers, polish where hands go. No surface with one even color, no texture stretched or repeated so that it shows.
- Light moves: fire, clouds, passing cars, leaves, screens. It falls ON things: a lamp that flickers changes the shadows and the shine around it.
- Reflections, refraction, translucency where the real thing has them (varnish, glass, wax, ears, leaves, wet stone).
- Air: haze, dust in a beam, breath, steam, spray, smoke that is lit by what's around it. Never a round glow pasted on.
- Fine edges: hair, grass, rope fibers, fabric. Never stair steps, never crawling lines.

## People (the weakest thing in our games today)
- No mannequins. The crowds of the fair (tug of war) and of the street race fail test 1 when you look at them: the same doll thirty times, painted face, rubber arms, all in one pose. The skier of the downhill (`ski_sdf.py`, `ski_fit.py`, `ski_cloth.py`, `ski_paint.py`, `ski-body.js`) is what a 3D figure in our games looks like from now on: real cloth with folds, seams and stitches, a face, hair, gear, weight on the right foot.
- Crowds come from drawn character sheets: `loudbox-2/art/folk/` (many different people, each in several poses, cut out with a soft edge). Light them with the scene, give each a shadow on the ground, their own rhythm and temper, let them stand behind and in front of real things, react to what happens and at whom, and never change pose in step.
- Everyone watches something. Eyes and heads follow the car, the rope, the ball.

## Camera and motion
- The camera is a person with taste: it breathes, leans, looks ahead, holds back, comes close when it matters. Springs, not lerps. Three directed moments, all skippable with any key: the way in (3 to 5 s, first time in a session, a short one after that), the big moment, the end (a replay or a closing shot).
- Hit-stop, slow motion and shake exist and are used rarely, each for one thing.
- The owner's screen runs at 240 Hz: physics in fixed steps with the picture in between, never "per frame".

## The music
The song plays the world, not the interface: windows, lamps, torches, crowds, water, dust answer kick, bass and drops, each in its own way and amount. With a beat map, big moments line up with the song. Without music everything still lives.

## Sound
Every material has its own voice, several takes of each, louder and brighter with force, placed left to right and near to far, tuned to sit under the song. A room has a tone. Silence before the big moment.

## Play
- The computer plays like a person: a style, a temper, mistakes that fit it. You can beat it, and it's a story when you do.
- Odd modes are really different games. Records, a ghost of your best try where that makes sense, a reason for one more try.
- What's on top of the picture is small, quiet and out of the way of the action. If the world can show it (a board, a flag, a clock, a sign), the world shows it. No panel over the thing you're looking at.

## Computer and phone are two budgets of one design
- **The owner's PC has an RTX 5080 and a 2560x1600 screen, and Loudbox's window really runs on it (checked).** Nothing there may look held back: a top level above today's (`tier 3`) with more of everything: ambient occlusion, soft shadows that sharpen toward the contact, depth of field, light shafts, reflections, more and finer particles, denser crowds, bigger textures, 1.5x sampling while the frame time allows it. Aim for 120 pictures a second at 1707x1000 at DPR 1.5; step down by measured time, not by guesses. Other PCs get today's level.
- **A 200-dollar phone** keeps the design and loses the extras: under about 120k triangles and 100 draws, baked light, 50+ pictures a second in all three shapes, no stutter in the first ten seconds.
- Extra files only the top level loads are called `<id>-x-*`; the phone app leaves them out. At most 15 MB of them per game, the rest at most 20 MB (the race 25).

## Shared things, so that nobody breaks another game
- `gl3d.js` has one owner: the engine builder. It gets the top level (ambient occlusion, depth of field, light shafts, finer shadows and more) and stays compatible. Race, downhill and everybody else: don't edit it; write what you need in `loudbox-2/parts8/engine/WANTED.md` (what, for which picture, how it should be called).
- `parlor.js`, `people.js`, `next/index.html`: as in BRIEF8, don't edit, report.
- Drawn pictures (people, painted backdrops, posters, textures, anything a painter does better than a render): write the exact wish into `loudbox-2/art/<game>/WANTED.md` (what, which view, which light, which poses, size, background). The main session has them drawn and puts them into the same folder. Go on with the rest meanwhile.

## How to work
- Before you build: write the ten things that would lift your game most, best first, into `loudbox-2/parts8/<id>/SKY.md`. Build from the top. Cross out, add, reorder as you learn.
- After each step: full-size stills, a contact sheet of the motion (10 pictures over one second), and a picture of the race next to yours. Ask "would a stranger believe this is a paid game?" and "what's the cheapest-looking thing in this picture?" Fix that thing. At least five such rounds, written down in `loudbox-2/parts8/<id>/LOG.md` with the picture names.
- The game in `next/games/` stays playable all the time; the owner may open it at any moment.
- Milestones: when a step stands and is tested, say so in a few lines, then go on. Don't stop at the first milestone.

## Think like a player (the owner, 30 Dec 2026, binding)
"You have to think of random shit that a player would fine fun or trying to do." They had tried to drive the truck over the giant train bridge into the city, and it was only scenery.
1. Everything that looks as if one could drive on it, climb it, jump off it, hit it or go into it either works or stops one in a way that makes sense. Nobody drives through a thing.
2. Where it leads has to be worth it: the bridge first led back to the old entrance ("Kind of lame"), now deep into the city.
3. Before something is called done, somebody plays ten minutes on purpose NOT as intended and writes down what they tried. The list: briefs/player-tries.md.
4. Nothing one can't see may hold, push or stop the player.
