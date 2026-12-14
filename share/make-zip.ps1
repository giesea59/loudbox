<#
  Makes "Loudbox.zip" in Downloads: the player and its installer, without your songs,
  library, covers, likes or settings. "Make shareable zip.bat" runs this.
#>
$ErrorActionPreference = 'Stop'
$share  = $PSScriptRoot
$player = Split-Path $share -Parent
$downloads = (New-Object -ComObject Shell.Application).NameSpace('shell:Downloads').Self.Path
$zip    = Join-Path $downloads 'Loudbox.zip'
$stage  = Join-Path ([IO.Path]::GetTempPath()) 'music-player-share'
$root   = Join-Path $stage 'Loudbox'

Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force (Join-Path $root 'files') | Out-Null
foreach ($f in 'index.html', 'server.js', 'build-library.ps1', 'scan-library.js', 'volume-keys.ps1', 'app-identity.ps1', 'loudbox.ico', 'icon.png', 'Update library.bat') {
    Copy-Item -LiteralPath (Join-Path $player $f) -Destination (Join-Path $root 'files') -Force
}
# the MilkDrop visualizer (Butterchurn, MIT) for the Acid Trip set
Copy-Item -LiteralPath (Join-Path $player 'vendor') -Destination (Join-Path $root 'files') -Recurse -Force
# the painted scenes behind some sets
Copy-Item -LiteralPath (Join-Path $player 'scenes') -Destination (Join-Path $root 'files') -Recurse -Force
foreach ($f in 'install.ps1', 'build-exe.ps1', 'Loudbox.cs', 'Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll', 'WebView2Loader.dll') {
    Copy-Item -LiteralPath (Join-Path $share $f) -Destination (Join-Path $root 'files') -Force
}
Copy-Item -LiteralPath (Join-Path $share 'Install Loudbox.bat'), (Join-Path $share 'install.sh'), (Join-Path $share 'READ ME.txt') -Destination $root -Force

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
$kb = [math]::Round((Get-Item -LiteralPath $zip).Length / 1KB)
Write-Host "Made $zip ($kb KB)." -ForegroundColor Green
