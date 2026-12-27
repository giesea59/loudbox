# studio log

1. (start, 26 Dec) Read the brief, GOBLIN, BAR, fanedit/LOG. Starting with studio/model.js and its tests.
2. STANDS: studio/model.js + studio/tests/model.mjs (39 known answers, 940,000 random changes, all right). NEXT: studio/helper.js (index of pictures, bytes, stand-ins, sound, waves, projects, export).
3. STANDS: studio/helper.js (own MP4 index checked against ffprobe on 12 films: every picture the same; sound pieces fit at the sample, in MKV up to 8 samples off because MKV counts milliseconds). Test films with their own numbers: scratch/mkfilms.cjs, mkphone.cjs -> Videos/Studio test. NEXT: media.js (bytes, films, decoders), draw.js, sound.js, play.js, then a first ugly export.
4. STANDS (engine without a window): media.js (Film, Small, Reel, Thumbs, Waves), draw.js, fx.js, text.js, sound.js, pics.js, play.js, out.js, out-worker.js.
   scratch/t1.js: 7 kinds of films (long key distance, 23.976, MKV, AVI, upright phone, uneven times, no sound): 24 places each, 0 wrong of 168, a jump 19 to 77 ms median; playing 0 late 0 wrong.
   scratch/t2.js: five films and an AVI cut together, exported: 330 pictures, 0 wrong, colors off by 0 (once 1) of 255, clicks at the sample they belong (MKV 0.2 ms, AVI 23 ms = the MP3's own delay). 26 pictures a second at 1080p on the Intel chip beside twelve others.
   DECISION (differs from the brief): the file is packed by x264 in the helper from plain yuv pictures, not by WebCodecs. Why: Intel's encoder leaves black tiles beside decoding (fanedit 28), Edge's software one is OpenH264 (worse pictures), and the two have different colors. Proof is the 0 above.
   NEXT: the window (studio.js, studio.css, time.js, panel), then saving, then proofs with mouse and keys.
   (15:40) time.js and ui.js written, not tried yet. NEXT: studio.js (window, keys, saving), shelf.js (material), panel.js (what is selected), studio.css.

**From the Warlord, 16:10: THE LAPTOP IS SHUT AT ABOUT 16:25. Commit what runs NOW (small commits, files by name), write your next step into this log, start nothing that takes longer than a few minutes, no render or long test after 16:20. Whoever goes on afterwards reads this log first.**

## In the cloud (26 Dec, evening), next builder, on 86d112f
5. (16:33) The engine runs here: ffmpeg and ffprobe are found on the path (tool() falls back to it), nothing to change for Windows. Test films and tests written again: scratch/keep/mkfilms.cjs (every picture carries its number as a bar code), code.cjs, lab.cjs, index.cjs (helper's list of pictures against ffprobe: 22 films, off by at most .6 of 1/240000 s), t1.cjs, t1b.cjs, t2.cjs.
   FOUND AND MENDED (media.js, Reel): when the hand went on while a decoder was being emptied, or went back to before the place where this run had begun, a picture that is there was written down as missing for good, and the one before it was shown. t1b.cjs (rushing to and fro for 12 s, then standing still): 3 to 9 pictures a film believed missing before, 0 after, 0 wrong of 40.
   NEXT: export against preview (t2.cjs), then the window.
6. (16:50) t2.cjs PASS: eight kinds of films with a dissolve, a title, exposure and moving opacity, 384 pictures in the file, 0 wrong; the preview against the file at 40 times .69 of 255 on average (worst .98); clicks within 2 ms (AVI 23 ms, the MP3's own delay). 88 s for 12.8 s of 1080p with the processor drawing beside three others.
   The window's first version opens: studio.js, shelf.js, panel.js, stage.js (handles in the picture, a source looked at first with I and O), edits.js, outbox.js, auto.js (cuts films to a song's bars: the director's place), studio.css; time.js and ui.js are good and stay, with small changes. NEXT: try all of it with the mouse, look at it hard.
- 26 Dec 19:59 (the Warlord): the computer restarted; the open edits are committed as work in progress. Go on from there.
