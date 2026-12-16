<#
  Updates the music player's library. "Update library.bat" runs this.
  1. Downloads new songs for each playlist in playlists.txt (skipped when offline).
  2. Reads the tags of every song in the folders next to this one (Music\*).
  3. Fetches cover art from YouTube for songs that don't have it yet (skipped when offline).
  4. Measures how loud each new song is, for the player's "Even out volume".
  5. Writes library.js, which index.html reads.
  Tags, colors and loudness are cached in library-cache.json, so later runs are quick.
  The player's "Add music" and "Check playlists for new songs" run this through server.js.
#>
param([switch]$SkipDownloads)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$player    = $PSScriptRoot
$music     = Split-Path $player -Parent
$coverDir  = Join-Path $player 'covers'
$rawDir    = Join-Path $coverDir '_raw'
$cacheFile = Join-Path $player 'library-cache.json'
# tools: the player's own tools folder (made by the installer), else ytdlp-tools in Downloads, else PATH
$toolDirs  = (Join-Path $player 'tools'), (Join-Path $env:USERPROFILE 'Downloads\ytdlp-tools')
$audioExt  = '.mp3', '.m4a', '.opus', '.ogg', '.flac', '.wav', '.aac'
New-Item -ItemType Directory -Force $coverDir | Out-Null

function Find-Tool([string]$Name) {
    foreach ($dir in $toolDirs) {
        $p = Join-Path $dir $Name
        if (Test-Path $p) { return $p }
    }
    $cmd = Get-Command $Name -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    throw "Couldn't find $Name. Run the Loudbox installer again, then try again."
}
# yt-dlp needs deno (for YouTube) and ffmpeg next to it on PATH
foreach ($dir in $toolDirs) { if (Test-Path (Join-Path $dir 'yt-dlp.exe')) { $env:Path = "$dir;$env:Path"; break } }
$ytdlp   = Find-Tool 'yt-dlp.exe'
$ffprobe = Find-Tool 'ffprobe.exe'
$ffmpeg  = Find-Tool 'ffmpeg.exe'

function Test-Online {
    try { $null = Invoke-WebRequest -Uri 'https://i.ytimg.com/' -Method Head -TimeoutSec 6 -UseBasicParsing; return $true }
    catch [System.Net.WebException] { return [bool]$_.Exception.Response }  # any HTTP reply means we're online
    catch { return $false }
}
$online = Test-Online

