# Start here (first saved 25 Dec 2026, 10:20, when the laptop went off; brought up to date by the cloud session the same evening)

This branch (`warlord/cloud` = `warlord/beta2` + this folder) is for working only. **Never merge `war/` into `warlord/main` or `main`.**

## Branches (25 Dec, evening, after the cloud session)
| Branch | What | State |
|---|---|---|
| `warlord/main` | the war's main line | 2.2.0-beta.1, published |
| `warlord/beta2` (a56560e, 25 Dec 3:12 PM) | 2.2.0-beta.2 with everything below merged in, plus racing with a thumb and the two-player fix. Since 3:20 PM the laptop works on it and looks at it on the RTX; the cloud session leaves it alone | check + smoke PASS after each merge, on Linux without a graphics card. The owner's Loudbox still runs bb56efd. NOT published |
| `warlord/wizard`, `sky3`, `pirate`, `west`, `lantern`, `fanedit` | the rooms, the sky, clips | all merged into beta2, nothing open on them but the look on the laptop |
| `warlord/mobile` | the Android app on today's Loudbox: all games, the four rooms with a finger, Night Radio, a separate "Loudbox Test" that can update itself from pre-releases `test-android-<n>` (the owner wants files in the chat instead: publish none) | see `logs/mobile.md`; not merged into beta2 |

What each builder did and measured: `logs/`. What the two testers found and what became of it: `logs/testers-round3.md`.

## Order
1. Laptop: look at everything in "What needs the laptop". Take the new `tools/` first (the old ones named their 3,000 songs wrongly).
2. Then, on the owner's word: install, zip, update rehearsal, publish beta 2.
3. Phone: `logs/mobile.md`, "Open".
4. Later: Classic (record crates) and Mad Lab (jars): `briefs/room-*.md`, `briefs/ready-*.md`.

## What needs the laptop
- The look at every room and the sky on the RTX at 2560x1600 (1.5) with 3,000 songs. Without it nothing here counts as finished: the speckled books were only to be seen there.
- Speed on real graphics chips, sound, the Loudbox window itself, `share/make-zip.ps1`, the update rehearsal, publishing beta 2, installing on the owner's Loudbox (only on their word, each time).

- `warlord/west` 8646151 was saved in the middle of work: the laptop's own `wt/west/scratch` may hold files up to 24 minutes newer. Look before clearing anything there.
- The Intel path of the clips (`fanedit`, 8efe38d) was never run on an Intel chip to the end.

## Not looked at on the RTX yet, from the cloud's last commit
- Street race with keys (here it only crawled: the car moves off with W), and Street race for two: in `games/gl3d.js` `once()` each half now clears only its own part. Seen only in the simple picture on the phone page.
- `sky.js` on `warlord/mobile` has touch code and stands farther back in an upright window. It is not in beta2 and wants a look with a mouse before it is merged.

## Rules that count everywhere
- `BAR.md` word for word; `GOBLIN.md` for builders. `<war>` and `<home>` stand for folders on the laptop: the tools drive Edge on Windows and need other paths (and Chromium) elsewhere. index.html has CRLF line ends, rooms/*.js and sky-things.js have LF.
- No force-push, no rewritten history, no deleted or replaced tags or releases. No Android release. PR 8 (friend play) stays out until the owner has tested it.
- Never fake a result; what could not be seen or heard is marked NOT TESTED. Test songs have made-up names. Nothing private into this public repository.
