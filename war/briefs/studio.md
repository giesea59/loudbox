# A real video editor in Loudbox (worktree wt/studio, branch warlord/studio, port 43840)

The owner, 26 Dec, 15:20: "can we make the video editor part into a fullblown editor, whatever you have going on isn't very good currently". Before that (24 Dec): "the video/music combine feature thingy is cool, but the effects aren't very good, and it's hard to follow what's going on. It also wants to "learn" 38 episodes of a long series", "the first time it looked basic".

What is there today: fanedit.js, a director that cuts a film to the playing song by itself. You can watch it and record it (clips), but not touch a single cut. Read its log (wt/fanedit/LOG.md) for everything that was learned the hard way: seeking, late pictures, Intel's encoder leaving black tiles, the page behind an open dialog, music that must never stall.

Read: GOBLIN.md, lab/next/BAR.md (word for word), this file.

## What it shall be
A full editor, as people know it from the big ones, that opens in a second, needs no manual, and knows music better than any of them: every song's beats, bars, drops and loudness are known (beat map), voices and music can be taken apart (parts), the lyrics are timed. Somebody who has never cut a video makes a good edit in ten minutes; somebody who cuts every day misses nothing important and finds the keys where they expect them.

**The window** (fills Loudbox, in the player's own look and colors, light and dark): left the material (videos from the library, songs, pictures, own files by dropping them anywhere, recordings) with tabs for Effects, Transitions, Text, Sound; in the middle the picture; right what is selected and everything about it; below the timeline over the whole width. All panels can be drawn larger and smaller. Works from 1100x700 up; smaller windows get a simpler arrangement.

**The timeline**: as many video, text and sound tracks as one likes. Drag in, move, trim at both ends, split (S), delete with and without closing the gap, slip and slide, several at once, copy and paste, groups, lock/hide/mute/solo a track, markers, zoom to the cursor (wheel with Ctrl), snapping that you feel. Little pictures along the clips, waveforms along the sound. **Beats, bars and drops of the song stand as fine lines; cuts jump to them** (Alt: not). Undo and redo without an end. Space, J K L, I and O, arrow keys by pictures, Home, End, Ctrl Z/Y/C/V/D, + and -.
**The picture**: plays at once and evenly with several layers and effects, scrubbing follows the hand; move, scale, turn and crop right in the picture with handles and guide lines; safe areas for upright formats; full screen.
**Every property can be keyframed** (position, size, angle, opacity, crop, volume, every knob of an effect) with soft curves one can bend.
**Speed**: from .1 to 16 times, backwards, freeze, and speed curves in one clip ("velocity") that hit the beats, with real in-between pictures (fanedit.js FLOW).
**Color**: exposure, contrast, white balance, curves, wheels for shadows/middle/lights, saturation, and looks that deserve the name (like film stocks and films, not filters), one clip or a whole track, "make it match that clip".
**Effects** (few and superb rather than a hundred poor ones; each one looked at in motion on real film): shake that has weight, zoom punch, flash, light leaks, RGB split, glitch, film grain and dust, blur and glow, motion blur, old tape, mirror, tiles, echo of movement, black and white with one color, letterbox, vignette; any of them can **follow the music** (kick, snare, bass, loudness, drop) with one switch. Chroma key and simple masks with soft edges that can move.
**Transitions**: hard cut, dissolve, dip, whip pan, zoom through, spin, slide, luma wipe, glitch, light, match move; length and curve by dragging at the cut.
**Text**: titles with good typefaces that ship with Loudbox, size, color, outline, shadow, box; ways to come in and go out; **the song's lyrics as moving captions by one press** (word by word where the timing is known), each still a clip one can change; subtitles of the film if it has them.
**Sound**: volume, fades by dragging the corners, keyframes, ducking of the music under talk by one switch, equalizer, only the voice or only the music of a song (parts), pitch kept when the speed changes, record your voice, sound effects made by us (whoosh, hit, riser), meters.
**Cut it for me**: today's director as a helper, not a show: "cut these videos to this song" lays a finished edit onto the timeline in seconds, every cut a normal clip to change; also for a marked stretch only; "another version"; it looks only at the videos one gave it, never at a whole season unasked, and says plainly what it does. A few templates (velocity edit, trailer, lyric video, memories, meme) that are ordinary projects to fill.
**Projects**: saved by themselves all the time, a list with pictures, copies, crash-proof, found again when files moved. Originals are never changed.
**Export**: exact picture by picture, not a recording of the screen: 720p to 4K, 24/25/30/50/60, 16:9, 9:16, 1:1, 4:5, 21:9, quality and expected size, H.264 with sound; a bar with the time that is left, can go on while one keeps editing or listening, can be stopped; the finished file shown in its folder. The same project gives the same pictures in the preview and in the file.
**The music in Loudbox never stalls** because of the editor; opening the editor pauses it only when the editor itself plays.

## How it is built (decided, so that several can work on it)
Folder studio/ (in share/make-zip.ps1, install scripts, tools/rehearse.js), loaded only when the editor opens; index.html gets as little as possible.
- studio/model.js: the project as plain data (times in ticks of 1/240000 s or fractions, no floating drift), every change a function, undo/redo, no page and no drawing in it: tested by itself in node with thousands of random changes.
- studio/time.js: the timeline (canvas for what is many, elements for what must be reachable), hands and keys.
- studio/media.js + helper /api/studio/...: what a file is (ffprobe), small stand-ins for smooth scrubbing (made by ffmpeg in the background, short distances between key pictures, thrown away when old, a limit on disk space), strips of little pictures, waveforms. The page gets coded pictures with their times from the helper and decodes them with WebCodecs, so every picture is the exact one; <video> only where that can't work.
- studio/draw.js: one WebGL2 compositor for preview and export: layers, transforms, blending, masks, effects as entries of a list (studio/fx.js: name, knobs, shader, what may follow the music). Linear light, no banding.
- studio/sound.js: the same mix live and offline (OfflineAudioContext).
- studio/text.js, studio/auto.js (the director writes a project), studio/out.js (export: WebCodecs encoder with the tested way round Intel's black tiles, sound and container by ffmpeg in the helper).
- Everything local, no internet, no account. ffmpeg runs below normal priority and stops with the editor.

## First stage: THE BONES (one builder)
Model with tests; helper part; window with the four areas; timeline with several tracks, drag in, move, trim, split, ripple delete, snapping to beats, undo/redo, zoom, little pictures, waveforms; preview of several layers with sound that plays evenly and scrubs under the hand; position/size/opacity/volume in the panel; save by itself and open again; export picture-exact to 1080p; the places where the others hook in (effects, transitions, text, keyframes, sound parts, director) already there with one simple example each (dissolve, a title, exposure), so that four people can go on side by side without touching each other's files. Write studio/HOW.md for them.
It must already feel good: nothing jumps, nothing waits without saying so, the first cut within a minute of opening it for the first time.
Proof with real mouse and keys in the browser: from an empty window to a 20 s edit of three films with a song, six cuts on beats, one title, exported; the file's pictures compared with the preview's (same picture at 40 times), sound in step within one picture; 400 clips on six tracks still fluent; a two-hour film; a phone's upright film; variable frame rates; a file without sound; a file Edge can't open; close it in the middle and open it again.
Films for testing: wt/*/Videos (made up), and wt/fanedit/Videos/Painted Skies and others there (copy, read only). Real Episode there only for looking at it yourself, never in a commit or a picture for others.

## Then, side by side (briefed after the bones have been looked at): picture and effects; text and lyrics; sound and beats; the director and templates; then two testers who built nothing.
