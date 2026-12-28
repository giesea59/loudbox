# How a room is made

A room shows the songs of a set as things in a place. It is one file, `rooms/<set>.js`, on top of `rooms.js`.
`rooms/example.js` is the plainest one there can be (70 lines, try it with `?room=example` behind the address);
`rooms/west.js` is a full one. To give a set its room: write the file, add the set to `ROOMS` in index.html
(section "rooms": `{ west: 'Wall', study: 'Shelf' }`, the word is for the tooltip), done. Folders are already in the installers' lists.
The Sky hangs at the same joint (`ROOMS`, `roomSync`, the List button) but is no room of this kind: it draws itself (`sky.js`), see `skyTheme` in index.html.

## What you get (`R`, handed to your function in `Rooms.add('<set>', R => ({ … }))`)
- `R.W`: the 3D world of `games/gl3d.js` on a canvas behind the whole page (`R.gl` too). x right, y away, z up, metres. You set `W.env`
  (a must: a small canvas will do), sun, fog, `W.post`; every picture you `W.add`/`W.many` your things. The base calls `W.clear()` and `W.render()`.
- `R.list`: the songs to show, in order (`t.key`, `t.title`, `t.artist`, `t.album`, `t.cover`, `t.dur`, `t.year`, `t.added`), `R.n` how many.
  It is whatever the list would show: all songs, a playlist, Liked, an album, a search, any sort order.
- **The walk:** `R.pos` is where you are, in your own unit (columns, shelves, miles); `R.vel` how fast. The base moves it with weight toward
  `R.aim` (wheel, drag with a fling, keys, the playing song). `R.go(k, now)` walks to the k-th song.
