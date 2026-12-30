COMMIT: b2b6983 on branch warlord/outside (WAR/wt/outside/Music/Player). My commits after a72f581: b4cdd44, df05df9, 331e4b4, d2da309, b2b6983. Not pushed.

Take b2b6983, not an earlier one:
- From df05df9 to before b2b6983, Sutter's trailers were invisible walls in a rescue.
- The message of d2da309 says the grass round yards was mended. It was not. b2b6983 mends it.

MENDED (seen in pictures on the Intel chip, level 2 unless noted)
1. Point 8, far tornado
   - The funnel now has its own fine pass. It is sharp with inner structure from 130 m to 3 km (cone), and the wedge to 3 km.
   - The grid in the mouth and the straight line at 3 km are gone. The mouth goes over into the cloud.
   - Level 1 at 1 and 3 km looks good. Level 0 is much sharper than before.
   - Dying storm looked at: the funnel thins, breaks up and goes.
   - Cost in ms a picture, new/old: level 2 about 74-100 / 60-108, level 1 68-81 / 52-62, level 0 33-49 / 39-44. So level 1 is slower: 8-12 ms for the cone, about 21 ms for the near wedge.
2. Point 6, crops hiding the truck
   - Cause: while drawing, the code took the eye's place for the truck's, so the pressed lane had no length.
   - The truck is now free going, turning, reversing, standing and after being put there. From the cab only low flowers show at the hood.
3. Points 2 and 5, plain house models
   - By the arch there are now three kinds of real house in mixed paint, with worn drives.
   - In Sutter a name clash drew a two-storey house over every trailer. That is gone.
   - Older fault found behind it: in a rescue no trailer was ever drawn, because of a missing value. They now stand there.
4. Point 7, trees
   - The far picture of a tree now shows the same big bunches of leaves as the tree it replaces.
   - The poplar series 80 to 50 m no longer jumps from dark lumps to fine leaves. Mean red went from 90 to 110 between 74 and 68 m; now 109 to 118.
   - The pale glitter at 50 m is gone. Cedars keep one dark green from 96 to 64 m, but the truck partly hides them.
5. The dry-grass patch with a cut edge round the old barn now fades into the pasture. Seen at one barn only.

LEFT
- Elm leaves are still too large at 35-90 m, so the big trees look clumpy.
- Trailers look nearly all the same grey or bluish. My extra colours hardly show in a rescue and do not reach free roam.
- Tall grass along Sutter's road, and the plain lawn by the arch.
- Garden plants and scarecrow are plain. The flat dark band in the corn seen from outside was not worked on.
- Poplars still change slightly in brightness (about 8 %) at 68-74 m. The change of wide trees at 110-118 m has no series.
- The cloud is soft on level 0. The funnel at 5 km is tiny, which is its true size.
- Not worked on: variety of moving cars, tiny pale dots on far hills at level 1, slow backing out of water, the one odd run that ended west.

CHECKS
- On the final code: smoke 17 of 17, and a rescue start in Sutter without page errors.
- Free roam run 28 of 28, music never paused: run before the last edit, which only touched the rescue file.
- The chase start was run before the last two edits (ground grass, rescue trailers).

NOT TESTED
- The RTX (look, speed, flicker), real night or rain, a controller, a person driving.
- A whole rescue mission, a trailer being torn, a storm being born with the new funnel pass.
- Point 4 (flicker): no new series of my own. The houses with the broken board lines were replaced.
- The blind test, Marlin and the other towns.

My server on port 43700 is stopped. Notes are in WAR/wt/outside/LOG.md.