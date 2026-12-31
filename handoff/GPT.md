# Loudbox: a brief for GPT

You are helping with Loudbox, a media player for Windows with games in it. The biggest one is Storm Chasers: you chase tornadoes, drive through farmland into a city called Vesper, get out of your truck and walk into a bar, The Last Round. Your own music plays the whole time.

- Repository: https://github.com/giesea59/loudbox (public)
- Start from the branch `warlord/handoff`. Not `main`, it is much older.
- Read `HANDOFF.md` there first, sections 11 to 13 above all, then `games/NIGHT-OUT.md`.
- Two others work on it too: one on the owner's PC (branches `warlord/*`) and one in the cloud (branches `claude/*`). Please stay inside the jobs below, or you will do something twice.

## How it is built
Plain JavaScript and WebGL2, no framework, no build step. `index.html` is the player (Windows line ends, keep them), `server.js` runs in Deno, `games/`, `rooms/` and `town/` hold the games. Lines are long and dense on purpose. Match the style around you and don't reformat.

## Job 1: more to say in the bar (start here, needs no graphics)
File: `games/night-words.js`. All the guests together share 146 short lines, so they soon repeat themselves.
- Read `games/night-rules.js` first: who the people are, and when each key is asked for.
- Write at least 15 new lines for each personal list: `talk/duke`, `talk/marge`, `talk/sal`, `talk/eddie`, `talk/kid`, `talk/needles`, `talk/rosa`, `talk/mae`, `talk/hank`. If `night-rules.js` has people without a list, give them one.
- Double the short lists: `gossip/...`, `confront/...`, `warn`, `out`, `host`, `laugh`.
- Dry, short, spoken. Most lines under 60 characters. Everybody sounds different. A line has to make sense without the one before it.
- Keep the placeholders `{b}`, `{x}` and `{$}` where a key uses them, and don't rename any key.
- Add lines that fit the storm outside, the late hour, a lost game of pool, somebody back from a night in the cell.
- Check: `node -e "global.window=global;console.log(Object.keys(require('./games/night-words.js').T).length)"` still runs, and no line is there twice.

## Job 2: a rescue call in free roam (a design first, then code)
Described in `games/NIGHT-OUT.md` under "Next: what else comes up by itself". Once in a while the storm heads for one of the seven towns, the radio says so, and whoever drives there in time can help. Whoever doesn't hears later how it went.
- What stands in the way: `games/storm-rescue-play.js` begins with a new land and a black picture. It needs a way in that keeps the land, the truck and the storm, and a way out that gives them back.
- Write the plan first as `handoff/briefs/rescue-call.md`: which functions change, what is kept, what can go wrong. Then build it behind one switch that is off.
- The rules can be tested without a browser: `node games/storm-rescue-test.js` (over ten minutes).

## Job 3: read with fresh eyes
Read `games/storm-bar.js`, `games/night-out.js` and `town/roam-truck.js` and look for real faults: something that is never freed, a key that does two things, a state one can't leave, the player stuck between truck and street. Report file, line, what the player does and what goes wrong. Only what you can point to in the code. Put it in `handoff/reports/gpt-review.md`.

## Rules
- Your own branch for each job, named `gpt/<job>`, and a pull request. Don't push to `main`, `warlord/*` or `claude/*`. No force push, no releases, no tags.
- Don't merge your own pull requests. The PC session tests them in the real player first.
- Nothing private in the repository: no real people, no folders of somebody's computer, no songs.
- No real brands, agencies or badges. All names are made up: the town is Vesper, the station is The 11:40, the rescue unit is Outrider.
- Nothing may stop or interrupt the music, and everything has to work without internet.
- The switches `LAST_ROUND` and `HARBOR` in `index.html` stay as they are.
- Say honestly what you tested and what you didn't. "NOT TESTED" is a good answer, a guess is not.
- If you can't push to GitHub, give the owner the whole changed file, or a patch made with `git diff`.
