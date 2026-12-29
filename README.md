# Loudbox

An offline music and video player for Windows 10 and 11, with early macOS and Linux support. Your songs stay on your PC, it works
without internet, and it can go louder than other players without crackling.

![Loudbox icon](icon.png)

## Download

1. Go to **[Releases](../../releases/latest)** and download `Loudbox.zip`.
2. Unzip it (right-click > Extract All) and double-click **Install Loudbox.bat**.
   If Windows says it protected your PC, click "More info" > "Run anyway".
3. The first time, it downloads the tools your PC doesn't have yet from their official GitHub pages (up to 260 MB):
   [deno](https://github.com/denoland/deno), [yt-dlp](https://github.com/yt-dlp/yt-dlp) and
   [ffmpeg](https://github.com/yt-dlp/FFmpeg-Builds). After that, everything works offline.
4. Loudbox goes into your Music folder (`Music\Player`), gets Desktop and Start menu shortcuts,
   and opens.

From 1.8 on, Loudbox says when a newer version is out and can update itself on Windows (Customize > More). Running a newer
installer works too. Both keep your songs, likes and settings.
To remove it, delete `Music\Player` and the Loudbox shortcuts. Your songs aren't touched.

### macOS and Linux (new in 1.3, early: tested on Ubuntu, not yet on a Mac)

1. Unzip `Loudbox.zip`, open Terminal in the unzipped `Loudbox` folder and run `bash install.sh`.
2. It downloads deno, yt-dlp and ffmpeg for your system (about 200 MB; on a Mac it uses the ffmpeg
   from Homebrew if you have one), puts Loudbox in `Music/Player`, and adds it to Applications
   (Mac) or your app menu (Linux).
3. It opens in an app window of Chrome, Edge, Brave or Chromium if you have one, otherwise in
   your default browser.

Double-pressing a volume button to skip and the own-window app (`Loudbox.exe`) are Windows only.
To remove it, delete `Music/Player` and `~/Applications/Loudbox.app` (Mac) or
`~/.local/share/applications/loudbox.desktop` (Linux).

## What it does

- **Your library:** every folder in your Music folder is a playlist. Sort, search, like songs,
  and edit song info. Artist names are cleaned up, so featured artists and songwriter credits
  don't split one artist into many.
- **Add music:** paste a playlist or song link and it downloads it, with cover art, into your
  library. Synced playlists pick up new songs with "Update library".
  Paste as many links as you like, one per line: three download at once, the rest wait their turn,
  each has its own Stop, and one that was cut off goes on where it was.
- **Sound:** a 10-band equalizer, crossfade, "even out volume" across songs, skip silence at the
  start and end of songs, night mode, and a volume boost up to 300% (400% for videos) with a
  limiter so it never crackles. Clearer voices and an "even out" option for movies.
- **Headphone tuning (new in 1.8):** pick yours from 6,000 measured models and Loudbox takes out the color they add to the sound,
  or let it find the pair you've connected. The Skullcandy Crusher ANC 2 has a tuning of its own.
- **Listen and tune (new in 2.0):** for TVs, soundbars and speakers. They play a sound, your microphone hears how the room changes it,
  and Loudbox evens it out. There are starting points too, if you have no microphone.
- **Karaoke and parts of a song (new in 1.8):** press `V` and the vocals are gone, or hear just the drums. Loudbox splits songs into
  vocals, drums, bass and the rest on your own graphics card (a one-time 144 MB download, then about half a minute a song), and the scenes follow
  each part: in Anime Sword Fight, she fights to the singing and he swings to the beat.
- **Video editor (new):** press `J` and cut your own videos: pull films, songs, pictures and words onto a timeline with as many
  tracks as you like. Every song brings its beats as fine lines, and cuts jump to them. Or press Cut to the beat, and your videos are cut the way the song goes. Everything is saved by itself, your films
  are never changed, and the finished video (up to 4K) lands in your Videos folder.
- **Clips (new in 1.8):** press `G` and the last 30 seconds of the scene and the music are a video, small enough for a Discord
  message and ready to paste.
- **Scene on the desktop (new in 1.8, Windows):** press `D` and the scene plays behind your desktop icons, in time with the music.
- **Phones and parties (new in 1.8):** play your library in your phone's browser, or start a party: friends scan a code, vote for
  the next song, and use the scene's tool on your screen from their phones. Over your own network only, off until you switch it on.
  If the Wi-Fi keeps devices apart (guest, hotel, school), the PC can make its own.
- **Friends bring films (new):** at a party, a friend picks a film on their phone and it runs from there to your screen over the
  Wi-Fi. You let each one in; it isn't copied unless you say so. Up to 40 friends vote for what comes next, honk, flash their
  headlights and ask for a pause. If the phone falls asleep, the film waits and says so.
- **The drive-in (new):** your films on a big screen by the sea, seen from a car, with the evening falling while the film runs. From the
  town, from Videos, or with `D` while a film plays. At a party every friend's car stands in the lot with their name and paint, and
  their lamps and horns are really there; their films run on the big screen, and in the interval their phones vote for the next one.
- **Games behind your music (new in 2.0):** pool, air hockey, bowling and darts are themes of their own, with a real table, lane or board
  behind your songs, and so are four fair games (hoop shot, alley roll, whack a gopher and the tin-duck gallery) and three sports (ping pong, a nine-hole putting green and field goal kicking). Neon Arcade turns into a rhythm game you play to your song's own beat, with a runner on the side. Let them play
  themselves, play the computer, or play a friend who joined your party from their phone (pool, bowling, darts, hoops and
  alley roll). Paint the hoop shot in your team's colors, with your city's letters or a picture of your own on the medallion, and pick the colors of the other rooms too (the pool cloth, the lanes, the barn, the booths). On a phone, bowling, darts, hoops, alley roll, the tin ducks, ping pong, golf, field goals and Star Deck
  can be played with motion: tilt to aim, swing the phone to throw. In Ringed Planet, shoot the asteroids that come at you; Star Deck
  is a full game, with raiders that shoot back, power rocks and a giant rock every third sector.
- **Game night (new in 2.1):** five short games and one scoreboard, for two of you or you against the computer. The later games are worth more.
  On the PC and in the Android app.
- **Eight more games (new in 2.2), all in one town:** street race, downhill, chess, checkers, brick breaker, tug of war, name that song (with
  snippets of your own songs) and fastest finger. That makes 42.
- **Storm Chasers (new in 2.2, early):** one song, one storm. A truck, wide farmland and a tornado that goes its own way. How close do you dare?
  Games, List, under Race. It wants a real graphics card, and the first start takes about half a minute.
- **Songs like this, and the sky (new in 2.2):** Loudbox listens to your songs in the background, on your PC, and finds the ones that sound
  alike. Right-click a song for a queue in the same mood. Or pick the theme The Sky (or press `O`): every artist is a sun or a planet and
  their songs go round them as stations, ships and meteors. What you search is called out, and a click on a song plays it.
- **Wake up with music (new in 2.1):** at the time you set, a song and its scene fade in slowly. On the PC, Loudbox has to stay open (press
  Good night for a dark clock that keeps the PC awake); the Android app rings with the phone locked. Under Sleep.
- **Android app (new in 2.0, early):** copies the playlists you pick from your PC to your phone, so they play anywhere, with the
  lock screen, the scenes, the games and the tuning. Over your own network. Once the music is on the phone the PC isn't needed:
  the app keeps your playlist links up to date by itself (the ones your PC has, and any you paste in), and your theme can be the
  phone's live wallpaper, on the home screen and the lock screen. It finds its own updates, on your PC first and then on GitHub, and puts them in place once you allow it.
  For 64-bit phones (most phones from 2017 on).
- **Videos:** plays the videos in your Videos folder and any other folders you choose (Downloads,
  say), remembers where you stopped, and can convert formats the player can't play.
- **Skip recap, intro and credits (new in 2.1):** a button in the corner of an episode, or by itself if you like. Loudbox finds them by comparing
  the sound of a show’s episodes, on your PC. The first time takes about ten seconds an episode.
- **Find the line (new in 2.2):** press `Q` and type what somebody said or sang. Loudbox looks through the subtitles and lyrics you have, typos
  and all, and jumps to that second.
- **What did they say? (new in 2.1):** press `W` in a video. It goes back ten seconds with the subtitles on, and they go away again by themselves.
- **Watch lists:** in the Videos tab. Shows that cross over (85 lists, from Chicago Fire, Chicago Med, Chicago P.D. and Law & Order: SVU to
  The Flash, NCIS and Doctor Who), in the order to watch them, and every Marvel film and series in release or story order. Ticked off as you
  watch, and you can add a crossover of your own.
- **Mixes, Smart shuffle and Wrapped:** listening stats, made-for-you mixes, and a yearly recap.
- **Controls:** media keys and headphone buttons, double-press a volume button to skip songs,
  a sleep timer, a mini player, full screen, and keyboard shortcuts (press `?` in the player).
- **Customize:** themes, colors, fonts and layout.
- **Themes:** 65 looks, each with a picture of itself, in groups (simple ones, rooms made of your songs, games, town, adventure, nature, space, colors), with a search box and the ones you used last on top. One click changes the scene, the colors, the fonts and the buttons.
- **Your own backgrounds and fonts:** add several pictures, have them change with each song or on a timer, and use any font file for the big titles.
- **Share a theme:** save your look, then share it as one `.loudboxset` file with its picture and font inside. Friends add it from Customize → Themes.
- **Skins for one song, by your own AI:** turn it on in Customize → Skins, and an AI agent on your PC (Claude Code, Codex, …) can read the song that's playing
  and make a look just for it: its own type, drawing and movement over the whole window. The song wears it whenever it plays. Skins are only looks,
  nothing in them can run, and J or Esc always brings the menus back. How to make one: [rooms/skins/SKINS.md](rooms/skins/SKINS.md).
- **Living backgrounds (new in 1.2):** backgrounds that move to the music. Loudbox maps each song's
  kicks, snares, hi-hats and drops, so the scene hits on the beat. Among the themes: Ringed Planet (fly through
  space past meteors, comets and asteroids, or through your own picture), Acid Trip (an old-school
  MilkDrop visualizer), Smoke, Ink, Liquid Metal, Aurora Lake and Plasma Ball.
- **Neon Arcade games:** games that play themselves on a beat chart made from the song, for up to
  4 players, with READY / GO! at the start of each song. New in 1.3: pick Lanes, Runner (race from
  downtown over rooftops, through a subway and down a highway to a bridge at sunrise, a new area
  at each big moment, with a drone chasing you in the loud parts), Shooter (stages through a nebula, an asteroid
  belt, a planet and a space station, a different boss at each big moment, power-up capsules and
  your results at the end) or Bricks (stages of shaped walls in an order picked by the song, a boss wall at each big moment,
  capsules for a wide paddle, lasers or a fireball, and multiball) under Customize → Themes.
- **Painted worlds with tools (new in 1.7):** Anime Sword Fight, Wild West, Dragon’s Hoard, Haunted Manor,
  Casino, Sunken City, Mad Scientist’s Lab and many more: painted scenes that move with the music. Most have a tool
  you can turn on the player itself (press `X`, then click or hold): lasers, a black hole, a katana,
  dragon fire, a grappling hook. Press `Z` to put everything back.
- **Beat sync:** Bluetooth headphones play sound later than the computer thinks. Tap along to a
  song once (Customize → Themes) and every background lands on the beat you hear.
- **Lyrics to sing along (new in 1.2):** press `Y` or click Lyrics. The current line lights up and
  follows the song; click a line to jump there. Lyrics come from a `.lrc` file next to the song
  (same name), or are looked up on [LRCLIB](https://lrclib.net) (you can turn that off).

Please only download music and videos you have the right to download.

## How it works

| File | What it is |
|---|---|
| `index.html` | The whole player: one page of HTML, CSS and JavaScript. |
| `server.js` | A small helper run by [deno](https://deno.com). It serves the player and your Music and Videos folders to this PC only (`127.0.0.1:43117`), and runs downloads, conversions and library updates. It closes itself a minute after the player closes. |
| `phone/` | The phone version and the party. While one of them is on, `phone-server.js` runs as its own program on port 43118 and is the only part that listens on your network: it can read the Music folder and nothing else, writes nothing, and only answers phones you paired and friends who have the party's code. A friend's film passes through it piece by piece, only when the player asks for the next one (`films.js`). The connection isn't encrypted (plain `http`), so use it on Wi-Fi you trust. |
| `games/` | The 42 games, a file each, with what they share: menus, how-to cards and controls (`parlor.js`), the athletes (`people.js`, `people.bin`, `ice.bin`) and the made-up league (`teams.js`, `teams.webp`). The same files on the PC, the party page and the app. |
| `android/` | The Android app: the player (`src/`), its pages (`www/`) and `build.js`, which builds it with Google's command line tools. It takes the scenes and the sound sums from `index.html`, and has taller versions of the paintings for upright screens (`tall/`, made with `dev/tall.js`). `dev/links-lib.js` takes Python and yt-dlp for the playlist links out of youtubedl-android's library into `lib/` (not in the repo). |
| `headphones.txt` | The corrections for 6,000 headphones, made from [AutoEq](https://github.com/jaakkopasanen/AutoEq)'s results. |
| `build-library.ps1` | Reads your songs' tags, fetches cover art, measures loudness and writes `library.js`. |
| `scan-library.js` | The same library scan in JavaScript, used on macOS and Linux. |
| `find-line.js` | Find the line: searches every subtitle line of your videos and every line of your songs' lyrics for what you typed, typos and all. |
| `sky.js` | The Sky, a theme: your artists as suns and planets to fly through, their songs in orbit; artists who sound alike stand close together. |
| `sky-songs.js` | What a song is out there: seventeen kinds of stations, ships, rocks and meteors, each one built from the song's own number, and the light on them. |
| `sky-things.js`, `sky-shapes.js`, `sky-shapes.bin` | What else is out there: odd places, a station, ships, and rare things. How they live, their shapes, and the light on them (worked out by `share/bake-sky.js`). |
| `rooms/skins/` | Skins: what one may be and the check every one goes through (`check.js`), how it's drawn (`show.js`), the helper's side (`door.js`), the `loudbox` command for AI agents (`loudbox.js`), their guide and three examples. |
| `studio/` | The video editor. Loaded when it is opened; `studio/HOW.md` says how it is built. |
| `fanedit.js` | Cut it to the music: cuts a film or a show to the playing song, on the beat, as it plays. Loaded when it is opened. |
| `skip-intro.js` | Finds the recap, the title sequence and the credits of an episode by comparing its sound with other episodes of the show. |
| `volume-keys.ps1` | Watches the Windows volume for a quick double press of a volume button. |
| `radio-voice.ps1` | Lets the computer's own offline voices speak for the night radio. |
| `cora/`, `lab/cora-lines.mjs` | The night radio's Cora, a voice made by a computer (Qwen3-TTS, Apache 2.0) and spoken beforehand: one small Opus file a line, and `lines.js`, which says what each is for. When they are there she speaks only from them; without them she has the voice the others have. `cora-lines.mjs` makes the folder from the list of her stories and the recordings. |
| `radio-words.js`, `radio-speaker.ps1` | How the night radio's better voices (a download of their own) read words, and what lets them speak a whole passage at a time. |
| `app-identity.ps1` | Gives the player its own taskbar button when it runs in an Edge window (the fallback). |
| `share/Loudbox.cs` | `Loudbox.exe`: the player's own window, using WebView2 (built into Windows), and the scene behind the desktop icons. The installer compiles it with the C# compiler that comes with Windows. |
| `share/install.ps1` | The installer. `share/make-zip.ps1` builds `Loudbox.zip` from these files. |
| `share/install.sh` | The installer for macOS and Linux. |

Nothing leaves your PC except the downloads you ask for, cover-art lookups, lyrics lookups
(a song's title, artist, album and length, sent to LRCLIB once per song; turn it off under the lyrics), and a look at this page's
releases once a day (turn it off in Customize > More). Songs are split on your PC, and phones talk to it directly.

### Building the zip yourself

Clone this repo into a folder named `Player` inside your Music folder, then run
`Make shareable zip.bat`. It writes `Loudbox.zip` to your Downloads folder.

## Credits

- [deno](https://github.com/denoland/deno), [yt-dlp](https://github.com/yt-dlp/yt-dlp) and
  [ffmpeg](https://ffmpeg.org/), downloaded by the installer from their official releases.
- `share/*.dll` are from Microsoft's [WebView2 SDK](https://www.nuget.org/packages/Microsoft.Web.WebView2)
  (1.0.4370.26), redistributed under its license.
- `vendor/` holds [Butterchurn](https://github.com/jberg/butterchurn) (the MilkDrop visualizer) and
  [lottie-web](https://github.com/airbnb/lottie-web), both MIT; their licenses are next to them.
- Headphone corrections come from [AutoEq](https://github.com/jaakkopasanen/AutoEq) by Jaakko Pasanen (MIT), with measurements by
  oratory1990, crinacle, Rtings, Innerfidelity and others.
- Songs are split by [HTDemucs](https://github.com/facebookresearch/demucs) (MIT), in a
  [version for the browser](https://huggingface.co/monteslu/htdemucs-web-onnx), run by [ONNX Runtime](https://onnxruntime.ai) (MIT). Both
  are downloaded from Hugging Face and jsDelivr when you first ask for it.
- Online lyrics come from [LRCLIB](https://lrclib.net), a free community lyrics database.
- The Android app runs yt-dlp (Unlicense) with the Python 3.12 (PSF license) and [QuickJS](https://bellard.org/quickjs/) (MIT) builds
  from [youtubedl-android](https://github.com/yausername/youtubedl-android) 0.18.1 (GPL-3.0), unchanged; it fetches newer yt-dlp versions
  from yt-dlp's own releases and checks them against the checksums published there.

## License

[MIT](LICENSE)
