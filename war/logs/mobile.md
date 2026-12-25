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

## Open
1. The sky with a finger. 2. "Songs like this" on the phone. 3. Blend. 4. Finding a line of the lyrics. 5. The radio. 6. The rooms' toys (X). 7. `android/lib` (playlists from links) is not in the test build: Maven answered 429.
Cutting films to the music stays a PC thing.
