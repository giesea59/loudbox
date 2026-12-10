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
foreach ($f in 'index.html', 'server.js', 'build-library.ps1', 'volume-keys.ps1', 'app-identity.ps1', 'loudbox.ico', 'icon.png', 'Update library.bat') {
    Copy-Item -LiteralPath (Join-Path $player $f) -Destination (Join-Path $root 'files') -Force
}
# the MilkDrop visualizer (Butterchurn, MIT) for the Acid Trip set
Copy-Item -LiteralPath (Join-Path $player 'vendor') -Destination (Join-Path $root 'files') -Recurse -Force
foreach ($f in 'install.ps1', 'build-exe.ps1', 'Loudbox.cs', 'Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll', 'WebView2Loader.dll') {
    Copy-Item -LiteralPath (Join-Path $share $f) -Destination (Join-Path $root 'files') -Force
}
Copy-Item -LiteralPath (Join-Path $share 'Install Loudbox.bat'), (Join-Path $share 'READ ME.txt') -Destination $root -Force

Compress-Archive -Path $root -DestinationPath $zip -Force
Remove-Item -LiteralPath $stage -Recurse -Force
$kb = [math]::Round((Get-Item -LiteralPath $zip).Length / 1KB)
Write-Host "Made $zip ($kb KB)." -ForegroundColor Green
