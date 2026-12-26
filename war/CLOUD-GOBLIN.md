# For builders and testers in the cloud (26 Dec 2026, evening). Counts on top of GOBLIN.md, and wins where the two differ
You work on a Linux computer without a graphics card: 4 cores, 15 GB, shared by about four of you. The owner's laptop is shut; nothing of it can be reached (songs, films, Blender, Flow, the old scratch folders: gone. Test scripts that a log names must be written again).

- **First line of every shell command that uses the tools:** `. /tmp/claude-0/s/160433428878/scratchpad/war/env.sh` (gives `$W` = the war folder = `<war>` in briefs and logs, `$S`, deno, the browser, the laptop's clock). Your shell may start in another folder and forgets variables between commands.
- Notes: `/home/user/loudbox/war/` (BAR.md, GOBLIN.md, CLOUD.md, briefs/, logs/). Read them there, never write there, never switch the branch of that checkout.
- Your worktree: `$W/wt/<name>/Music/Player`. Your copy: `node $W/tools/war.js up <name>` / `down <name>`. Pictures and scratch files: `$W/wt/<name>/scratch/`.
- **Browser:** `$W/tools/drive.js` drives Chromium. Two places for everybody together: a script that waits for one is waiting for somebody else. One browser per person, scripts of about a minute (90 s at most), always `finally { await p.close() }`. Rooms: `$W/tools/room-kit.js` (coarse and quick for clicks, `K.look()` sharp for looking).
- The processor draws WebGL here (SwiftShader), .3 to 5 pictures a second for a 3D scene. So stills are right, movement is judged by setting the clock or stepping the scene yourself, **speed is never judged and is written down as NOT TESTED (graphics card)**. H.264 and AAC can be decoded AND encoded in this Chromium.
- Nobody can hear here: sound is measured, and what only an ear can judge is NOT TESTED (ear).
- Processor: `nice -n 10` for simulations and encoding, at most two processes of yours at once. Nothing that runs longer than ten minutes.
- **Keep your test scripts:** what the next one needs again goes to `$W/wt/<name>/scratch/keep/` (js, cjs, mjs, txt; no pictures, no songs).
- **After every step:** commit in your worktree (small, one plain sentence; last two lines of the message exactly:
  `Claude-Session: https://claude.ai/code/session_01AXjNRFL8GkaVT9ZNvryaAo`
  `Co-Authored-By: Claude <noreply@anthropic.com>`), write two lines into `$W/wt/<name>/LOG.md` (time, what stands, what's next), then `bash $W/sync.sh <name>`. It pushes your branch and saves log and kept scripts. That is the only push you do. Never force, never rebase or amend what is pushed, never touch another branch, tag or release. This computer can vanish at any minute: what isn't synced is lost.
- Files by name in `git add` (new files: `git add -f`), never `git add -A`: the copy holds test songs and settings.
- New files of the player need their place in `share/make-zip.ps1` and the .gitignore's list if it lacks the folder.
- index.html and some others have CRLF line ends: look with `file` before editing, keep what is there, `git diff --stat` must show only your lines.
- Public repository: no names, addresses, paths of a person, keys, car makers' names, real songs or films.
- The owner reads pictures on a phone: pictures worth showing them go as PNG or JPG in full size to `$W/wt/<name>/scratch/show/`, named plainly. Only ones you have looked at yourself and would be proud of.
- Your final message is a report of at most 250 words: what works (with the proof), what doesn't, NOT TESTED, files touched, last commit, which pictures are worth seeing.