# ---------- 1. Download new songs ----------
$listFile = Join-Path $player 'playlists.txt'
if ($SkipDownloads) {
    Write-Host 'Skipping downloads.' -ForegroundColor DarkGray
} elseif (-not $online) {
    Write-Host "You're offline, so no new songs will be downloaded. Your library still updates." -ForegroundColor Yellow
} elseif (Test-Path $listFile) {
    foreach ($line in Get-Content -Encoding UTF8 $listFile) {
        $line = $line.Trim()
        if (-not $line -or $line.StartsWith('#')) { continue }
        $parts = $line -split '\s*\|\s*', 2
        if ($parts.Count -lt 2 -or -not $parts[1]) { Write-Host "Skipping a line in playlists.txt that isn't 'Folder | link': $line" -ForegroundColor DarkYellow; continue }
        $name = $parts[0]; $url = $parts[1]
        $dest = Join-Path $music $name
        Write-Host ''
        Write-Host "Checking $name for new songs..." -ForegroundColor Cyan
        $script:added = 0; $script:skipped = 0
        $ErrorActionPreference = 'Continue'
        # -x keeps the audio YouTube serves (usually Opus, else AAC) as it is: no second lossy encode
        & $ytdlp -f 'ba/b' -x --embed-metadata --parse-metadata "%(album|$name)s:%(meta_album)s" `
            --quiet --no-warnings --no-simulate --print 'after_move:  + %(title)s' `
            --download-archive (Join-Path $dest '.archive.txt') `
            -o (Join-Path $dest '%(playlist_index)03d - %(title)s.%(ext)s') $url 2>&1 |
            ForEach-Object {
                $s = "$_"
                if ($s.StartsWith('  + ')) { Write-Host $s -ForegroundColor Green; $script:added++ }
                elseif ($s -match '^ERROR:') { $script:skipped++ }
            }
        $ErrorActionPreference = 'Stop'
        Write-Host ("{0}: {1} new song(s). {2} song(s) YouTube won't serve were skipped." -f $name, $script:added, $script:skipped)
    }
}

# ---------- 2. Read tags ----------
$cache = @{}; $colors = @{}
if (Test-Path $cacheFile) {
    try {
        $c = Get-Content -Raw -Encoding UTF8 $cacheFile | ConvertFrom-Json
        if ($c.files)  { foreach ($p in $c.files.PSObject.Properties)  { $cache[$p.Name]  = $p.Value } }
        if ($c.colors) { foreach ($p in $c.colors.PSObject.Properties) { $colors[$p.Name] = $p.Value } }
    } catch { Write-Host 'The library cache was unreadable, so every song will be rescanned.' -ForegroundColor DarkYellow }
}

$folders = Get-ChildItem -LiteralPath $music -Directory | Where-Object {
    $_.FullName -ne $player -and -not ($_.Attributes -band [IO.FileAttributes]::Hidden)
}
$entries = New-Object System.Collections.Generic.List[object]
$newCache = @{}
$probed = 0
Write-Host ''
Write-Host 'Reading song tags...' -ForegroundColor Cyan
foreach ($folder in $folders) {
    $files = Get-ChildItem -LiteralPath $folder.FullName -File | Where-Object { $audioExt -contains $_.Extension.ToLower() } | Sort-Object Name
    foreach ($f in $files) {
        $stamp = '{0}|{1}' -f $f.Length, $f.LastWriteTimeUtc.Ticks
        $meta = $cache[$f.FullName]
        if (-not $meta -or $meta.stamp -ne $stamp) {
            $j = (& $ffprobe -v error -select_streams a:0 -show_entries 'format=duration:format_tags=title,artist,album,date,purl,comment:stream_tags=title,artist,album,date,purl,comment' -of json $f.FullName | Out-String) | ConvertFrom-Json
            # MP3 and M4A keep their tags on the file; Opus and Ogg keep them on the audio stream
            $tags = $j.format.tags
            if (-not ($tags -and $tags.title) -and $j.streams -and $j.streams[0].tags) { $tags = $j.streams[0].tags }
            $url = if ($tags.purl) { $tags.purl } else { $tags.comment }
            $id = $null
            if ($url -match '[?&]v=([\w-]{11})') { $id = $Matches[1] }
            $year = $null
            if ($tags.date -match '^(\d{4})') { $year = $Matches[1] }
            $dur = 0
            if ($j.format.duration) { $dur = [math]::Round([double]$j.format.duration, 1) }
            $meta = [pscustomobject]@{ stamp = $stamp; t = $tags.title; a = $tags.artist; al = $tags.album; y = $year; d = $dur; id = $id; lu = $null }
            $probed++
            if ($probed % 100 -eq 0) { Write-Host "  $probed songs read..." }
        }
        $newCache[$f.FullName] = $meta
        $entries.Add([pscustomobject]@{ folder = $folder.Name; file = $f; meta = $meta })
    }
}
Write-Host "  $($entries.Count) songs found ($probed read fresh, the rest from cache)."

# ---------- 3. Cover art ----------
function Save-Cover([string]$RawFile, [string]$Id) {
    # Center square crop (removes YouTube's letterbox bars), 360 px, plus a 1-pixel average for the color.
    $out = Join-Path $coverDir "$Id.jpg"
    $rgb = Join-Path $rawDir "$Id.rgb"
    $filter = "[0:v]crop=w='min(iw*9/16,ih)':h='min(iw*9/16,ih)',split[a][b];[a]scale=360:360[c];[b]scale=1:1:flags=area[d]"
    & $ffmpeg -v error -y -i $RawFile -filter_complex $filter -map '[c]' -q:v 4 $out -map '[d]' -f rawvideo -pix_fmt rgb24 $rgb
    if (Test-Path $rgb) {
        $b = [IO.File]::ReadAllBytes($rgb)
        if ($b.Length -ge 3) { $colors[$Id] = '#{0:x2}{1:x2}{2:x2}' -f $b[0], $b[1], $b[2] }
        Remove-Item $rgb
    }
}

$ids = @($entries | ForEach-Object { $_.meta.id } | Where-Object { $_ } | Sort-Object -Unique)
$need = @($ids | Where-Object { -not (Test-Path (Join-Path $coverDir "$_.jpg")) })
if ($need.Count -gt 0 -and -not $online) {
    Write-Host "$($need.Count) songs have no cover yet. Run this again while online to fetch them." -ForegroundColor Yellow
} elseif ($need.Count -gt 0) {
    Write-Host "Fetching cover art for $($need.Count) songs..." -ForegroundColor Cyan
    New-Item -ItemType Directory -Force $rawDir | Out-Null
    foreach ($size in 'maxresdefault', 'hqdefault') {
        $missing = @($need | Where-Object { -not (Test-Path (Join-Path $rawDir "$_.jpg")) })
        if (-not $missing) { break }
        $cfg = Join-Path $rawDir 'curl-list.txt'
        $lines = foreach ($id in $missing) {
            'url = "https://i.ytimg.com/vi/{0}/{1}.jpg"' -f $id, $size
            'output = "{0}"' -f ((Join-Path $rawDir "$id.jpg") -replace '\\', '/')
        }
        [IO.File]::WriteAllLines($cfg, $lines)
        & curl.exe --parallel --parallel-max 16 --silent --fail --remove-on-error --config $cfg
        Remove-Item $cfg
    }
    $done = 0
    foreach ($raw in @(Get-ChildItem -LiteralPath $rawDir -Filter *.jpg)) {
        Save-Cover $raw.FullName $raw.BaseName
        Remove-Item $raw.FullName
        $done++
        if ($done % 100 -eq 0) { Write-Host "  $done covers ready..." }
    }
    Remove-Item $rawDir -Recurse -Force -ErrorAction SilentlyContinue
    Write-Host "  $done covers saved."
}
# Covers that exist but have no color yet (for example after the cache was deleted)
foreach ($id in $ids) {
    $file = Join-Path $coverDir "$id.jpg"
    if (-not $colors.ContainsKey($id) -and (Test-Path $file)) {
        New-Item -ItemType Directory -Force $rawDir | Out-Null
        $rgb = Join-Path $rawDir "$id.rgb"
        & $ffmpeg -v error -y -i $file -vf 'scale=1:1:flags=area' -f rawvideo -pix_fmt rgb24 $rgb
        if (Test-Path $rgb) { $b = [IO.File]::ReadAllBytes($rgb); if ($b.Length -ge 3) { $colors[$id] = '#{0:x2}{1:x2}{2:x2}' -f $b[0], $b[1], $b[2] } }
    }
}
Remove-Item $rawDir -Recurse -Force -ErrorAction SilentlyContinue

# ---------- 4. Loudness, for the player's "Even out volume" ----------
$needLu = @($entries | Where-Object { $null -eq $_.meta.lu })
if ($needLu.Count -gt 0) {
    Write-Host "Measuring how loud $($needLu.Count) songs are (only new songs need this)..." -ForegroundColor Cyan
    $loudDir = Join-Path $player '_loudness'
    New-Item -ItemType Directory -Force $loudDir | Out-Null
    $todo = New-Object System.Collections.Queue
    foreach ($e in $needLu) { $todo.Enqueue($e) }
    $running = @{}; $n = 0; $done = 0
    $maxJobs = [Math]::Max(2, [Environment]::ProcessorCount - 1)
    while ($todo.Count -gt 0 -or $running.Count -gt 0) {
        while ($todo.Count -gt 0 -and $running.Count -lt $maxJobs) {
            $e = $todo.Dequeue(); $n++
            $log = Join-Path $loudDir "$n.txt"
            $argList = @('-hide_banner', '-nostats', '-i', "`"$($e.file.FullName)`"", '-map', '0:a:0', '-af', 'ebur128=framelog=quiet', '-f', 'null', '-')
            $p = Start-Process -FilePath $ffmpeg -ArgumentList $argList -RedirectStandardError $log -NoNewWindow -PassThru
            $running[$p] = @{ e = $e; log = $log }
        }
        Start-Sleep -Milliseconds 100
        foreach ($p in @($running.Keys)) {
            if (-not $p.HasExited) { continue }
            $r = $running[$p]; $running.Remove($p)
            $txt = Get-Content -Raw $r.log -ErrorAction SilentlyContinue
            $found = [regex]::Matches([string]$txt, 'I:\s+(-?[\d.]+) LUFS')
            $lu = -99
            if ($found.Count -gt 0) { $lu = [math]::Round([double]$found[$found.Count - 1].Groups[1].Value, 1) }
            $r.e.meta | Add-Member -NotePropertyName lu -NotePropertyValue $lu -Force
            Remove-Item $r.log -ErrorAction SilentlyContinue
            $done++
            if ($done % 100 -eq 0) { Write-Host "  $done of $($needLu.Count) measured..." }
        }
    }
    Remove-Item $loudDir -Recurse -Force -ErrorAction SilentlyContinue
}

