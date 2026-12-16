<#
  Compiles Loudbox.exe from Loudbox.cs with the C# compiler that comes with Windows
  (.NET Framework 4.8), next to the WebView2 DLLs from Microsoft's WebView2 SDK.
    -Source <folder>  where Loudbox.cs, loudbox.ico and the three WebView2 DLLs are
    -Out <folder>     where Loudbox.exe goes (the DLLs are copied there too)
#>
param([string]$Source = $PSScriptRoot, [string]$Out = (Split-Path $PSScriptRoot -Parent))
$ErrorActionPreference = 'Stop'
$fw = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$csc = Join-Path $fw 'csc.exe'
# Windows' own API descriptions, for the media controls
$winmd = Join-Path $env:WINDIR 'System32\WinMetadata'
if (-not (Test-Path $csc)) { throw "Windows' C# compiler wasn't found ($csc)." }
$dlls = 'Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll', 'WebView2Loader.dll'
foreach ($d in $dlls) {
  $from = Join-Path $Source $d
  if (-not (Test-Path $from)) { throw "$d is missing from $Source." }
  # the same file is left alone: an open Loudbox holds on to it
  $to = Join-Path $Out $d
  if ((Test-Path $to) -and (Get-FileHash $from).Hash -eq (Get-FileHash $to).Hash) { continue }
  Copy-Item -LiteralPath $from -Destination $Out -Force
}
$icon = Join-Path $Source 'loudbox.ico'
if (-not (Test-Path $icon)) { $icon = Join-Path $Out 'loudbox.ico' }
$exe = Join-Path $Out 'Loudbox.exe'
$tmp = "$exe.new"
$output = & $csc /nologo /target:winexe /platform:x64 /optimize+ "/out:$tmp" "/win32icon:$icon" `
  "/r:$(Join-Path $Out 'Microsoft.Web.WebView2.Core.dll')" "/r:$(Join-Path $Out 'Microsoft.Web.WebView2.WinForms.dll')" `
  /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Web.Extensions.dll `
  "/r:$fw\System.Runtime.dll" "/r:$fw\System.Runtime.WindowsRuntime.dll" "/r:$fw\System.Runtime.InteropServices.WindowsRuntime.dll" `
  "/r:$winmd\Windows.Foundation.winmd" "/r:$winmd\Windows.Media.winmd" "/r:$winmd\Windows.Storage.winmd" `
  (Join-Path $Source 'Loudbox.cs') 2>&1
if ($LASTEXITCODE -ne 0) { Remove-Item $tmp -ErrorAction SilentlyContinue; throw "Loudbox.exe didn't build:`n$($output -join "`n")" }
# replacing a running Loudbox.exe fails; moving it aside works
if (Test-Path $exe) {
  $old = "$exe.old"; Remove-Item $old -ErrorAction SilentlyContinue
  try { Remove-Item $exe -ErrorAction Stop } catch { Move-Item $exe $old -Force }
}
Move-Item $tmp $exe
Write-Host "Built $exe"
