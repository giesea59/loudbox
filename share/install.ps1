<#
  Installs Loudbox for whoever runs it. "Install Loudbox.bat" runs this.
  1. Copies the player into <your Music folder>\Player.
  2. Gets the tools it needs into Player\tools: copied when this PC has them already (Downloads\ytdlp-tools or
     PATH, where Loudbox itself looks too), else from their official GitHub releases (about 260 MB):
     deno (runs the player's helper), yt-dlp (downloads songs and videos), ffmpeg and ffprobe.
  3. Makes "Loudbox" shortcuts on the Desktop and in the Start menu, then opens the player.
  Running it again updates the player and keeps your songs, likes and settings.

  -ToolsFrom <folder>  copy the tools from a folder instead of downloading them
  -MusicDir / -VideosDir / -ShortcutDirs  install somewhere else (for testing)
  -NoOpen  don't open the player at the end
  -Update  run by Loudbox itself (Customize > More): replaces the player and opens it again, leaves your shortcuts alone
#>
param(
    [string]$ToolsFrom,
    [string]$MusicDir,
    [string]$VideosDir,
    [string[]]$ShortcutDirs,
    [switch]$NoOpen,
    [switch]$Update
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'   # Invoke-WebRequest is many times faster without the progress bar
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

# during an update there is no window to read a message in: say it in one, and open the player again whatever happened
trap {
    if ($Update) {
        Add-Type -AssemblyName System.Windows.Forms
        [Windows.Forms.MessageBox]::Show("Loudbox couldn't finish updating: $($_.Exception.Message)`n`nYour songs and settings are safe. If it doesn't open now, download it from github.com/giesea59/loudbox and install it once more.", 'Loudbox') | Out-Null
        if ($loudbox -and (Test-Path $loudbox)) { Start-Process -FilePath $loudbox }
    }
    break
}

function Say([string]$Text, [string]$Color = 'Gray') { Write-Host $Text -ForegroundColor $Color }

$src    = $PSScriptRoot
$music  = if ($MusicDir)  { $MusicDir }  else { [Environment]::GetFolderPath('MyMusic') }
$videos = if ($VideosDir) { $VideosDir } else { [Environment]::GetFolderPath('MyVideos') }
$player = Join-Path $music 'Player'
$tools  = Join-Path $player 'tools'
$loudbox = Join-Path $player 'Loudbox.exe'
if (-not $ShortcutDirs) { $ShortcutDirs = [Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs') }

Say ''
Say "Installing Loudbox into $player" 'Cyan'
New-Item -ItemType Directory -Force $player, $tools, $videos | Out-Null

# ---------- 1. the player ----------
# An update closes Loudbox and its helper first: a helper still running would keep serving the
# old version, and its deno.exe couldn't be replaced while it runs.
# Only the Loudbox in this folder: another copy of it has nothing to do with this.
$mine = @(Get-Process Loudbox -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $loudbox })
$mine | Where-Object { $_.MainWindowHandle -ne 0 } | ForEach-Object { $_.CloseMainWindow() | Out-Null }
foreach ($p in $mine) { if (-not $p.WaitForExit(6000)) { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue; $p.WaitForExit(3000) | Out-Null } }
$serverJs = (Join-Path $player 'server.js').ToLower()
Get-CimInstance Win32_Process -Filter "Name = 'deno.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -and $_.CommandLine.ToLower().Contains($serverJs) } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Say 'Copying the player...' 'Yellow'
# every file the zip brought, except the installer's own (so a new file can't be forgotten here)
$own = 'install.ps1', 'build-exe.ps1', 'Loudbox.cs', 'scan-library.js'
Get-ChildItem -LiteralPath $src -File | Where-Object { $_.Name -notin $own -and $_.Extension -ne '.dll' } | ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination $player -Force }
# the MilkDrop visualizer for the Acid Trip set; without it that set falls back to a simpler drawn version
if (Test-Path -LiteralPath (Join-Path $src 'vendor')) { Copy-Item -LiteralPath (Join-Path $src 'vendor') -Destination $player -Recurse -Force }
if (Test-Path -LiteralPath (Join-Path $src 'phone')) { Copy-Item -LiteralPath (Join-Path $src 'phone') -Destination $player -Recurse -Force }
if (Test-Path -LiteralPath (Join-Path $src 'games')) { Copy-Item -LiteralPath (Join-Path $src 'games') -Destination $player -Recurse -Force }
if (Test-Path -LiteralPath (Join-Path $src 'rooms')) { Copy-Item -LiteralPath (Join-Path $src 'rooms') -Destination $player -Recurse -Force }
if (Test-Path -LiteralPath (Join-Path $src 'town')) { Copy-Item -LiteralPath (Join-Path $src 'town') -Destination $player -Recurse -Force }
if (Test-Path -LiteralPath (Join-Path $src 'cora')) { Copy-Item -LiteralPath (Join-Path $src 'cora') -Destination $player -Recurse -Force }
if (Test-Path -LiteralPath (Join-Path $src 'studio')) { Copy-Item -LiteralPath (Join-Path $src 'studio') -Destination $player -Recurse -Force }
if (Test-Path -LiteralPath (Join-Path $src 'scenes')) { Copy-Item -LiteralPath (Join-Path $src 'scenes') -Destination $player -Recurse -Force }
$lists = Join-Path $player 'playlists.txt'
if (-not (Test-Path $lists)) { Set-Content -LiteralPath $lists -Value '' -Encoding UTF8 }
# an empty library until the first "Update library" or "Add music"
$lib = Join-Path $player 'library.js'
if (-not (Test-Path $lib)) { Set-Content -LiteralPath $lib -Value 'window.LIBRARY = {"tracks":[]};' -Encoding UTF8 }
# files from a downloaded zip are marked as "from the internet"; the player runs them, so clear that
Get-ChildItem -LiteralPath $player -File | Unblock-File

# ---------- 2. the tools ----------
$temp = Join-Path ([IO.Path]::GetTempPath()) ("music-player-install-" + [guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Force $temp | Out-Null

function Get-File([string]$Url, [string]$To, [string]$What) {
    Say "  Downloading $What..."
    for ($try = 1; $try -le 3; $try++) {
        try { Invoke-WebRequest -Uri $Url -OutFile $To -UseBasicParsing; return }
        catch { if ($try -eq 3) { throw "Couldn't download $What. Check your internet connection and run the installer again. ($($_.Exception.Message))" } Start-Sleep -Seconds 3 }
    }
}
# said once, and only when something really is downloaded
$script:saidSize = $false
function Say-Download { if (-not $script:saidSize) { $script:saidSize = $true; Say 'Getting the tools this PC doesn''t have yet (up to 260 MB, only the first time)...' 'Yellow' } }
function Test-Tool([string]$Exe, [string]$Arg) {
    $ErrorActionPreference = 'Continue'   # a tool writing to stderr isn't a failure; its exit code is
    $global:LASTEXITCODE = 1
    $quiet = $null   # a program that misses a DLL would stop here with a window of Windows' own: it just doesn't count instead
    try { if (-not ('Loudbox.Quiet' -as [type])) { Add-Type -Name Quiet -Namespace Loudbox -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetErrorMode(uint mode);' }; $quiet = [Loudbox.Quiet]::SetErrorMode(3) } catch { }
    try { & $Exe $Arg 2>&1 | Out-Null; return ($LASTEXITCODE -eq 0) } catch { return $false }
    finally { if ($null -ne $quiet) { [Loudbox.Quiet]::SetErrorMode($quiet) | Out-Null } }
}
# Tools this PC already has, all of $Names from one folder, in the places where Loudbox itself looks (server.js, Loudbox.cs).
# They are tried as a copy first: a shortcut to a program elsewhere, or one that misses its DLLs, doesn't start there and doesn't count.
function Copy-Found([string[]]$Names, [string]$Arg) {
    $loose = Join-Path $env:USERPROFILE 'Downloads\ytdlp-tools'
    $dirs = @($loose) + @(Get-Command $Names[0] -CommandType Application -All -ErrorAction SilentlyContinue | ForEach-Object { Split-Path $_.Path -Parent })
    foreach ($dir in ($dirs | Select-Object -Unique)) {
        try {
            if (@($Names | Where-Object { -not (Test-Path -LiteralPath (Join-Path $dir $_)) }).Count) { continue }
            $trial = Join-Path $temp ('found-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
            New-Item -ItemType Directory -Force $trial | Out-Null
            foreach ($n in $Names) { Copy-Item -LiteralPath (Join-Path $dir $n) -Destination $trial -Force }
            # some ffmpeg builds keep their code in DLLs next to the exe (from a folder on PATH only ffmpeg's own)
            if ($Names -contains 'ffmpeg.exe') {
                Get-ChildItem -LiteralPath $dir -File -Filter '*.dll' | Where-Object { $dir -eq $loose -or $_.Name -match '^(av|sw|postproc)' } | Copy-Item -Destination $trial -Force
            }
            Get-ChildItem -LiteralPath $trial -File | Unblock-File
            if (@($Names | Where-Object { -not (Test-Tool (Join-Path $trial $_) $Arg) }).Count) { continue }
            Get-ChildItem -LiteralPath $trial -File | Copy-Item -Destination $tools -Force
            Say "  Using the $($Names -join ' and ') this PC already has ($dir)"
            return $true
        } catch { }   # can't be read or copied: the next place, else the download
    }
    return $false
}
function Expand-Into([string]$Zip, [string]$Name) {
    $dir = Join-Path $temp $Name
    Expand-Archive -LiteralPath $Zip -DestinationPath $dir -Force
    return $dir
}

try {
    if ($ToolsFrom) {
        Say "Copying the tools from $ToolsFrom..." 'Yellow'
        foreach ($f in 'deno.exe', 'yt-dlp.exe', 'ffmpeg.exe', 'ffprobe.exe') {
            if (-not (Test-Path (Join-Path $ToolsFrom $f))) { throw "$f isn't in $ToolsFrom." }
        }
        # some ffmpeg builds keep their code in DLLs next to the exe, so bring those too
        Get-ChildItem -LiteralPath $ToolsFrom -File | Where-Object { $_.Extension -in '.exe', '.dll' } |
            Copy-Item -Destination $tools -Force
    } else {
        if (-not (Test-Path (Join-Path $tools 'deno.exe')) -and -not (Copy-Found 'deno.exe' '--version')) {
            Say-Download
            $zip = Join-Path $temp 'deno.zip'
            Get-File 'https://github.com/denoland/deno/releases/latest/download/deno-x86_64-pc-windows-msvc.zip' $zip 'deno'
            Copy-Item (Join-Path (Expand-Into $zip 'deno') 'deno.exe') $tools -Force
        }
        if (-not (Test-Path (Join-Path $tools 'yt-dlp.exe')) -and -not (Copy-Found 'yt-dlp.exe' '--version')) {
            Say-Download
            Get-File 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe' (Join-Path $tools 'yt-dlp.exe') 'yt-dlp'
        }
        if ((-not (Test-Path (Join-Path $tools 'ffmpeg.exe')) -or -not (Test-Path (Join-Path $tools 'ffprobe.exe'))) -and -not (Copy-Found @('ffmpeg.exe', 'ffprobe.exe') '-version')) {
            Say-Download
            # yt-dlp's own ffmpeg builds: one self-contained exe each
            $zip = Join-Path $temp 'ffmpeg.zip'
            Get-File 'https://github.com/yt-dlp/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-win64-gpl.zip' $zip 'ffmpeg'
            $dir = Expand-Into $zip 'ffmpeg'
            foreach ($f in 'ffmpeg.exe', 'ffprobe.exe') {
                $exe = Get-ChildItem -LiteralPath $dir -Recurse -Filter $f | Select-Object -First 1
                if (-not $exe) { throw "The ffmpeg download didn't contain $f." }
                Copy-Item -LiteralPath $exe.FullName -Destination $tools -Force
            }
        }
    }
    Get-ChildItem -LiteralPath $tools -File | Unblock-File
} finally {
    Remove-Item -LiteralPath $temp -Recurse -Force -ErrorAction SilentlyContinue
}

# check they run
foreach ($check in @(@('deno.exe', '--version'), @('yt-dlp.exe', '--version'), @('ffprobe.exe', '-version'))) {
    $exe = Join-Path $tools $check[0]
    $ErrorActionPreference = 'Continue'   # a tool writing to stderr isn't a failure; its exit code is
    $out = @(& $exe $check[1] 2>&1)
    $code = $LASTEXITCODE
    $ErrorActionPreference = 'Stop'
    if ($code -ne 0) { throw "$($check[0]) didn't start: $($out -join ' ')" }
    Say "  $($check[0]): $($out[0])" 'DarkGray'
}

# ---------- 3. Loudbox.exe ----------
# Its own window, built here with the C# compiler that comes with Windows, on WebView2 (also part
# of Windows). Without either, the shortcuts open the player in an Edge window instead.
$webview = Get-ItemProperty 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}', 'HKCU:\SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}' -ErrorAction SilentlyContinue |
    Where-Object { $_.pv -and $_.pv -ne '0.0.0.0' } | Select-Object -First 1
$useExe = $false
if ($webview) {
    Say 'Building Loudbox.exe...' 'Yellow'
    try {
        & (Join-Path $src 'build-exe.ps1') -Source $src -Out $player | Out-Null
        Get-ChildItem -LiteralPath $player -File | Unblock-File
        $useExe = Test-Path $loudbox
    } catch { Say "  Couldn't build it, so Loudbox will open in an Edge window: $($_.Exception.Message)" 'DarkYellow' }
} else {
    Say "  This PC doesn't have Microsoft's WebView2 Runtime, so Loudbox will open in an Edge window." 'DarkYellow'
}

if ($Update -and $useExe) { Start-Process -FilePath $loudbox; return }   # the shortcuts already lead there

# ---------- 4. shortcuts ----------
Say 'Making the shortcuts...' 'Yellow'
$deno = Join-Path $tools 'deno.exe'
$server = Join-Path $player 'server.js'
# the Edge fallback: conhost --headless runs the helper without a console window
$arguments = "--headless `"$deno`" run --allow-net=127.0.0.1:43117 --allow-read `"--allow-write=$music,$videos`" " +
             "--allow-run --allow-env --no-prompt `"$server`" --open `"--videos=$videos`""
$shell = New-Object -ComObject WScript.Shell
$made = @()
foreach ($dir in @($ShortcutDirs) + $player) {
    if (-not $dir) { continue }
    New-Item -ItemType Directory -Force $dir | Out-Null
    # the shortcuts were called "Music Player" before the app had a name
    Remove-Item -LiteralPath (Join-Path $dir 'Music Player.lnk') -ErrorAction SilentlyContinue
    $path = Join-Path $dir 'Loudbox.lnk'
    $lnk = $shell.CreateShortcut($path)
    if ($useExe) {
        $lnk.TargetPath = $loudbox; $lnk.Arguments = ''; $lnk.IconLocation = "$loudbox,0"; $lnk.WindowStyle = 1
    } else {
        $lnk.TargetPath = Join-Path $env:SystemRoot 'System32\conhost.exe'
        $lnk.Arguments = $arguments
        $lnk.IconLocation = (Join-Path $player 'loudbox.ico') + ',0'
        $lnk.WindowStyle = 7
    }
    $lnk.WorkingDirectory = $player
    $lnk.Description = 'Loudbox'
    $lnk.Save()
    $made += $path
}
$made | ForEach-Object { Say "  $_" 'DarkGray' }
# give the shortcuts Loudbox's taskbar ID, so the window and a pinned shortcut share one button
& (Join-Path $player 'app-identity.ps1') -Shortcuts ($made -join '|') | Out-Null

Say ''
Say 'Loudbox is installed.' 'Green'
Say "Put songs in folders inside $music (each folder is a playlist), or use Add music in the player."
if (-not $NoOpen) { Start-Process -FilePath $made[-1] }