# ---------- 5. Write library.js ----------
$epoch = [datetime]'1970-01-01'
$tracks = New-Object System.Collections.Generic.List[object]
foreach ($e in $entries) {
    $f = $e.file; $m = $e.meta
    $num = $null; $nameTitle = $f.BaseName
    if ($f.BaseName -match '^(\d+)\s*-\s*(.+)$') { $num = [int]$Matches[1]; $nameTitle = $Matches[2] }
    $cover = $null; $color = $null
    if ($m.id -and (Test-Path (Join-Path $coverDir "$($m.id).jpg"))) { $cover = "covers/$($m.id).jpg" }
    if ($m.id -and $colors.ContainsKey($m.id)) { $color = $colors[$m.id] }
    $title = if ($m.t) { $m.t } else { $nameTitle }
    $tracks.Add([ordered]@{
        p = $e.folder
        f = '../' + [Uri]::EscapeDataString($e.folder) + '/' + [Uri]::EscapeDataString($f.Name)
        n = $num; t = $title; a = $m.a; al = $m.al; y = $m.y; d = $m.d; id = $m.id
        c = $cover; col = $color
        lu = $(if ($null -ne $m.lu -and $m.lu -gt -70) { $m.lu } else { $null })
        added = [int64]($f.CreationTimeUtc - $epoch).TotalSeconds
    })
}
$lib = [ordered]@{ generated = (Get-Date -Format s); tracks = $tracks.ToArray() }
$json = ConvertTo-Json -InputObject $lib -Depth 4 -Compress
$utf8 = New-Object Text.UTF8Encoding $false
[IO.File]::WriteAllText((Join-Path $player 'library.js'), "window.LIBRARY = $json;`n", $utf8)
$cacheJson = ConvertTo-Json -InputObject ([ordered]@{ files = $newCache; colors = $colors }) -Depth 4 -Compress
[IO.File]::WriteAllText($cacheFile, $cacheJson, $utf8)

$withCover = @($tracks | Where-Object { $_.c }).Count
Write-Host ''
Write-Host ("Library ready: {0} songs in {1} playlist(s), {2} with cover art." -f $tracks.Count, @($folders).Count, $withCover) -ForegroundColor Green
