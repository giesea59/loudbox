#!/usr/bin/env bash
# Installs Loudbox on a Mac or on Linux, for whoever runs it. In Terminal:  bash install.sh
#  1. Copies the player into your Music folder (Music/Player).
#  2. Gets the tools it needs into Player/tools (about 200 MB, only the first time): deno (runs the
#     player's helper) and yt-dlp from their GitHub releases; ffmpeg and ffprobe from yt-dlp's builds
#     on Linux, or on a Mac from ffmpeg.martin-riedl.de (or the ones Homebrew installed, if you have them).
#  3. Adds Loudbox to your apps (Applications on a Mac, the app menu on Linux) and opens it.
# Running it again updates the player and keeps your songs, likes and settings.
#   LOUDBOX_MUSIC / LOUDBOX_VIDEOS  install somewhere else;  LOUDBOX_NO_OPEN=1  don't open it at the end
set -euo pipefail

say() { printf '%s\n' "$*"; }
fail() { printf '\nLoudbox couldn'"'"'t be installed: %s\n' "$*" >&2; exit 1; }

src="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
[ -f "$src/index.html" ] || src="$src/files"
[ -f "$src/index.html" ] || fail "run this from the unzipped Loudbox folder."
os="$(uname -s)"; arch="$(uname -m)"
case "$os-$arch" in
  Darwin-arm64)               deno=deno-aarch64-apple-darwin;       ytdlp=yt-dlp_macos;         ff=mac-arm64 ;;
  Darwin-x86_64)              deno=deno-x86_64-apple-darwin;        ytdlp=yt-dlp_macos;         ff=mac-amd64 ;;
  Linux-x86_64)               deno=deno-x86_64-unknown-linux-gnu;   ytdlp=yt-dlp_linux;         ff=linux64 ;;
  Linux-aarch64|Linux-arm64)  deno=deno-aarch64-unknown-linux-gnu;  ytdlp=yt-dlp_linux_aarch64; ff=linuxarm64 ;;
  *) fail "there are no Loudbox tools for $os on $arch yet." ;;
esac
command -v curl >/dev/null || fail "curl is missing. Install it (for example: sudo apt install curl), then run this again."

if [ "$os" = Darwin ]; then
  music="${LOUDBOX_MUSIC:-$HOME/Music}"; videos="${LOUDBOX_VIDEOS:-$HOME/Movies}"
else
  music="${LOUDBOX_MUSIC:-$(xdg-user-dir MUSIC 2>/dev/null || true)}"; videos="${LOUDBOX_VIDEOS:-$(xdg-user-dir VIDEOS 2>/dev/null || true)}"
  [ -n "$music" ] && [ "$music" != "$HOME" ] || music="$HOME/Music"
  [ -n "$videos" ] && [ "$videos" != "$HOME" ] || videos="$HOME/Videos"
fi
player="$music/Player"; tools="$player/tools"

say ""; say "Installing Loudbox into $player"
mkdir -p "$player" "$tools" "$videos"

