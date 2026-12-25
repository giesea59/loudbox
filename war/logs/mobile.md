# The phone app on today's Loudbox (branch `warlord/mobile`)

The owner asked for it on 25 Dec: they can test the phone now, the PC not for a while.

## What is done
- `android/build-www.js` builds the app's pages from today's `index.html`. Every replacement counts its matches, so a change on the PC that breaks one stops the build.
- The list of games comes from the PC's own list. All 42 open and start at 412 x 892 (browser, processor drawing).
- The four rooms with a finger: swipe walks, tap plays, hold opens the menu, two fingers zoom the pirate chart. Names of the button: Wall, Chart, Library, River.
- Night Radio added; the 64 sets stand in the PC's order.
- `node android/build.js test` makes **Loudbox Test** (`app.loudbox.test`, orange icon, 12 made-up songs, no updates of its own). It sits beside the real Loudbox and never touches it.

## Building it
`ANDROID_SDK`, `LOUDBOX_KEY` (a folder for a throw-away test key: keep it, or the next test build can't be installed over the last), `LOUDBOX_SEED`, `LOUDBOX_BUILD=<n>` (higher every time). The real app can only be built on the laptop: its key is there and nowhere else.

## Not tested
- On a real phone: the owner installed build 1; nothing else is known yet. Speed, smoothness, screen off, battery: open.
- The Android emulator starts without processor help and installs the app, but its web view crashes on an empty page too. It is no use for looking at pages.

## Added in builds 4 and 5
- **The sky with a finger** (button beside the song count): one finger turns, two fly, holding a star shows its name, a tap plays it and the songs that fit follow. `sky.js` got the touch code and stands farther back in an upright window; both are only on `warlord/mobile`.
- **The rooms' toys** (round button, top right in a room): six-shooter, flood, polymorph, lanterns set free; a second button puts everything back.
- **Songs like this** (hold a song, or the button in Up next): the phone listens to its own songs with the PC's `soundPrint`, one at a time while the app is open, never during a game, under 30 % battery only while charging. Kept in `localStorage` (`loudbox-ear`). Against the PC's own numbers for four test songs: practically the same. The song that plays goes on (`Player.line`).
- `android/lib` (playlists from links) is in: Maven answered, checksum right. Not tried on a phone.
- Last test build sent: 5. The next one needs `LOUDBOX_BUILD=6` or higher.

## Open
1. Blend: the phone's player is Android's own, it has a crossfade but can't match beats; that would need a new sound engine. 2. Finding a line of the lyrics: the PC doesn't send lyrics to the phone yet. 3. The radio.
Cutting films to the music stays a PC thing.
