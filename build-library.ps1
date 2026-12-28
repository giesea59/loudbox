<#
  Updates the music player's library. "Update library.bat" runs this.
  1. Downloads new songs for each playlist in playlists.txt (skipped when offline).
  2. Reads the tags of every song in the folders next to this one (Music\*).
  3. Takes each song's cover from the picture inside its file, else from YouTube (skipped when offline),
     else from cover.jpg, folder.jpg or the like in its folder.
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
$cache = @{}; $colors = @{}; $folderPics = @{}
if (Test-Path $cacheFile) {
    try {
        $c = Get-Content -Raw -Encoding UTF8 $cacheFile | ConvertFrom-Json
        if ($c.files)  { foreach ($p in $c.files.PSObject.Properties)  { $cache[$p.Name]  = $p.Value } }
        if ($c.colors) { foreach ($p in $c.colors.PSObject.Properties) { $colors[$p.Name] = $p.Value } }
        if ($c.pics)   { foreach ($p in $c.pics.PSObject.Properties)   { $folderPics[$p.Name] = $p.Value } }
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
    $files = Get-ChildItem -LiteralPath $folder.FullName -File | Where-Object { $audioExt -contains $_.Extension.ToLower() -and $_.Name -notmatch '\.temp\.[^.]+$' } | Sort-Object Name   # .temp.: a song that's still being downloaded
    foreach ($f in $files) {
        $stamp = '{0}|{1}' -f $f.Length, $f.LastWriteTimeUtc.Ticks
        $meta = $cache[$f.FullName]
        if (-not $meta -or $meta.stamp -ne $stamp) {
            $j = (& $ffprobe -v quiet -select_streams a:0 -show_entries 'format=duration:format_tags=title,artist,album,date,genre,purl,comment:stream_tags=title,artist,album,date,genre,purl,comment' -of json $f.FullName | Out-String) | ConvertFrom-Json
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
            $meta = [pscustomobject]@{ stamp = $stamp; t = $tags.title; a = $tags.artist; al = $tags.album; y = $year; g = $tags.genre; d = $dur; id = $id; lu = $null }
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

# The picture inside each song file. A song remembers its picture's name ('' = it has none), so only
# new and changed songs are read. The name is made from the picture's own bytes: an album stores one.
$sha = [Security.Cryptography.SHA1]::Create()
function Keep-Picture([string]$Base) {
    # what one ffmpeg run left in _raw: the cover, its color and a hash of the picture as it was
    $name = ''
    $jpg = "$Base.jpg"; $rgb = "$Base.rgb"; $txt = "$Base.txt"
    if ((Test-Path -LiteralPath $jpg) -and (Get-Item -LiteralPath $jpg).Length -gt 0) {
        $h = $null
        if ((Test-Path -LiteralPath $txt) -and ([IO.File]::ReadAllText($txt) -match '=([0-9a-fA-F]{16})')) { $h = $Matches[1].ToLower() }
        else { $h = (-join ($sha.ComputeHash([IO.File]::ReadAllBytes($jpg)) | ForEach-Object { $_.ToString('x2') })).Substring(0, 16) }
        $name = "p-$h"
        $out = Join-Path $coverDir "$name.jpg"
        if (-not (Test-Path -LiteralPath $out)) { Move-Item -LiteralPath $jpg -Destination $out }
        if (-not $colors.ContainsKey($name) -and (Test-Path -LiteralPath $rgb)) {
            $b = [IO.File]::ReadAllBytes($rgb)
            if ($b.Length -ge 3) { $colors[$name] = '#{0:x2}{1:x2}{2:x2}' -f $b[0], $b[1], $b[2] }
        }
    }
    Remove-Item -LiteralPath $jpg, $rgb, $txt -ErrorAction SilentlyContinue
    return $name
}
function Picture-Args([string]$File, [string]$Map, [string]$Base) {
    # center square, 360 px like the other covers (a see-through picture is laid on black), a 1-pixel average for the color, and the hash
    $m = "-map `"$Map`" -frames:v 1"
    return "-v error -nostdin -y -i `"$File`" $m -vf `"crop='min(iw,ih)':'min(iw,ih)',scale=360:360:alphablend=uniform_color`" -q:v 4 `"$Base.jpg`" $m -vf `"crop='min(iw,ih)':'min(iw,ih)',scale=1:1:flags=area:alphablend=uniform_color`" -f rawvideo -pix_fmt rgb24 `"$Base.rgb`" $m -c copy -f md5 `"$Base.txt`""
}
$needPic = @($entries | Where-Object { -not $_.meta.PSObject.Properties['pic'] -or ($_.meta.pic -and -not (Test-Path (Join-Path $coverDir "$($_.meta.pic).jpg"))) })
if ($needPic.Count -gt 0) {
    Write-Host "Looking for pictures inside $($needPic.Count) songs (only new songs need this)..." -ForegroundColor Cyan
    New-Item -ItemType Directory -Force $rawDir | Out-Null
    $todo = New-Object System.Collections.Queue
    foreach ($e in $needPic) { $todo.Enqueue($e) }
    $running = @{}; $n = 0; $done = 0
    $maxJobs = [Math]::Max(2, [Environment]::ProcessorCount - 1)
    $start = {
        param($e, $map, $base)
        $p = Start-Process -FilePath $ffmpeg -ArgumentList (Picture-Args $e.file.FullName $map $base) -RedirectStandardError "$base.err" -NoNewWindow -PassThru
        $running[$p] = @{ e = $e; base = $base; map = $map }
    }
    while ($todo.Count -gt 0 -or $running.Count -gt 0) {
        while ($todo.Count -gt 0 -and $running.Count -lt $maxJobs) {
            $e = $todo.Dequeue(); $n++
            # MP3, FLAC and Ogg name their pictures: the front cover first, else the first picture
            $map = if ('.m4a', '.aac', '.wav' -contains $e.file.Extension.ToLower()) { '0:v:0' } else { '0:v:m:comment:Cover (front)' }
            & $start $e $map (Join-Path $rawDir "$n")
        }
        Start-Sleep -Milliseconds 30
        foreach ($p in @($running.Keys)) {
            if (-not $p.HasExited) { continue }
            $r = $running[$p]; $running.Remove($p)
            Remove-Item -LiteralPath "$($r.base).err" -ErrorAction SilentlyContinue
            $name = Keep-Picture $r.base
            if (-not $name -and $r.map -ne '0:v:0') { & $start $r.e '0:v:0' $r.base; continue }
            $r.e.meta | Add-Member -NotePropertyName pic -NotePropertyValue $name -Force
            $done++
            if ($done % 500 -eq 0) { Write-Host "  $done of $($needPic.Count) looked at..." }
        }
    }
    Write-Host "  $(@($needPic | Where-Object { $_.meta.pic }).Count) have a picture inside."
}
# Songs that still have no cover take cover.jpg, folder.jpg, front.jpg or the like from their folder,
# when the folder is one album or that picture is the only one in it.
$hasYt = @{}
foreach ($id in $ids) { if (Test-Path (Join-Path $coverDir "$id.jpg")) { $hasYt[$id] = $true } }
$folderCover = @{}; $newFolderPics = @{}
foreach ($g in ($entries | Group-Object folder)) {
    if (-not @($g.Group | Where-Object { -not $_.meta.pic -and -not ($_.meta.id -and $hasYt[$_.meta.id]) }).Count) { continue }
    $dir = $g.Group[0].file.DirectoryName
    $imgs = @(Get-ChildItem -LiteralPath $dir -File | Where-Object { '.jpg', '.jpeg', '.png', '.webp', '.bmp' -contains $_.Extension.ToLower() } | Sort-Object Name)
    if (-not $imgs.Count) { continue }
    $albums = @($g.Group | ForEach-Object { if ($_.meta.al) { $_.meta.al.Trim().ToLower() } } | Sort-Object -Unique)
    $named = $null
    foreach ($want in '^cover$', '^folder$', '^front$', '^album$', '^(album)?art', '^(cover|folder|front)') {
        $named = $imgs | Where-Object { $_.BaseName -match $want } | Select-Object -First 1
        if ($named) { break }
    }
    $img = if ($imgs.Count -eq 1) { if ($named -or $albums.Count -eq 1) { $imgs[0] } } elseif ($named -and $albums.Count -eq 1) { $named }
    if (-not $img) { continue }
    $stamp = '{0}|{1}' -f $img.Length, $img.LastWriteTimeUtc.Ticks
    $known = $folderPics[$img.FullName]
    if (-not $known -or $known.stamp -ne $stamp -or ($known.pic -and -not (Test-Path (Join-Path $coverDir "$($known.pic).jpg")))) {
        New-Item -ItemType Directory -Force $rawDir | Out-Null
        $base = Join-Path $rawDir 'folder'
        $p = Start-Process -FilePath $ffmpeg -ArgumentList (Picture-Args $img.FullName '0:v:0' $base) -RedirectStandardError "$base.err" -NoNewWindow -PassThru -Wait
        $known = [pscustomobject]@{ stamp = $stamp; pic = (Keep-Picture $base) }
    }
    $newFolderPics[$img.FullName] = $known
    if ($known.pic) { $folderCover[$g.Name] = $known.pic }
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
    # the picture inside the file, else YouTube's, else the folder's
    $cover = $null; $color = $null
    $pic = if ($m.pic) { $m.pic } elseif ($m.id -and $hasYt[$m.id]) { $m.id } else { $folderCover[$e.folder] }
    if ($pic) { $cover = "covers/$pic.jpg"; if ($colors.ContainsKey($pic)) { $color = $colors[$pic] } }
    $title = if ($m.t) { $m.t } else { $nameTitle }
    $tracks.Add([ordered]@{
        p = $e.folder
        f = '../' + [Uri]::EscapeDataString($e.folder) + '/' + [Uri]::EscapeDataString($f.Name)
        n = $num; t = $title; a = $m.a; al = $m.al; y = $m.y; g = $m.g; d = $m.d; id = $m.id
        c = $cover; col = $color
        lu = $(if ($null -ne $m.lu -and $m.lu -gt -70) { $m.lu } else { $null })
        added = [int64]($f.CreationTimeUtc - $epoch).TotalSeconds
    })
}
$lib = [ordered]@{ generated = (Get-Date -Format s); tracks = $tracks.ToArray() }
$json = ConvertTo-Json -InputObject $lib -Depth 4 -Compress
$utf8 = New-Object Text.UTF8Encoding $false
[IO.File]::WriteAllText((Join-Path $player 'library.js'), "window.LIBRARY = $json;`n", $utf8)
$cacheJson = ConvertTo-Json -InputObject ([ordered]@{ files = $newCache; colors = $colors; pics = $newFolderPics }) -Depth 4 -Compress
[IO.File]::WriteAllText($cacheFile, $cacheJson, $utf8)

$withCover = @($tracks | Where-Object { $_.c }).Count
Write-Host ''
Write-Host ("Library ready: {0} songs in {1} playlist(s), {2} with cover art." -f $tracks.Count, @($folders).Count, $withCover) -ForegroundColor Green
