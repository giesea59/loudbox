The signs of the town: names and sleeves on real things in the pictures of the ring (test/worldmenu/ring).
signs.js      works a sign out in the picture's own light (WebGL), once per artist; the town lays the result over the view and mixes "at rest" with "its lamps are up"
letters.js    what is written: lettering and layouts (2D canvas), only typefaces every Windows has, changed by hand (narrow, swelled into wood type, shaded, set crooked)
draw-sign.js  one entry of signs.json + one artist -> the pieces with their boxes. TownSign.both(S, sign, who, { K: 2, base: folder of built/ }) gives [{ box, rest, lit }];
              TownSign.fit(sign, who) says how high the letters come out, in pixels of the picture (under 7 nobody can read them): choose a sign that suits the name
make.py       writes signs.json out of surfaces.py (the table of all surfaces: change it there, never in signs.json)
hung.js       the signs at work in the town: works them out in spare moments and gives them to draw.js, which paints them into the view's own picture
bundle.cjs    node bundle.cjs <town/>: puts signs.js, letters.js, draw-sign.js and hung.js together as town/signs.js, writes town/signs.json and town/signs/ (the built things)
stage-two.cjs stage-two-page.cjs   the exact changes in town/draw.js, town/town.js and index.html that hang the signs up in the town
Who hangs where is decided by town/hang.js (which land: town/music.js).
rig.py things.py builds.py pack.py   things that were not in the picture (billboard, lamps, cloth, boards, log gate), rendered with the picture's own lens (Blender, processor); built/ holds the results
A sign: id, view, land, what, size (1 the best places, 2, 3 small), place (a theme or game that lives on the same thing, if any), corner (0 to 2: which corner of its land), from (used only when so many artists live in the land),
          guest (the land's place for people without a sign of their own), takes (so many bills at once), bare (light, sand, stones: it has no outline that could be lit), faces, back to front: [
  kind   paint, burn, carve (stone, sand, snow; x[3] > 0: embers in it), box (lit panel with letters), screen, print (paper), neon (tubes, lit letters, sparks), light (on fog),
         lit (shines by itself), built (rendered thing with a panel), mirror (face number "of" upside down in water), spill (a screen's light in front of it), bulbs (running lights)
  draw   which layout of letters.js, look: its choices, ink: size of the drawing
  quad   four corners in the picture's pixels from the upper left clockwise   box: x, y, w, h of what is replaced   hit: where one points at it, if not quad   size: meters
  calm   [how much calmer the wall is in its lamps' light than it was painted, how high its boards are in meters]
  bend   how far round a tank or tower it goes, how far its middle hangs down
  front  outlines of what stands in front   ground, not: where its lamps' light may fall and where not, soft: how soft that edge is   built: name of the rendered thing
  albedo how light the surface is by itself (the light on it = the picture divided by this)   lamps: where they hang (meters), which way, how strong   tint: color of a light behind it
  even   how much the surface's own old drawing is wiped out   neutral: how far the light on it is taken for white
  wear   how much paint is gone, how much grain shows, how wet, how much covers   rest: how far its lamps are up at rest   x: numbers of the kind (words in signs.js) ]
