<#
  Makes "Loudbox.zip" in Downloads: the player and its installer, without your songs,
  library, covers, likes or settings. "Make shareable zip.bat" runs this.
#>
param([string]$Zip)   # where it goes instead of Downloads
$ErrorActionPreference = 'Stop'
$share  = $PSScriptRoot
$player = Split-Path $share -Parent
$downloads = (New-Object -ComObject Shell.Application).NameSpace('shell:Downloads').Self.Path
if (-not $Zip) { $Zip = Join-Path $downloads 'Loudbox.zip' }
$stage  = Join-Path ([IO.Path]::GetTempPath()) 'music-player-share'
$root   = Join-Path $stage 'Loudbox'

Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force (Join-Path $root 'files') | Out-Null
# (a list, because this folder also holds your library, likes and settings; one name a line)
$files = @(
    'index.html'
    'server.js'
    'build-library.ps1'
    'scan-library.js'
    'skip-intro.js'
    'find-line.js'
    'sky.js'
    'sky-things.js'
    'sky-songs.js'
    'sky-shapes.js'
    'sky-shapes.bin'
    'rooms.js'
    'fanedit.js'
    'volume-keys.ps1'
    'radio-voice.ps1'
    'radio-speaker.ps1'
    'radio-words.js'
    'app-identity.ps1'
    'loudbox.ico'
    'icon.png'
    'headphones.txt'
    'Update library.bat'
)
foreach ($f in $files) {
    Copy-Item -LiteralPath (Join-Path $player $f) -Destination (Join-Path $root 'files') -Force
}
# the MilkDrop visualizer (Butterchurn, MIT) for the Acid Trip set
Copy-Item -LiteralPath (Join-Path $player 'vendor') -Destination (Join-Path $root 'files') -Recurse -Force
# the phone version and the party page
Copy-Item -LiteralPath (Join-Path $player 'phone') -Destination (Join-Path $root 'files') -Recurse -Force
Remove-Item -Path (Join-Path $root 'files\phone\*.apk'), (Join-Path $root 'files\phone\Loudbox.json') -Force -ErrorAction SilentlyContinue   # the Android app is a download of its own
# the games behind some sets
Copy-Item -LiteralPath (Join-Path $player 'games') -Destination (Join-Path $root 'files') -Recurse -Force
# the rooms: how some sets show the songs (posters on a wall in the Wild West)
Copy-Item -LiteralPath (Join-Path $player 'rooms') -Destination (Join-Path $root 'files') -Recurse -Force
foreach ($scripts in 'painters', 'breaking') { Remove-Item -LiteralPath (Join-Path $root "files\rooms\$scripts") -Recurse -Force -ErrorAction SilentlyContinue }   # the scripts that painted the rooms stay at home
foreach ($words in 'HOW.md', 'BREAKING.md', 'example.js') { Remove-Item -LiteralPath (Join-Path $root "files\rooms\$words") -Force -ErrorAction SilentlyContinue }   # and so do the words for whoever builds one (nothing loads them)
# the town: themes and games as places you drift past
Copy-Item -LiteralPath (Join-Path $player 'town') -Destination (Join-Path $root 'files') -Recurse -Force
# The Last Round, the bar in Vesper: one switch in index.html (const LAST_ROUND) decides whether it is in this package
Remove-Item -Path (Join-Path $root 'files\games\NIGHT-OUT.md') -Force -ErrorAction SilentlyContinue
if ([IO.File]::ReadAllText((Join-Path $root 'files\index.html')).Contains('const LAST_ROUND = false;')) {
    $bar = @('games\night-*', 'games\storm-bar.js', 'games\thumbs\nightout.webp', 'town\bar-spots.js', 'town\foot.js', 'town\night-folk.js', 'town\station-spots.js', 'town\roam-bar.js', 'town\roam\bar*', 'town\roam\station*')
    foreach ($m in 'walnut', 'boards', 'leather', 'felt', 'tin', 'hexa', 'stucco') { $bar += "town\roam\$m.webp", "town\roam\$m-n.webp" }
    foreach ($p in 'cobb', 'duke', 'eddie', 'hank', 'kid', 'mae', 'marge', 'needles', 'reyes', 'rosa', 'sal') { $bar += "town\roam\people-$p-*" }
    foreach ($b in $bar) { Remove-Item -Path (Join-Path $root "files\$b") -Force -ErrorAction SilentlyContinue }
}
# Vesper's harbor: the same with const HARBOR
if ([IO.File]::ReadAllText((Join-Path $root 'files\index.html')).Contains('const HARBOR = false;')) {
    foreach ($h in 'city-harbor.json', 'city-b-harbor*', 'city-3*', 'city-4*', 'city-5*') { Remove-Item -Path (Join-Path $root "files\town\roam\$h") -Force -ErrorAction SilentlyContinue }
}
# Cora's recorded stories
if (Test-Path -LiteralPath (Join-Path $player 'cora')) { Copy-Item -LiteralPath (Join-Path $player 'cora') -Destination (Join-Path $root 'files') -Recurse -Force }
# the video editor (its tests stay at home)
Copy-Item -LiteralPath (Join-Path $player 'studio') -Destination (Join-Path $root 'files') -Recurse -Force
Remove-Item -LiteralPath (Join-Path $root 'files\studio\tests'), (Join-Path $root 'files\studio\HOW.md') -Recurse -Force -ErrorAction SilentlyContinue
# the painted scenes behind some sets
Copy-Item -LiteralPath (Join-Path $player 'scenes') -Destination (Join-Path $root 'files') -Recurse -Force
foreach ($f in 'install.ps1', 'build-exe.ps1', 'Loudbox.cs', 'Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll', 'WebView2Loader.dll') {
    Copy-Item -LiteralPath (Join-Path $share $f) -Destination (Join-Path $root 'files') -Force
}
Copy-Item -LiteralPath (Join-Path $share 'Install Loudbox.bat'), (Join-Path $share 'install.sh'), (Join-Path $share 'READ ME.txt') -Destination $root -Force

# A Mac or Linux can't run a script with Windows line endings, which git gives install.sh on this PC
$sh = Join-Path $root 'install.sh'
[IO.File]::WriteAllText($sh, [IO.File]::ReadAllText($sh).Replace("`r`n", "`n"))

# Written entry by entry with "/" in the paths: Compress-Archive on Windows PowerShell 5 uses "\",
# which a Mac's Archive Utility and Linux unzip don't read as folders.
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
Remove-Item -LiteralPath $zip -Force -ErrorAction SilentlyContinue
$out = [IO.Compression.ZipFile]::Open($zip, 'Create')
try {
    foreach ($file in Get-ChildItem -LiteralPath $root -Recurse -File) {
        $name = 'Loudbox/' + $file.FullName.Substring($root.Length + 1).Replace('\', '/')
        [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($out, $file.FullName, $name, 'Optimal') | Out-Null
    }
} finally { $out.Dispose() }
Remove-Item -LiteralPath $stage -Recurse -Force
$version = [regex]::Match((Get-Content -LiteralPath (Join-Path $player 'server.js') -Raw), 'const VERSION = "([\d.]+(?:-beta\.\d+)?)"').Groups[1].Value
$kb = [math]::Round((Get-Item -LiteralPath $zip).Length / 1KB)
Write-Host "Made $zip ($kb KB), version $version. The release's tag has to be v$version, or installed copies won't see it as new." -ForegroundColor Green
