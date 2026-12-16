# Loudbox

An offline music and video player for Windows 10 and 11, with early macOS and Linux support. Your songs stay on your PC, it works
without internet, and it can go louder than other players without crackling.

![Loudbox icon](icon.png)

## Download

1. Go to **[Releases](../../releases/latest)** and download `Loudbox.zip`.
2. Unzip it (right-click > Extract All) and double-click **Install Loudbox.bat**.
   If Windows says it protected your PC, click "More info" > "Run anyway".
3. The first time, it downloads the tools it needs from their official GitHub pages (about 260 MB):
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
- **Sound:** a 10-band equalizer, crossfade, "even out volume" across songs, skip silence at the
  start and end of songs, night mode, and a volume boost up to 300% (400% for videos) with a
  limiter so it never crackles. Clearer voices and an "even out" option for movies.
- **Headphone tuning (new in 1.8):** pick yours from 6,000 measured models and Loudbox takes out the color they add to the sound,
  or let it find the pair you've connected. The Skullcandy Crusher ANC 2 has a tuning of its own.
- **Karaoke and parts of a song (new in 1.8):** press `V` and the vocals are gone, or hear just the drums. Loudbox splits songs into
  vocals, drums, bass and the rest on your own graphics card (a one-time 144 MB download, then about half a minute a song), and the scenes follow
  each part: in Eclipse Duel, she fights to the singing and he swings to the beat.
- **Clips (new in 1.8):** press `G` and the last 30 seconds of the scene and the music are a video, small enough for a Discord
  message and ready to paste.
- **Scene on the desktop (new in 1.8, Windows):** press `D` and the scene plays behind your desktop icons, in time with the music.
- **Phones and parties (new in 1.8):** play your library in your phone's browser, or start a party: friends scan a code, vote for
  the next song, and use the scene's tool on your screen from their phones. Over your own network only, off until you switch it on.
  If the Wi-Fi keeps devices apart (guest, hotel, school), the PC can make its own.
- **Videos:** plays the videos in your Videos folder and any other folders you choose (Downloads,
  say), remembers where you stopped, and can convert formats the player can't play.
- **Mixes, Smart shuffle and Wrapped:** listening stats, made-for-you mixes, and a yearly recap.
- **Controls:** media keys and headphone buttons, double-press a volume button to skip songs,
  a sleep timer, a mini player, full screen, and keyboard shortcuts (press `?` in the player).
- **Customize:** themes, colors, fonts and layout.
- **Sets:** looks that change the colors, fonts, background pattern and the style of playlist names in one click (Grand Voyage, Comic Panel, Neon Arcade, Lo-fi Café, Sakura Night, Terminal).
- **Your own backgrounds and fonts:** add several pictures, have them change with each song or on a timer, and use any font file for the big titles.
- **Share a set:** save your look, then share it as one `.loudboxset` file with its picture and font inside. Friends add it from Customize → Sets.
- **Living backgrounds (new in 1.2):** backgrounds that move to the music. Loudbox maps each song's
  kicks, snares, hi-hats and drops, so the scene hits on the beat. New sets: Starship (fly through
  space past meteors, comets and asteroids, or through your own picture), Acid Trip (an old-school
  MilkDrop visualizer), Smoke, Ink, Liquid Metal, Aurora and Plasma.
- **Neon Arcade games:** games that play themselves on a beat chart made from the song, for up to
  4 players, with READY / GO! at the start of each song. New in 1.3: pick Lanes, Runner (race from
  downtown over rooftops, through a subway and down a highway to a bridge at sunrise, a new area
  at each big moment, with a drone chasing you in the loud parts), Shooter (stages through a nebula, an asteroid
  belt, a planet and a space station, a different boss at each big moment, power-up capsules and
  your results at the end) or Bricks (stages of shaped walls in an order picked by the song, a boss wall at each big moment,
  capsules for a wide paddle, lasers or a fireball, and multiball) under Customize → Sets.
- **Painted worlds with tools (new in 1.7):** Eclipse Duel, Wild West, Dragon’s Hoard, Haunted Manor,
  Casino, Sunken City, Mad Lab and many more: painted scenes that move with the music. Most have a tool
  you can turn on the player itself (press `X`, then click or hold): lasers, a black hole, a katana,
  dragon fire, a grappling hook. Press `Z` to put everything back.
- **Beat sync:** Bluetooth headphones play sound later than the computer thinks. Tap along to a
  song once (Customize → Sets) and every background lands on the beat you hear.
- **Lyrics to sing along (new in 1.2):** press `Y` or click Lyrics. The current line lights up and
  follows the song; click a line to jump there. Lyrics come from a `.lrc` file next to the song
  (same name), or are looked up on [LRCLIB](https://lrclib.net) (you can turn that off).

Please only download music and videos you have the right to download.

## How it works

| File | What it is |
|---|---|
| `index.html` | The whole player: one page of HTML, CSS and JavaScript. |
| `server.js` | A small helper run by [deno](https://deno.com). It serves the player and your Music and Videos folders to this PC only (`127.0.0.1:43117`), and runs downloads, conversions and library updates. It closes itself a minute after the player closes. |
| `phone/` | The phone version and the party. While one of them is on, `phone-server.js` runs as its own program on port 43118 and is the only part that listens on your network: it can read the Music folder and nothing else, and only answers phones you paired and friends who have the party's code. The connection isn't encrypted (plain `http`), so use it on Wi-Fi you trust. |
| `headphones.txt` | The corrections for 6,000 headphones, made from [AutoEq](https://github.com/jaakkopasanen/AutoEq)'s results. |
| `build-library.ps1` | Reads your songs' tags, fetches cover art, measures loudness and writes `library.js`. |
| `scan-library.js` | The same library scan in JavaScript, used on macOS and Linux. |
| `volume-keys.ps1` | Watches the Windows volume for a quick double press of a volume button. |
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

## License

[MIT](LICENSE)
