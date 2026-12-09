<#
  Draws the Loudbox icon: five teal level bars, rising like a volume meter, on the player's
  night purple. Writes loudbox.ico (16–256 px, for shortcuts and the taskbar) and icon.png
  (the window's own icon) into the Player folder. Run it again after changing the drawing.
#>
param([string]$OutDir = (Split-Path $PSScriptRoot -Parent))
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

function New-Icon([int]$S) {
  $bmp = New-Object Drawing.Bitmap $S, $S
  $g = [Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'; $g.PixelOffsetMode = 'HighQuality'
  $g.Clear([Drawing.Color]::Transparent)
  function RoundRect([float]$x, [float]$y, [float]$w, [float]$h, [float]$r) {
    $p = New-Object Drawing.Drawing2D.GraphicsPath
    $d = [math]::Min($r * 2, [math]::Min($w, $h))
    $p.AddArc($x, $y, $d, $d, 180, 90); $p.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
    $p.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90); $p.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
    $p.CloseFigure(); return $p
  }
  # background: night purple, lighter at the top
  $m = [math]::Max(0.5, $S * 0.03)
  $bg = RoundRect $m $m ($S - 2 * $m) ($S - 2 * $m) ($S * 0.22)
  $grad = New-Object Drawing.Drawing2D.LinearGradientBrush ([Drawing.PointF]::new(0, 0)), ([Drawing.PointF]::new(0, $S)), ([Drawing.Color]::FromArgb(255, 0x34, 0x2C, 0x5E)), ([Drawing.Color]::FromArgb(255, 0x16, 0x13, 0x29))
  $g.FillPath($grad, $bg)
  # five bars, rising left to right; the tallest is warm, the loud part of the meter
  $heights = 0.26, 0.40, 0.54, 0.68, 0.80
  $n = $heights.Count
  $areaW = $S * 0.62; $left = ($S - $areaW) / 2; $bottom = $S * 0.80
  $gap = $areaW * 0.07; $bw = ($areaW - $gap * ($n - 1)) / $n
  for ($i = 0; $i -lt $n; $i++) {
    $h = $S * 0.62 * $heights[$i] / 0.80
    $x = $left + $i * ($bw + $gap)
    $col = if ($i -eq $n - 1) { [Drawing.Color]::FromArgb(255, 0xFF, 0xB3, 0x47) } else { [Drawing.Color]::FromArgb(255, 0x86, 0xE3, 0xD6) }
    $bar = RoundRect $x ($bottom - $h) $bw $h ([math]::Max(1, $bw * 0.35))
    $g.FillPath((New-Object Drawing.SolidBrush $col), $bar)
  }
  $g.Dispose()
  return $bmp
}

$sizes = 16, 20, 24, 32, 40, 48, 64, 128, 256
$pngs = foreach ($s in $sizes) { $b = New-Icon $s; $ms = New-Object IO.MemoryStream; $b.Save($ms, [Drawing.Imaging.ImageFormat]::Png); $b.Dispose(); , $ms.ToArray() }

# .ico with PNG entries (Windows Vista and later read these)
$ico = New-Object IO.MemoryStream
$w = New-Object IO.BinaryWriter $ico
$w.Write([uint16]0); $w.Write([uint16]1); $w.Write([uint16]$sizes.Count)
$offset = 6 + 16 * $sizes.Count
for ($i = 0; $i -lt $sizes.Count; $i++) {
  $s = $sizes[$i]; $len = $pngs[$i].Length
  $w.Write([byte]($s % 256)); $w.Write([byte]($s % 256)); $w.Write([byte]0); $w.Write([byte]0)
  $w.Write([uint16]1); $w.Write([uint16]32); $w.Write([uint32]$len); $w.Write([uint32]$offset)
  $offset += $len
}
foreach ($p in $pngs) { $w.Write($p) }
$w.Flush()
[IO.File]::WriteAllBytes((Join-Path $OutDir 'loudbox.ico'), $ico.ToArray())
[IO.File]::WriteAllBytes((Join-Path $OutDir 'icon.png'), $pngs[$sizes.IndexOf(256)])
Write-Host "Wrote loudbox.ico and icon.png to $OutDir"