- **Cards:** the picture of a song as a texture. `R.sheets(w, h, pages)` once per window size, then `R.card(k, far)` every picture for every
  song in sight: it gives `{ page, cell }` or null, and the base has your `paint(g, t, k, w, h, quick)` draw the missing ones, the nearest first (quick: you are walking fast, paint roughly; it is painted again when you slow down),
  at most a few a picture, so nothing hitches. Sheets: `R.cards.pages[page].tex` (use it as `emisMap`), read it in your shader with
  `Rooms.CARD` (`vec4 card(vec2 U)`, the cell comes in `TI.x`) and `Rooms.cardU(R)`. `R.fresh(t)` paints one again.
  `R.sheets(w, h, pages, { mips: true })` keeps smaller copies, so that cards drawn much smaller than they were painted don't glitter.
  (If you copied `Rooms.CARD` before 24 Dec, 8 AM: take it again. It picked the cell with a division of floats, and on Intel chips
  every card in a sheet's first column came out empty.)
- `R.cover(t, k)`: the cover as a small picture (256) or null; then it is on its way and the card is painted again when it has come.
- `R.info(t)`: `{ plays, skips, last, first, hour, day }`. `R.ctx.liked(t)`, `R.ctx.current()`, `R.ctx.playing()`, `R.ctx.parts()`.
- `R.zone`: where the list would be, in window pixels: put what matters there, the header and the player bar lie over the rest.
  `R.w`, `R.h`, `R.dpr`. `R.ray(x, y)` and `R.spot([x, y, z])` go between window and world.
- `Rooms.hash(text, salt)` (0…1, always the same), `Rooms.lines(text, m, width)` (m lines broken at the spaces; inside a word only where nothing else is left: Japanese, Chinese, Thai, and words of more than 16 letters).

## What you must give back
- `open()` (async: make meshes and materials), `size()` (the window changed: call `R.sheets`), `lay(n, was)` (a new list),
  `ends()` ([first, last] place of the walk), `see(k)` (the place from which the k-th song is seen), `page()`, `wheel()` (places a notch),
  `perPx()` (places a pixel of dragging), `paint(g, t, k, w, h)`, `hit(x, y)` → `{ k, part }` or null (`part: 'like'` likes instead of plays; `part: 'artist'` or `'album'`: a click goes to that song's artist or album, a right-click gets their menu;
  give `say` ("Go to …") and `x`, `y` in the window with it, and the base shows the words there while the hand is on it),
  `frame(f)` → `[{ eye, at, fov }]`, `close()` (give everything back that isn't the world's).
- Optional: `sorted: true` (the room groups its songs by the order chosen: `lay` also comes when another order leaves the row of songs as it was), `step(k, key)` (where an arrow key goes), `mid()` (the song in the middle), `carry: true` (a thing can be dragged onto the
  player bar: it plays next), `on(what, t, k, more)` for `'play'`, `'skip'`, `'like'`, `'press'`, `'let'`, `'alike'` (more: the songs like t).
- `frame(f)` gets `f.dt`, `f.pos`, `f.vel`, `f.hover`, `f.sel` (the keyboard's song), `f.cur` (the playing one), `f.playing`, `f.calm`
  (reduced motion: nothing moves by itself), `f.carry`, and `f.a`: the music (`kick`, `snare`, `bass`, `onKick`, `onDrop`, `drop`, `level`,
  `vox`, `drm`, `bas`, `oth` when the song is split). The song should play the room; without music it still lives.

## One step back
Whoever opens an artist or an album through a name (in the room, the menu, the keyboard) comes back to where they were with the button over the card ("Whole map", "Whole wall": `WHOLE` in
index.html), Escape, Backspace, the mouse's back button or "Songs". The page keeps what lay there before (`stepHere`, `stepGo`), the base keeps your walk (`R.pos`). A room with more to remember has
- `where()`: anything you need to lie as you do now, and `put(b)`: `b.own` is what `where()` gave, `b.song` the key of a song to show instead (after `lay`; `was.back` holds the same).
- `empty(x, y)`: a click on nothing. `hit` may also give a thing that is no song: `{ k: -1, part: 'ship', say, x, y, go() }`; a click calls `go`.
- `place(zone, list)`: on an artist's page the songs' place lies under the card; give another one (`{ x, y, w, h }`, in the window) if yours is better beside it.
- `R.ctx.back()` goes one step back, `R.ctx.part()` says what is shown: '' (what the view holds), 'name' (opened through a name), 'page' (through the Artists view); `R.ctx.there(part, t)`: is that name's page the open one?
  `R.ctx.holds(t)`: is there a step back that has this song, `R.ctx.home(t)`: go there, `R.ctx.whole(t)`: everything, at this song, `R.ctx.lure(t)`: the button says "Sails to …" (null: its own word again), `R.ctx.busy()`: a menu is open.
What is shown never changes what plays next. `rooms/pirate.js` uses all of it: the ship (`sailTo`, `brink`, `underWay`).

## X: the set's toy plays with the room itself
X (the button with the spark, and the key) arms the set's toy: the six-shooter in the Wild West, the wand, the cannon. With a room in front it must
work on the ROOM, not on the list under it. A room gets all of that by having these (with a room without `arm` in front, the toy is only for show: it
must never touch the list or the player behind the picture; `listRoomed()` in index.html sees to that):
- `arm(on, S)`: X was pressed (true) or the tool is put away (false: X again, Escape, the List button, another view, another set).
- `down(x, y, S)`, `move(x, y, S)`, `up(x, y, S)`: the hand while armed, in window pixels (`R.ray(x, y)` makes a ray of it). A room that only
  needs the press can have `shoot(x, y, S)` instead of `down`. While armed the base sends you no clicks, no hover (`f.hover` is -1, `f.armed` is
  true) and nothing plays; the wheel and the keys still walk. Only presses on the room reach you: the header and the player bar work as always.
- `marked()`: true while something is broken (it shows Reset), and `mend()`: Reset was asked for (Z, or "Put everything back" in Customize):
  put it all back in a way worth watching, and take your time over it (the base draws at full pace for four seconds). Return false if there was nothing.
- `toyName`, `toySay` (optional): what the hint says when X is pressed ("Six-shooter: Aim for the nails. Z puts it all back. X to stop."). `toyCursor(g, x, y)` (optional): draws the cursor over the room, instead of that of the set's own toy.
- `S` is the state of the set's own toy in the page (`TOYS[pattern].init()`), from which the page draws the cursor over the room: for the six-shooter
  `{ n: rounds left, re: seconds of reloading, kick, turn }`. Use it (West takes a round per shot and refuses while `S.re > 0`) or leave it alone.
  A set without a toy of its own gets a plain crosshair.
- What you break must stay until Reset, also when the list changes (keep it by `t.key`), and every song must still be playable when the tool is
  away: a thing that was shot off comes back by itself. Never stop the music for it: no long work in a press.
`rooms/west.js` is the example: search for "X: the six-shooter".

### What breaks
What X does belongs to the set and to nothing else: a thing of THIS place breaks the way that thing breaks, by the hand of somebody who is there
(at the desk of the Gaming Room you throw controllers). Never the songs, the list or the player: they are what holds while the rest goes to pieces.
- `rooms/break.js` (loaded at the first X, with `await Rooms.file('rooms/break.js')`) is the shared part: `Rooms.Breaks(R, { fo, vh, floor, wall, glsl, … })`
  gives you a world of loose things (`B.world.add({ p, half, m, held, s })`: `held` is how hard a blow must be before it comes off), `shatter` and
  `shard` for what splinters, `cleave` for hollow plastic that bursts into a few big shells (work it out ahead, it takes a moment), sparks, dust and glints (`B.bit`), wires, glass, sounds that are made and not loaded (`B.ear.play('glass', …)`), and the way
  back: say `B.note(() => …)` for whatever you change, and `B.rewind()` runs all of it backwards.
- Its light is yours: `glsl.light` must have `lightAt(P, N)`, and `flashAt(P, N)` for what lights up only for a moment. What falls must look as if it
  had always lain there: same light, same grain, its shadow on the table.
- Behind a thing that can leave its place there must be a picture without it. For a painted room: paint it again without its loose things, and each of
  them alone, by the same lights (`streamroom-break-*.webp`: the bare desk above, the things below).
- What holds the songs may answer a blow too, as long as it stays whole and can be read: the Gaming Room's monitor hops, the controller goes to pieces on it,
  and in the end the desk gives way under it. When it stands elsewhere than in the painting, clicks must follow it (`onTv`).
- After everything has been broken the place must still be seen: when a lamp goes out, let more of the night in (`dark`), and give what lies in the dark a
  light of its own while it breaks (`ember`).
- One blow, several answers: a hard one does more than a soft one, what flies hits the next thing, what is spilled runs, what has a wire sparks, and the
  music goes through all of it. Then leave them a mess worth looking at, and a rewind worth watching.
- With Animations: Calm there is no shake, no flash and no slow motion; things still break and come back.
`rooms/streamroom-break.js` is the example. The lab reads `parts()` of it. How to do the next one, step by step: `rooms/BREAKING.md`.

## The whole window
A room with `full: true` gets the whole window: the header, the plain list and the player bar step aside (`html.roomfull`, `roomFull` in index.html) and `R.zone` is the window.
J or Escape brings the menus back and gives them away again (as in The Sky), and which of the two somebody likes is remembered for each set (`store.roomBars`). With the menus up, the room's canvas is the place between them (`R.boxed`, `Rooms.box`):
`R.w`, `R.h` and every x and y count from its own corner, so lay everything out as ever and nothing lies under a panel. In a listener of your own take `R.ox`, `R.oy` off the pointer's place. While a game has the window, the room is away. An artist's or album's page always has its menus. Such a room must hold everything a first-timer needs, by mouse and by keyboard:
- a way to find a song: `R.ctx.find()` puts the keyboard into the (unseen) search box, `R.ctx.finding()` says `{ on, text }` for you to show, `R.ctx.unfind()` ends it. What was found comes as a new list, as always.
- the player: `R.ctx.deck` has `toggle()`, `next()`, `prev()`, `playing()`, `level()` and `vol(0 … 100)`, `mute()`, `at()` → `[seconds, length]`, `seek(0 … 1)`.
- the way out, in plain sight: `R.ctx.menus(true)`.
- the game that belongs to the set, if it has one: `R.ctx.game()` gives `{ play: 'Shoot asteroids', word: 'asteroids', start() }` or null. The page's own button for it is hidden while the room is in front (index.html, `#gamePlay`).
A room with `voice: [font, colour, number]` explains nothing in white boxes: its things must say themselves what they do (a word or a sign on them). `say` then only shows the time under the pointer on `part: 'pos'` and, if `number` is 1, how loud it is while `part: 'vol'` moves, bare, in that font. The wheel over `part: 'vol'` (with a `roll`) or close to it is the volume, five for a notch. An arrow that turns pages may have `turn: 1` or `-1` (or say "Page down", "Page up"): held down it goes on, faster and faster.
When a search finds nothing, the page says so in the room's lettering, 42 % down; `says: '74%'` puts the words where the picture is dark, and `none: true` leaves them out, because a board of the room says it itself. A room that takes every typed letter as a question (the Haunted House) says `typed: true`: then the page doesn't promise that J brings the menus.
A thing in the room that isn't a song comes from `hit` as `{ k: -1, part, say, x, y, go() }`. With `grip(e, 'down' | 'move' | 'up', dx, dy)` it can be dragged (a knob, a needle), and `roll(x, y, notches)` of the room
is asked first when the wheel turns: true means a thing took it. The controls can also be real buttons of the page, laid on the things of the room by their corners (`rooms/wizard-desk.js`: the drawers, the strip, the tabs of the book; they stand there only while `html.roomfull` is on).
`full` may be a getter: a room that needs space for its controls gives false in a small window and keeps the menus (call `roomFull()` when that changes). A room with `carry` says in `drop(x, y)` where a thing let go plays next, since the player's bar is away.
No two sets may share the same idea of an interface. `rooms/rain.js` is the example: a radio, a record's sleeve, writing on the glass.
A camera may have `shift: [x, y]` (half pictures), as a photographer's shift lens: upright things stay upright though the eye is above them.

## What the base does for you
A press of the mouse doesn't move the keyboard's place (a click plays; only keys walk the room).
The page's own list stays in the page, unseen, so screen readers and the keyboard have a normal list: arrows, Enter, Home, End, Page,
Shift+letter (jump), Escape. Click plays, right-click opens the song's menu, the search box and the sort order just give you a new list.
The scene of the set waits while you draw. One minute out of sight, or leaving the set, and everything is given back.
The first picture of a room is drawn unseen; it is shown when the graphics card has built every program in it, after 0.9 seconds at the latest. What only comes later (splinters, holes) should be drawn once, tiny, in the first pictures: a thing whose program is still being built is left out. Dice in a shader throw whole numbers (`h1` in any room): made with `fract` of large products they give one corner two values on Intel chips, and every noise ends in straight cuts. Printed letters come from `Rooms.strokes(TYPE, gap)`, which knows accents and joined writing. And keep long formulas out of the shaders: a street made of formulas took the small chip five seconds to build, as two pictures it takes none.

## The bar
`lab/next/BAR.md`: a still that could be a photo, four things alive at different speeds, one moment worth sending, under 50 ms to the hand.
Only what is near exists: 15,000 songs must walk as lightly as 24. Never stop the music: no long work in one piece.

## What a room may cost

`Rooms.add(set, make, needs)`: a room that draws its own sheet and shows it as one picture says `{ flat: true }`; then the 3D base keeps no smoothing, shadow or mirror buffers for it (65 MB less at 1600 x 900). One with real things in it but no shadows says `{ noShadow: true }`. A flat room makes its big sheets `* R.fine` wide: where pictures come late, the base sets that to .8 and then .62 and calls `sheets()` (or `size()`) again. Skip what lies hidden behind something else, and draw what is far and slow every second picture.

## Classic is no room

`rooms/classic.js` and `rooms/classic.css` live here because this folder is in the installers' lists. They dress the page's own header, list and player: the buttons are
moved to their places while Classic is on and put back when it is off. `classicWant` in index.html decides when that is (the set is Classic, with no pattern, frame,
picture or art behind it, and the player isn't a bar).

## Programs, and rooms that can't open

Build programs with `P = await R.programs({ name: [vertex, fragment, plainer fragment] })` (rooms/deepsea.js). They are built side by side while the page goes on, and one that fails says its name; `null` comes back when somebody left meanwhile. Inside a loop read pictures with `textureLod(pic, uv, 0.)`, never `texture`: on Windows a loop whose length isn't fixed can't be built with it, or takes minutes.

A room that throws while it opens or draws its first picture is given up: the plain list and the player's own controls come back, and a message says why. A room that needs longer than 2.5 seconds gives the controls back until it stands.
## Classic is no room

`rooms/classic.js` and `rooms/classic.css` live here because this folder is in the installers' lists. They dress the page's own header, list and player: the buttons are
moved to their places while Classic is on and put back when it is off. `classicWant` in index.html decides when that is (the set is Classic, with no pattern, frame,
picture or art behind it, and the player isn't a bar).

## Skins are no rooms either

`rooms/skins/` holds the looks that people's own AI agents write for one song, and the commands they use (`SKINS.md` is their guide). A skin lies over the whole window in a sealed box; while it is up, the room under it is closed.
