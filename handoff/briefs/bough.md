# Trees that grow: games/bough.js

One file, no pictures, no other files. `Bough.grow({ seed, h, wide, low, kind })` grows a tree (beech, oak, poplar) in about 0.1 s; the same seed gives the same tree. `Bough.mesh(tree, level, { leaf, tint, size })` gives its wood and its leaves as triangles: level 0 near (about 49,000 wood, 30,000 leaves), 1 from 25 m on (11,000 and 10,000), 2 from 70 m on (2,000 and 3,000). `leaf` 0 is bare, 1 full summer; `tint` is the leaves' colour as one sees it.

- **Vesper** uses it when the city is laid out: `bough()` in `share/roam/city/parts8.js`, with light and shadow baked. First in the harbor, later in the other streets.
- **Storm Chasers** can use it in the game: six to eight seeds grown once at the start, drawn many times. Wind: bend every point by its height squared, and let the leaves tremble by their place in the list (four points a leaf, in order; the first is its stalk). For a torn tree, leave out every limb thinner than a radius (`tree.limbs` runs from the thickest to the thinnest, each `{ p, r }` along the way); for a broken one, cut the first limb at a height and drop the rest.
- NOT TESTED: in Storm Chasers itself, in a real browser, how fast many of them draw.
