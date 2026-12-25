# The phone app on today's Loudbox (branch `warlord/mobile`)

The owner asked for it on 25 Dec: they can test the phone now, the PC not for a while.

## What is done
- `android/build-www.js` builds the app's pages from today's `index.html`. Every replacement counts its matches, so a change on the PC that breaks one stops the build.
- The list of games comes from the PC's own list. All 42 open and start at 412 x 892 (browser, processor drawing).
- The four rooms with a finger: swipe walks, tap plays, hold opens the menu, two fingers zoom the pirate chart. Names of the button: Wall, Chart, Library, River.
- Night Radio added; the 64 sets stand in the PC's order.
- `node android/build.js test` makes **Loudbox Test** (`app.loudbox.test`, orange icon, 12 made-up songs; updates see build 6). It sits beside the real Loudbox and never touches it.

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

## Added in build 6 (the owner's words: "very hard to slow down enough to drift nicely without crashing and hitting the wall")
- **Street race, a thumb**: `thumb()` in `games/race-drive.js` turns three buttons and a steering thumb into gas, brake and hand brake. Before, holding Brake in a bend was the hand brake with 80 % gas and no brake at all. Now: a **Drift** button of its own (slows down for the bend, brings the back round, holds the slide), Brake only brakes, the gas eases off before a bend, unasked slides are caught, a light push away from a wall that is about to be hit. The less help the challenge gives, the less of it. Keys and controllers on the PC are untouched.
- Measured with `tools/race-thumb.js` (a made-up, imprecise thumb, two laps, 12 runs each). Old controls: about 28 wall hits, 24 of them hard. New: Easy 0 to 1.5, Normal 0.2 to 5.5 (at most 1.6 hard), Hard 0.1 to 11.5. **How it feels in a real hand: not tested.**
- Two players on one phone: player 1's half was black in the simple picture (`once()` in `games/gl3d.js` wiped the whole glass for each half). An old bug, on weak PCs too. Fixed.
- **Queue**: "Add to the queue" goes right behind the "Play next" songs, ahead of what was queued during earlier songs; several queued during one song keep their order (`Added.java`, and the same rule in `phone/app.js`). The PC has only "Play next", which already does that.
- **Test channel**: the owner allowed test builds on the public GitHub page. Each is a **pre-release** with its own tag `test-android-<n>` and the file `Loudbox-Test.apk`. Only "Loudbox Test" looks for them (`Updates.test`). The real app and the PC ask `releases/latest`, which never gives a pre-release. Never reuse, move or delete such a tag. **Nothing is published yet**: a cloud session may not create releases (GitHub answers 403), so it takes the laptop, or the owner on GitHub's own page. Build 6 went to the owner as a file; the first one worth publishing is build 7, because builds up to 5 can't look for updates. The search was tried on GitHub's real answer and on made-up lists; downloading and installing over GitHub: not tested.

- The games and `phone/app.js` part is also on `warlord/beta2` (check fine, smoke 17 of 17; the car still moves off with W and shows no touch buttons; the two-player fix was only looked at on the phone page).
- Emulator: build 6 without its `lib` folder (that part is for real phone chips only) installs over an older test build, keeps its songs and starts without a crash. Its pages can't be seen there.

**The owner's decision, 25 Dec, evening: test builds are NOT published on GitHub; they go to the owner as files in the chat.** Step 3 and 4 below only if the owner changes their mind.

### Making the next test build
Ask the owner for the test key: they have it as a file, with the made-up songs and a note on how to use both. It is not the real app's key and never goes on GitHub.

1. `LOUDBOX_BUILD=<n+1>` and `node android/build.js test`, same key folder as before (certificate `f6e61811…`). 2. Search the unpacked file for names, addresses and folders. 3. Pre-release `test-android-<n+1>` on the pushed commit, `prerelease=true`, `make_latest=false`, file `Loudbox-Test.apk` (exactly that name). From the laptop, not from the cloud. 4. `releases/latest` must still say what it said before.

## Open
1. Blend: the phone's player is Android's own, it has a crossfade but can't match beats; that would need a new sound engine. 2. Finding a line of the lyrics: the PC doesn't send lyrics to the phone yet. 3. The radio.
Cutting films to the music stays a PC thing.
