# How the video editor is built, and how four people go on side by side

The editor is this folder. `index.html` only knows where it's opened from (`studioOpen()`, the key J, a button, quick search, two menus) and hands it `studioBridge`: the library's videos and songs, the volume, a way to pause the player's music, a place in the settings. It's loaded when it's first opened and gives everything back when it's closed. No library, no build step: plain modules, one file one job.

## The files

| File | What it does | Knows the page? |
|---|---|---|
| `model.js` | A project as plain data, every change a function `project → project`, undo. Times are whole ticks, 240,000 a second. | no (node runs it) |
| `helper.js` | The helper's side (`/api/studio/…`): what a file is, where each coded picture lies, small pieces for scrubbing, sound, waves, saving, x264. | – |
| `media.js` | Films picture by picture (WebCodecs), little pictures, waves. Never more than three lines to the helper at once. | no |
| `pics.js` | Which pictures a moment needs, and keeps them on the graphics card. | no |
| `draw.js` | Puts a picture together (WebGL2, linear light). Preview and finished file use the same code. | no |
| `sound.js` | The mix, live and for the file; a song's beats; `music(project, t)`: what the song does at t. | no |
| `play.js` | The preview: exact when it stands, quick under the hand, the sound is its clock when it plays. | the canvas |
| `out.js`, `out-worker.js` | Making the file: the sound, then every picture in a worker, packed by ffmpeg. | no |
| `studio.js` | The window: `Editor` (called `E` everywhere), keys, saving, what's put where. | yes |
| `time.js` | The timeline. | yes |
| `shelf.js`, `panel.js`, `stage.js` | Material, what's selected, the handles in the picture. | yes |
| `edits.js`, `outbox.js`, `ui.js`, `studio.css` | The list of edits, the window for making a file, knobs and menus, the looks. | yes |
| `fx.js` | Effects and transitions. | no |
| `text.js` | Words: fonts, ways to come in, presets, drawing. | no |
| `auto.js` | The director: makes a project out of films and a song. | its small window |

## Six rules

1. **A project is never changed, only replaced.** `E.do('What happened', p => M.something(p, …))` is one step that can be undone. While a hand moves: `E.turn(fn)` tries it out from where the hand began, `E.turned('What')` makes one step of it.
2. **What's seen is asked in one place:** `layers(project, n)` in `model.js` for pictures, `sounds(project)` for sound. The preview and the file both ask there; whatever is added there is right in both.
3. **Nothing waits silently and nothing blocks.** What's missing is asked for, and `news()` says when it's there. Never decode or measure in the page's own time what a worker or the helper can do.
4. **The music in the player goes on** until the editor plays by itself.
5. **Class names begin with `st-`.** The player's own styles have short names (`.empty`, `.locked`, `.row`, `.bar`, `.art` …) and reach into the editor: they made the first preview blurred and a locked track's head jump.
6. **What isn't somebody's step isn't in the history.** Which edit this is (`E.id`) and which state on the disk it began with (`E.from`) stand beside the project; a file that moved or was replaced goes through everything that can be undone (`store.amend`). Before another edit takes this one's place: `await E.safe()`.

## Where the others hook in (each place has one simple example that works)

**Picture and effects** → `fx.js` only. An entry in `FX`: `name`, `words`, `knobs: { id: { name, min, max, def, step, unit } }`, `glsl` with `vec4 fx(vec2 uv)`. The card in the material, the knobs in the panel, keyframes, "follows the kick" and the finished file come by themselves. Example: `exposure`. An entry in `JOINS` with `vec4 join(vec2 uv, float k)` is a transition; example: `dissolve`. The head of `fx.js` says what a shader can use. A card's picture: `.fx-<id>` or `.jn-<id>` in `studio.css` (two `<i>`: before and after); better, once there are many: draw it with the effect itself.
Effects that need more than one pass or earlier pictures (blur in two steps, echo): `Painter.layer` in `draw.js`, the loop over `on`.

**Text** → `text.js` only. `FONTS`, `WAYS` (how words come in and go out: today only an opacity), `PRESETS` (the cards), `draw()`. The panel's part is `Panel.words` in `panel.js`. Lyrics: a function that takes the timed lines and gives clips (`M.add(p, { track, kind: 'text', at, len, text })`), called from the Text tab. Words that move letter by letter: `draw()` gets how far in it is, and `Pics.text` in `pics.js` may then no longer keep one picture for the whole clip.

**Keyframes** → any knob of a clip or an effect: a number, or `{ k: [[t, value, curve], …] }`. `M.value()` and `M.knob()` read both. Example: opacity (the diamond in the panel). Curves are in the data already (`'line'`, `'hold'`, four numbers like in CSS); what's missing is a place to bend them.

**Sound** → `sound.js`. `loud(s, t)` in `model.js` says how loud a clip is at a time: keyframes, fades and transitions are in it, ducking would come there. `lay()` builds the notes: an equalizer goes between `e` and `to`. The parts of a song (voice, music) would be another `src` for the same clip. Pitch: `playbackRate` changes it together with the speed today.

**Speed curves** → `used()` and `srcAt()` in `model.js`: picture, sound and the little pictures all ask there.

**The director** → `auto.js`. It gets a project and gives one back, made of ordinary clips: `toBeat()`. Where the cuts go when they follow the song is `follow()` (long pictures where it's quiet, quick ones where it's loud, faster towards a drop, one right on it), which part of the song is `best()`; both only read the beat map, so node can try them. `RHYTHMS` and `STEPS` are the matters of taste. The window (`autoOpen`) remembers what was there before (`E.cutOnce`), so that another version is made of the whole films and not of the pieces. Templates and a marked stretch would go in here. A song's beats: `await beats(src, E.bridge.build)` gives `{ bpm, beats, bars, drops, kicks, snares, loud, bassLv … }`, times in seconds of the song (typed arrays: no `pop`, no `flat`).

## Trying it

`node studio/tests/model.mjs` (add a number for more rounds) after every change to `model.js`. In a browser: `war/tests/studio/` on the branch `warlord/cloud`: `mkfilms.cjs` makes films whose pictures carry their own number, `t1` (right picture at every place), `t1b` (rushing hands), `t2` (file against preview), `t3` + `t3b` (from an empty window to a finished file with mouse and keys), `t4` (every hand), `t5` (400 clips, awkward files, closed in the middle), `t6` (files from outside, the small windows), `m1` to `m4` (faults that were found and mended: two windows, nothing can be saved, shapes, one click, keys in the middle of a pull, films gone or replaced, a full disk). `COPY=<name>:<port> node m1.cjs` runs one on another copy. `node studio/tests/auto.mjs` cuts films of every length to the beat and as the song goes. `node studio/tests/save.mjs` after every change near saving: the helper's half of it (two windows, damaged files, deleting and taking back) in a folder of its own.

What's kept where: projects in `edits/` (with the version before each), files of one's own in `edits/files/`, everything that can be made again in `edits-cache/` (3 GB at most, the oldest goes), finished videos in the Videos folder under `Loudbox edits`. Originals are only ever read.
