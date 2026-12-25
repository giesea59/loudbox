# Start here (saved 25 Dec 2026, 10:20, when the laptop went off)

This branch (`warlord/cloud` = `warlord/beta2` + this folder) is for working only. **Never merge `war/` into `warlord/main` or `main`.**

## Branches
| Branch | What | State |
|---|---|---|
| `warlord/main` | the war's main line | 2.2.0-beta.1, published |
| `warlord/beta2` (bb56efd) | 2.2.0-beta.2: rooms, sky, radio, video edits | runs on the owner's Loudbox, NOT published |
| `warlord/wizard` (3a96d17) | Wizard's Study: books, owl, lyrics or dancing ink, turning case | all points done, tested by its builder; not checked by anybody else, not merged |
| `warlord/sky3` (87e2ac5) | sky: ships with jobs, harbor, diner's kitchen, background | all points committed; open: smoke, long guard run, twenty openings, calm mode, final pictures |
| `warlord/pirate` (4758c70) | Pirate Storm: artist click, loupe, chart re-arranges, stories on chart and sea | all four points committed; open: final tests |
| `warlord/west` (8646151) | Wild West: torn holes, background | last commit is work in progress, NOT tested; read `git log warlord/beta2..warlord/west` |
| `warlord/fanedit` (8efe38d) | video edits on Intel chips | last commit NOT tested to the end |
| `warlord/lantern` (d0a9a4e) | Lantern Festival | already in beta2; the new points in `briefs/lantern.md` are NOT started |

All were cut from bb56efd or are merged with it. Points: `briefs/`. What each builder did and measured: `logs/`.

## Order
1. Finish west and pirate (two builders at once at most, usage in good limits), then lantern.
2. Two testers who built nothing (`briefs/attack-round2.md`, `briefs/built-beta2.md`), then merge one branch at a time into `warlord/beta2`, `tools/check.js` + `tools/smoke.js` after each.
3. Later: Classic (record crates) and Mad Lab (jars): `briefs/room-*.md`, `briefs/ready-*.md`.

## What needs the laptop
- The look at every room and the sky on the RTX at 2560x1600 (1.5) with 3,000 songs. Without it nothing here counts as finished: the speckled books were only to be seen there.
- Speed on real graphics chips, sound, the Loudbox window itself, `share/make-zip.ps1`, the update rehearsal, publishing beta 2, installing on the owner's Loudbox (only on their word, each time).

## Rules that count everywhere
- `BAR.md` word for word; `GOBLIN.md` for builders. `<war>` and `<home>` stand for folders on the laptop: the tools drive Edge on Windows and need other paths (and Chromium) elsewhere. index.html has CRLF line ends, rooms/*.js and sky-things.js have LF.
- No force-push, no rewritten history, no deleted or replaced tags or releases. No Android release. PR 8 (friend play) stays out until the owner has tested it.
- Never fake a result; what could not be seen or heard is marked NOT TESTED. Test songs have made-up names. Nothing private into this public repository.
