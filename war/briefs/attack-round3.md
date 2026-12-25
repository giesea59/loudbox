# Round 3, cloud, 25 Dec: break it. You built nothing of this.
You look for faults, you change no code of the player and push nothing. All rooms are merged for a trial; your copy runs already.
**Read first:** `war/BAR.md` (what counts as good, word for word), `war/CLOUD.md` (what a computer without a graphics card can and can't show), the brief of each room you test in `war/briefs/` (what the owner asked for), and the list of tests in `war/briefs/attack-round2.md`. In the builders' logs (`war/logs/`) only what you need: they say where the test hooks are. Do not take their word for anything.
**Tools** (`source <scratchpad>/env.sh`, then in `$W`): `node tools/room-kit.js` is a module (`open({port,set,songs,W,H,dpr,out,wait})`, `K.p` real clicks and keys, `K.fast()`, `K.sharp()`, `K.look(name)`), `tools/sky-test.js`, `tools/room-guard.js`, `tools/room-fns.js`, `tools/smoke.js`, `tools/drive.js`. Write your own scripts into `wt/<name>/scratch/`; copying a builder's check proves nothing new, so do what a person would do: quick, clumsy, in the wrong order, in the middle of something.
- ONE browser at a time, scripts of about a minute (90 s at most), always closed at the end. If a script waits for a browser place, somebody else has it: wait.
- Open every picture you take (Read) and look hard: overlaps, cut words, wrong size, muddy, fake glow, things floating or standing through each other. Writing you can't read is a fault.
- The processor draws here: slow pictures, slow starts of songs (up to 1.2 s) and stutter are NOT faults. A pause, a jump or a stall in the middle of a song is.
- Is a fault new? Ask beta 2 the same question (copy on port 43250, set and script the same) before you call it new.
- Prove each fault twice, with the steps that lead to it.
- Stop after about 45 minutes or 14 faults, whichever comes first.
**Report** (at most 450 words): a list, worst first: `[bad|medium|small] room: what happens; steps; new or old; the likely place in the code; picture or script`. Then one line on what held although you tried hard, one line NOT TESTED.
