The signs of the town: names and sleeves on real things in the pictures of the ring (test/worldmenu/ring).
signs.js      works a sign out in the picture's own light (WebGL), once per artist; the town lays the result over the view and mixes "at rest" with "its lamps are up"
letters.js    what is written: lettering and layouts (2D canvas), only typefaces every Windows has, changed by hand (narrow, swelled into wood type, shaded, set crooked)
draw-sign.js  one entry of signs.json + one artist -> the pieces with their boxes
make.py       writes signs.json
rig.py things.py builds.py pack.py   things that were not in the picture (billboard, lamps, cloth), rendered with the picture's own lens (Blender, processor); built/ holds the results
A sign: id, view, land, what, size (1 the best places, 2, 3 small), place (a theme or game that lives on the same thing, if any), faces: [
  kind   paint, burn, carve, box, screen, built, print, mirror, spill, ...   draw: which layout of letters.js, ink: size of the drawing
  quad   four corners in the picture's pixels from the upper left clockwise   box: x, y, w, h of what is replaced   size: meters
  front  outlines of what stands in front   ground, not: where its lamps' light may fall and where not   built: the rendered thing
  albedo how light the surface is by itself   wear: how much paint is gone, how much grain shows, -, how much covers   rest: how far its lamps are up at rest   x: numbers of the kind ]
