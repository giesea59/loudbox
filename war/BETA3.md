# Beta 3, the small one (for the laptop: publish and install)
**READY: `warlord/next3` 211ef97** (26 Dec 23:34). The owner is waiting for it and wants to try it tonight.

The owner's words: asked whether a small beta 3 should come out first: "Do that, push it to my loudbox"; then: "tell them to hurry ... so I can try it before I hit my limit". Start no other builders until it is on their Loudbox.

To do on the laptop, in this order: keep a copy of the owner's state.json; merge 211ef97 into warlord/main; VERSION 2.2.0-beta.3 (server.js line 1730); `tools/publish.js` as always (final zip, clean install, update rehearsal, pre-release, latest stays v2.1.0); install on the owner's Loudbox; look whether it opens with their likes, plays and settings.

In it: 3ff62f3 + quick (1e41bbd) + chart (93046e6). NOT in it: editor, race, garage, town (beta 4).

Tried here on the joined version: check.js fine; smoke.js PASS 17; two-windows.js all ok but its line "the helper did not get the last two likes", where this Chromium can't block the request (tool); map: ways a 7/7, ship a 10/10, music never stopped; tests/next3/update.js (beta 2 used, then this, then beta 2 again): 2,010 saved values, 0 gone, 0 changed, a fresh browser gets them from the helper, broken settings open, beta 2 opens afterwards.
NOT TESTED on the joined version: two outside testers were stopped for speed (their full round is still owed); graphics card, ears, real voices download, a real person against the archery computer. Known and small: Pirate Storm with light colours has a dark title on dark windows; a saved volume that isn't a number gives an error in the page's console (not new, not checked on beta 2).

Notes for the release:
- Pirate Storm's map: one step back to where you were, from every artist and album, by button, Escape, Backspace or the mouse. The ship always sails to the playing song, or waits at the edge and says where she wants to go.
- Better voices: the download is accepted again, goes on where it stopped, and says what it is doing.
- Archery: the computer shoots like a person and can be beaten. Five bows to choose from.
- Plays are counted by what you really heard. Stats say which days they show, and how many in all.
- A new picker for the sets, The Sky as a theme, and lighter themes.
