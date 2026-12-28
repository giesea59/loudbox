**28 Dec: the cloud's jobs below are handed over to the laptop's session: read HANDOVER.md first.**

# Start here (saved 26 Dec 2026, 16:20, when the laptop was shut; the older page is in git)

This branch (`warlord/cloud`, folder `war/`) is for working only. **Never merge `war/` into `warlord/main` or `main`.**
Out since today: 2.2.0-beta.2 (tag v2.2.0-beta.2, pre-release; it also runs on the owner's Loudbox). Everything below goes into 2.2.0-beta.3 or later. Latest stays v2.1.0.

## Yours in the cloud (only code, tests in Chromium). Nobody on the laptop touches these branches until the owner is back
| Job | Branch | Brief, log | What's next |
|---|---|---|---|
| 1. The map's way back and the ship; the better voices; the archery computer; plays in Stats | `warlord/chart`, `warlord/quick`, then joined in `warlord/next3` | `briefs/owner-26b.md`, `logs/chart.md`, `logs/quick.md` | quick is DONE and tested by its builder; chart: run all its tests again, films, check, smoke, two windows; merge chart and quick into next3; then a tester who built nothing (as the brief says), then the mends |
| 2. A real video editor | `warlord/studio` | `briefs/studio.md`, `logs/studio.md` | go on with "the bones"; the last commit (86d112f) is work in progress, not tested: window, shelf, panel and saving are next |
| 3. The race's garage: money, upgrades, ladder | `warlord/garage` (from racedrive) | `briefs/garage.md`, `logs/garage.md` | data and sums are committed (last commit 9a00cab is work in progress, not tested): first the simulation of a new driver's evenings, then the menu's way through it, then the workshop drawn with what the engine has |
| 4. The race's pieces together | new `warlord/race` from `warlord/racedrive`: merge racecars, racesound, racelook | `briefs/race26.md`, logs of the four | racelook conflicts in `games/race.js` (both sides stay whole: read `shared` lines in the logs); wheels right way round, new sounds, dry street, new driving in one game; measure with the model person in the log |
Two or three builders at once. Merge nothing into `warlord/main`, publish nothing, no Android release: the owner's laptop decides (graphics card, sound, install). PR 8 stays out until the owner says so.

## NOT yours: they wait for the laptop (Blender, Flow, the big graphics card, the owner's ears)
`warlord/town`, `warlord/townmusic`, `warlord/racelook`, `warlord/racecars`, `warlord/racesound`, `warlord/bows`, `warlord/bowlook`: read them, never push to them.

## Good to know
- The owner heard the new V8: "that sounds a lot better". Updates go to them as they come, short, in plain words, one picture or sound per message, pictures full size.
- Briefs and logs name paths of the laptop: `<war>` is its work folder, `<home>` the home folder. `tools/` holds what drives a browser there (Edge on Windows); in the cloud use Chromium, adapt a copy, don't change the ones here. H.264 may be missing in Chromium: then test the editor's coding with VP9/AV1 and mark H.264 NOT TESTED.
- `BAR.md` word for word; `GOBLIN.md` for builders. index.html has CRLF line ends, rooms/*.js, studio/*.js, games/*.js LF. The .gitignore is a list of what is allowed: `git add -f` for new files, and a place in share/make-zip.ps1.
- No force-push, no rewritten history, no deleted or replaced tags or releases. No key, no name, no address, no song or film titles of the owner in this public repository. No maker's names of cars.
- Never fake a result; what could not be seen or heard is marked NOT TESTED.
- Write what you did into `war/logs/<job>.md` on this branch and push after every step: the laptop reads it when it's back.
