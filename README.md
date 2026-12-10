# Loudbox

An offline music and video player for Windows 10 and 11. Your songs stay on your PC, it works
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

Running a newer installer updates Loudbox and keeps your songs, likes and settings.
To remove it, delete `Music\Player` and the Loudbox shortcuts. Your songs aren't touched.

## What it does

- **Your library:** every folder in your Music folder is a playlist. Sort, search, like songs,
  and edit song info. Artist names are cleaned up, so featured artists and songwriter credits
  don't split one artist into many.
- **Add music:** paste a playlist or song link and it downloads it, with cover art, into your
  library. Synced playlists pick up new songs with "Update library".
- **Sound:** a 5-band equalizer, crossfade, "even out volume" across songs, skip silence at the
  start and end of songs, night mode, and a volume boost up to 300% (400% for videos) with a
  limiter so it never crackles. Clearer voices and an "even out" option for movies.
  Headphone tuning for the Skullcandy Crusher ANC 2.
- **Videos:** plays the videos in your Videos folder, remembers where you stopped, and can
  convert formats the player can't play.
- **Mixes, Smart shuffle and Wrapped:** listening stats, made-for-you mixes, and a yearly recap.
- **Controls:** media keys and headphone buttons, double-press a volume button to skip songs,
  a sleep timer, a mini player, full screen, and keyboard shortcuts (press `?` in the player).
- **Customize:** themes, colors, fonts and layout.
- **Sets:** looks that change the colors, fonts, background pattern and the style of playlist names in one click (Grand Voyage, Comic Panel, Neon Arcade, Lo-fi Café, Sakura Night, Terminal).
- **Your own backgrounds and fonts:** add several pictures, have them change with each song or on a timer, and use any font file for the big titles.
- **Share a set:** save your look, then share it as one `.loudboxset` file with its picture and font inside. Friends add it from Customize → Sets.

Please only download music and videos you have the right to download.

## How it works

| File | What it is |
|---|---|
| `index.html` | The whole player: one page of HTML, CSS and JavaScript. |
| `server.js` | A small helper run by [deno](https://deno.com). It serves the player and your Music and Videos folders to this PC only (`127.0.0.1:43117`), and runs downloads, conversions and library updates. It closes itself a minute after the player closes. |
| `build-library.ps1` | Reads your songs' tags, fetches cover art, measures loudness and writes `library.js`. |
| `volume-keys.ps1` | Watches the Windows volume for a quick double press of a volume button. |
| `app-identity.ps1` | Gives the player its own taskbar button when it runs in an Edge window (the fallback). |
| `share/Loudbox.cs` | `Loudbox.exe`: the player's own window, using WebView2 (built into Windows). The installer compiles it with the C# compiler that comes with Windows. |
| `share/install.ps1` | The installer. `share/make-zip.ps1` builds `Loudbox.zip` from these files. |

Nothing leaves your PC except the downloads you ask for and cover-art lookups.

### Building the zip yourself

Clone this repo into a folder named `Player` inside your Music folder, then run
`Make shareable zip.bat`. It writes `Loudbox.zip` to your Downloads folder.

## Credits

- [deno](https://github.com/denoland/deno), [yt-dlp](https://github.com/yt-dlp/yt-dlp) and
  [ffmpeg](https://ffmpeg.org/), downloaded by the installer from their official releases.
- `share/*.dll` are from Microsoft's [WebView2 SDK](https://www.nuget.org/packages/Microsoft.Web.WebView2)
  (1.0.4370.26), redistributed under its license.

## License

[MIT](LICENSE)
