# The map: one step back, a ship that never gets stuck (briefs/owner-26b.md, part A)

- 26 Dec: started from 6c00e23. Read the rules, the brief, rooms/HOW.md, rooms.js, rooms/pirate.js, the rooms section. Next: look at it as it is now, then the way back.
- The way back stands (index.html: stepHere/stepGo/stepBack in "detail", ctx.back/there/part/holds/home/whole/lure/busy in "rooms"; rooms.js: where(), show(…, {back}), h.go, empty()). A page opened through a name keeps in ui.detail.from what lay there before; the button's words come from there ("Whole map", an album's or playlist's name, "All artists" when it came from the Artists view). Escape, Backspace, the mouse's back button, "Songs", the playlist's own tab lead back too.
- The ship (rooms/pirate.js, sailTo/brink/setOut/underWay/shipAt/rigged/furl): a song that isn't on the small chart: she lies half over the paper's edge on that song's side, sails taken in (the cloth of the mesh rolled up under the yards). Chart opened through a name: when the hand rests (8 s after the last touch, 1.2 s when the pointer has left the map) she sails out, the page goes back to the step that has the song, she sails in. A click on her opens the map at that song.
- Decisions: a click beside the islands and zooming out past the edge lead back only on charts opened through a name. The automatic way back shows the new song at the old closeness; the hand's way back shows the exact old place.
- Next: the test of every case, films, the other rooms, sizes, light sets.
- Tests stand in scratch: ways.js a|b|c (every way back, measured), ship.js a..f (song changes: hand away, hand on the map, chosen charts, six skips / mid-voyage / flood / sea battle, reduced motion, guests). ways a 10/10, ship a-f fine so far. Found on the way: the Radio / Opened tab showed an empty sheet on the map (guests are not in the library): they get a chart of their own now. The mouse's back button could leave the player over a room: held back now.
- Next: films at 2560x1440 (film.js), the other three rooms, sizes, light and default sets, then check/smoke/two-windows.
- An artist's chart was tiny in low windows (it lay under the card, 1100x700: a stamp). rooms.js: a room may give place(zone, listBox); pirate.js puts the chart beside the card where it can be bigger. The eye no longer jumps at the click: it waits (voy.hold) and glides in one move. Other rooms (west, wizard, lantern, sky): the way back passes (other.js 6/6 each, sky.js).
- Running: all tests again (all.txt), then films, check/smoke/two-windows.

**From the Warlord, 16:10: THE LAPTOP IS SHUT AT ABOUT 16:25. Commit what runs NOW (small commits, files by name), write your next step into this log, start nothing that takes longer than a few minutes, no render or long test after 16:20. Whoever goes on afterwards reads this log first.**

## In the cloud (26 Dec, evening)
- 22:35 UTC: test scripts written again, kept in scratch/keep (chart-kit.js, ways.js a..h, ship.js a..g, run.sh). ways a: 11 of 11. Next: ways b..h, ship a..g, the other rooms, sizes and sets, pictures, films, check/smoke/two-windows.