# ---------- 1. the player ----------
# an update stops the old helper first, so the new one starts with the new files
pkill -f "$player/server.js" 2>/dev/null || true
say "Copying the player..."
# every file the zip brought, except the installer's own and what only Windows can use (so a new file can't be forgotten here)
for f in "$src"/*; do
  [ -f "$f" ] || continue
  case "$f" in *.ps1|*.bat|*.cs|*.dll|*.ico) continue;; esac
  cp -f "$f" "$player/"
done
[ -d "$src/vendor" ] && cp -Rf "$src/vendor" "$player/"
[ -d "$src/scenes" ] && cp -Rf "$src/scenes" "$player/"
[ -d "$src/rooms" ] && cp -Rf "$src/rooms" "$player/"
[ -d "$src/town" ] && cp -Rf "$src/town" "$player/"
[ -d "$src/studio" ] && cp -Rf "$src/studio" "$player/"
[ -d "$src/cora" ] && cp -Rf "$src/cora" "$player/"
[ -d "$src/games" ] && cp -Rf "$src/games" "$player/"
[ -d "$src/phone" ] && cp -Rf "$src/phone" "$player/"
[ -f "$player/playlists.txt" ] || : > "$player/playlists.txt"
[ -f "$player/library.js" ] || printf 'window.LIBRARY = {"tracks":[]};\n' > "$player/library.js"

# ---------- 2. the tools ----------
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
get() {   # get <url> <file> <what>
  say "  Downloading $3..."
  curl -fL --retry 3 --progress-bar -o "$2" "$1" || fail "couldn't download $3. Check your internet connection and run this again."
}
unzip_to() {   # unzip_to <zip> <folder>
  if command -v unzip >/dev/null; then unzip -oq "$1" -d "$2"
  elif command -v python3 >/dev/null; then python3 -m zipfile -e "$1" "$2"
  else fail "unzip is missing. Install it (for example: sudo apt install unzip), then run this again."; fi
}
say "Getting the tools (about 200 MB, only the first time)..."
if [ ! -x "$tools/deno" ]; then
  get "https://github.com/denoland/deno/releases/latest/download/$deno.zip" "$tmp/deno.zip" deno
  unzip_to "$tmp/deno.zip" "$tools"; chmod +x "$tools/deno"
fi
if [ ! -x "$tools/yt-dlp" ]; then
  get "https://github.com/yt-dlp/yt-dlp/releases/latest/download/$ytdlp" "$tools/yt-dlp" yt-dlp; chmod +x "$tools/yt-dlp"
fi
if [ ! -x "$tools/ffmpeg" ] || [ ! -x "$tools/ffprobe" ]; then
  if command -v ffmpeg >/dev/null && command -v ffprobe >/dev/null; then
    # already installed (Homebrew, apt...): use those. Apps opened from the Dock or menu don't see the
    # Terminal's PATH, so point to them from the tools folder.
    ln -sf "$(command -v ffmpeg)" "$tools/ffmpeg"; ln -sf "$(command -v ffprobe)" "$tools/ffprobe"
    say "  Using the ffmpeg you already have."
  elif [ "$os" = Linux ]; then
    get "https://github.com/yt-dlp/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-$ff-gpl.tar.xz" "$tmp/ffmpeg.tar.xz" ffmpeg
    mkdir -p "$tmp/ffmpeg"; tar -xJf "$tmp/ffmpeg.tar.xz" -C "$tmp/ffmpeg"
    for f in ffmpeg ffprobe; do
      exe="$(find "$tmp/ffmpeg" -type f -name "$f" | head -n 1)"; [ -n "$exe" ] || fail "the ffmpeg download didn't contain $f."
      cp -f "$exe" "$tools/$f"; chmod +x "$tools/$f"
    done
  else
    # one self-contained build per tool; Apple-chip builds are nightly snapshots there
    kind=release; [ "$ff" = mac-arm64 ] && kind=snapshot
    for f in ffmpeg ffprobe; do
      get "https://ffmpeg.martin-riedl.de/redirect/latest/macos/${ff#mac-}/$kind/$f.zip" "$tmp/$f.zip" "$f"
      unzip_to "$tmp/$f.zip" "$tmp/$f"; cp -f "$tmp/$f/$f" "$tools/$f"; chmod +x "$tools/$f"
    done
  fi
fi
# a Mac may mark downloaded tools as "from the internet" and refuse to run them; Loudbox runs them, so clear that
[ "$os" = Darwin ] && xattr -dr com.apple.quarantine "$player" 2>/dev/null || true
for t in "deno --version" "yt-dlp --version" "ffprobe -version"; do
  set -- $t
  out="$("$tools/$1" "$2" 2>&1)" || fail "$1 didn't start: $out"
  say "  $1: ${out%%$'\n'*}"
done

# ---------- 3. the launcher ----------
launcher="$player/loudbox.sh"
cat > "$launcher" <<EOF
#!/usr/bin/env bash
# Opens Loudbox: starts its helper (or, when it's already running, just opens a window).
exec "$tools/deno" run --allow-net=127.0.0.1:43117 --allow-read "--allow-write=$music,$videos" --allow-run --allow-env --no-prompt "$player/server.js" --open "--videos=$videos"
EOF
chmod +x "$launcher"
if [ "$os" = Darwin ]; then
  app="$HOME/Applications/Loudbox.app"
  rm -rf "$app"; mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
  cat > "$app/Contents/MacOS/Loudbox" <<EOF
#!/usr/bin/env bash
nohup "$launcher" >/dev/null 2>&1 &
EOF
  chmod +x "$app/Contents/MacOS/Loudbox"
  sips -s format icns "$player/icon.png" --out "$app/Contents/Resources/Loudbox.icns" >/dev/null 2>&1 || true
  cat > "$app/Contents/Info.plist" <<'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>Loudbox</string>
  <key>CFBundleDisplayName</key><string>Loudbox</string>
  <key>CFBundleIdentifier</key><string>local.loudbox.player</string>
  <key>CFBundleExecutable</key><string>Loudbox</string>
  <key>CFBundleIconFile</key><string>Loudbox</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleVersion</key><string>1</string>
  <key>LSUIElement</key><true/>
</dict></plist>
EOF
  say "  Added Loudbox to $app (find it with Spotlight, or drag it to the Dock)."
else
  apps="${XDG_DATA_HOME:-$HOME/.local/share}/applications"; mkdir -p "$apps"
  cat > "$apps/loudbox.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Loudbox
Comment=Offline music and video player
Exec="$launcher"
Icon=$player/icon.png
Terminal=false
Categories=AudioVideo;Audio;Player;
EOF
  command -v update-desktop-database >/dev/null && update-desktop-database "$apps" 2>/dev/null || true
  say "  Added Loudbox to your app menu."
fi

say ""; say "Loudbox is installed."
say "Put songs in folders inside $music (each folder is a playlist), or use Add music in the player."
say "It opens in an app window of Chrome, Edge, Brave or Chromium if you have one, otherwise in your browser."
if [ -z "${LOUDBOX_NO_OPEN:-}" ]; then nohup "$launcher" >/dev/null 2>&1 & fi
