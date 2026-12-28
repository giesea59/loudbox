# The Hunt: a hunting game that plays your library

Alex's idea (28 Dec): small animals are songs, medium ones albums, large ones and predators artists; whoever adds music adds their own DLC. It takes Meadow's place once Alex has seen it and said yes.
Until then `rooms/meadow.js` stays, and the hunt opens in any set with `?room=hunt` behind the player's address.

## How you hunt
- You stand on a trail through a mountain valley, an hour before sunset, with a walnut bow. Look round with the pointer, walk with the wheel (arrows and Page keys too). Every forty metres or so is another clearing with its own animals.
- **Hold to draw, let go to loose.** A quick click is a quick shot: it draws just far enough. A full draw flies flat and fast, a half one drops and takes longer, so what runs can get away.
- **Geese and crows are songs. Deer and boar are albums. Wolves and bison are artists**, back at the edge of the wood, and they see you first.
- Whoever you aim at says its name, small and beside it, and only that one. Nobody wears a tag.

## What a hit does
Nothing dies: it is a song somebody likes. The arrow breaks into light, the animal shakes itself, takes on a warm glow, comes over and **walks with you for as long as its song plays**. When the next one starts, it goes back to the wild and the next comes out of the grass.
So what plays is never a line of text: it is who walks beside you. Paused, it grazes; playing, it is awake.
- A song plays. An album plays from its first song to its last. An artist plays what you hear most of them first.
- A miss sticks in the ground, and what stood near it runs. It comes back.

## Finding one song among 20,000
- **Call** (the sign, or /): type, and only what answers comes out of the wood: the best match stands nearest. Escape sends everyone back.
- The keyboard's list works as in every room (arrows, Enter, Shift+letter), and the sort order decides who lives where: by artist, a whole stretch of valley belongs to one pack.

## New music, new animals
What was added in the last two weeks wears light on its back until it has been hit once, and has a rarer coat (snow goose, black wolf). The trail sign counts them; its board walks you there. An artist who is wholly new is a pack nobody has seen here.

## The player
A trail sign beside the path, carved: what plays and how far it is (press the groove to go there), back, play, next, like, shuffle, repeat, how loud, call, what is new, and the way back to the menus. The wheel over the notches is the volume.

- An arrow at the sun brings the night (moon, stars, eyes in the dark), one at the moon brings the day back. After nine in the evening it starts as night. (Built, never seen: see below.)
- Birds fly up when an arrow lands near them; tracks lead from the path to the artist; an artist's hit slows the moment down.

## PAUSED on 28 Dec, 2:14 PM: work in progress
Alex: "I'd rather it be as realistic as possible, same standard as the storm chasers." And then: "Well then you should focus on the storm chasers instead of hunting". So the hunt waits; nothing new until Alex asks for it.

### What is still short of that standard
1. **Animals:** about 4,300 triangles each with drawn-on fur and thin hair layers. Close up they look like game models: the geese stand stiff, feet slide a little when they turn, the wings are flat boards. Needs denser bodies, real eyes, wings with feathers, weight in the turns.
2. **Land:** made from formulas. The path is blurred close up, the slopes are bare earth, there are no stones, bushes, fallen wood, water. Needs photographed ground (free licence) and undergrowth.
3. **Trees:** the birches are round clumps and glow like flames; a spruce close to you is flat cards.
4. **Light:** shadows go nearly black in the grass, sunlit grass goes nearly white; the light doesn't bounce.
5. **Mountains:** a painted strip with some needle-thin peaks; they don't move against each other when you walk.
6. **You:** the bow and glove are pictures from the archery range in fixed light; no body, no breath, little weight in the walk.
7. **Sound:** made by formulas and never heard by anybody. Needs recorded wind, birds, bowstring, wolf, bison.

### Tested here (no browser, no graphics card, made-up songs)
A hit plays the right song, album or artist; the animal comes along and changes with the next song; the press by mouse events; back, next, like, shuffle, repeat, volume, call, new, menus on the sign; right-click; 300 and 19,800 songs; both views; calm; closing.
Seeking in the groove was not pressed. Keyboard walking was not tried. A sentence like "nothing answers" when a search finds nothing is still missing.
### Not tested
A real browser, a real graphics card, speed (about 950,000 triangles and 540 draws a picture at 1280 x 720), any sound, Alex's own library. Night was never seen: the test was stopped before it had a picture.
Tests and picture makers: rooms/hunt-tools (they need page.js and its friends from the shared folder, loudbox-themes/tools).

## Afterwards, in this order
1. The wolf keeps away from where you look.
2. Weather and hour from the song: mist for quiet ones, wind and rain, night with eyes in the dark for the hard ones. What a drop does: the whole herd runs.
3. A day's bag: the camp fire at the end of the trail, with everybody you hit today round it (it is a playlist, and can be kept).
4. What breaks with X (rooms/BREAKING.md): the sign, fence, dead trees. Never the animals.
5. A hare and a bear: the pack has none; the fox of the same maker's base pack could be added.
