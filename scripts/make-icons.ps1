Add-Type -AssemblyName System.Drawing

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$out = Join-Path $root 'public'
New-Item -ItemType Directory -Force -Path $out | Out-Null

function New-Icon {
  param([int]$Size, [string]$Name, [double]$ArtScale = 1.0)

  $bmp = New-Object System.Drawing.Bitmap($Size, $Size)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.Clear([System.Drawing.Color]::Transparent)

  $S = [double]$Size
  $pad = $S * (1 - $ArtScale) / 2
  $inner = $S * $ArtScale
  $off = $pad

  function Pt([double]$x, [double]$y) {
    return New-Object System.Drawing.PointF([float]($off + $x * $inner), [float]($off + $y * $inner))
  }
  function Rect([double]$x, [double]$y, [double]$w, [double]$h) {
    return New-Object System.Drawing.RectangleF([float]($off + $x * $inner), [float]($off + $y * $inner), [float]($w * $inner), [float]($h * $inner))
  }
  function Col([string]$hex, [int]$alpha = 255) {
    $c = [System.Drawing.ColorTranslator]::FromHtml($hex)
    return [System.Drawing.Color]::FromArgb($alpha, $c.R, $c.G, $c.B)
  }

  # background
  $bgRect = Rect 0 0 1 1
  $bg1 = Col '#8b4930'
  $bg2 = Col '#5a2a1a'
  $bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($bgRect, $bg1, $bg2, 55.0)
  $g.FillRectangle($bgBrush, $bgRect)

  # soft glow
  $glow = New-Object System.Drawing.Drawing2D.GraphicsPath
  $glow.AddEllipse((Rect 0.02 0.02 0.96 0.72))
  $glowBrush = New-Object System.Drawing.Drawing2D.PathGradientBrush($glow)
  $glowBrush.CenterColor = Col '#ffffff' 26
  $glowBrush.SurroundColors = @((Col '#ffffff' 0))
  $g.FillPath($glowBrush, $glow)

  # plate
  $plate = New-Object System.Drawing.SolidBrush(Col '#f7e3cd' 235)
  $g.FillEllipse($plate, (Rect 0.16 0.735 0.68 0.10))

  # cup
  $cup = New-Object System.Drawing.Drawing2D.GraphicsPath
  $cup.AddPolygon(@((Pt 0.315 0.53), (Pt 0.685 0.53), (Pt 0.625 0.765), (Pt 0.375 0.765)))
  $cupBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush((Rect 0.3 0.5 0.4 0.3), (Col '#f6d9a6'), (Col '#d9a75f'), 90.0)
  $g.FillPath($cupBrush, $cup)

  # cup rim
  $g.FillRectangle((New-Object System.Drawing.SolidBrush(Col '#f9e4bd')), (Rect 0.30 0.505 0.40 0.045))

  # cup stripes
  $stripePen = New-Object System.Drawing.Pen((Col '#c08b45' 150), [float]([Math]::Max(1, $S * 0.012)))
  for ($i = 0; $i -lt 3; $i++) {
    $x1 = 0.395 + $i * 0.105
    $x2 = 0.372 + $i * 0.105
    $g.DrawLine($stripePen, (Pt $x1 0.57), (Pt $x2 0.745))
  }

  # frosting cloud
  $frost = New-Object System.Drawing.SolidBrush(Col '#fff4e4')
  $g.FillEllipse($frost, (Rect 0.275 0.455 0.24 0.15))
  $g.FillEllipse($frost, (Rect 0.39 0.40 0.245 0.19))
  $g.FillEllipse($frost, (Rect 0.50 0.455 0.24 0.15))
  $g.FillRectangle($frost, (Rect 0.285 0.505 0.435 0.055))

  # frosting shading
  $shade = New-Object System.Drawing.SolidBrush(Col '#f3ddc4' 200)
  $g.FillEllipse($shade, (Rect 0.30 0.53 0.42 0.045))

  # sprinkles
  $colors = @('#c2342b', '#7c3f2c', '#e0a33c', '#2f7a55')
  $dotR = 0.016
  $dots = @(
    @(0.335, 0.485), @(0.395, 0.445), @(0.455, 0.51), @(0.505, 0.435),
    @(0.565, 0.50), @(0.615, 0.44), @(0.655, 0.495), @(0.425, 0.535), @(0.545, 0.545)
  )
  for ($i = 0; $i -lt $dots.Count; $i++) {
    $c = Col $colors[$i % $colors.Count]
    $b = New-Object System.Drawing.SolidBrush($c)
    $g.FillEllipse($b, (Rect ($dots[$i][0] - $dotR) ($dots[$i][1] - $dotR) ($dotR * 2) ($dotR * 2)))
  }

  # cherry
  $cherry = New-Object System.Drawing.Drawing2D.LinearGradientBrush((Rect 0.455 0.275 0.09 0.09), (Col '#d94a3d'), (Col '#8f1d16'), 45.0)
  $g.FillEllipse($cherry, (Rect 0.455 0.275 0.09 0.09))
  $stemPen = New-Object System.Drawing.Pen((Col '#5a2a1a'), [float]([Math]::Max(1.5, $S * 0.012)))
  $stemPen.StartCap = 'Round'
  $stemPen.EndCap = 'Round'
  $g.DrawArc($stemPen, (Rect 0.50 0.20 0.07 0.08), 200, 110)

  # subtle vignette ring
  $edgePen = New-Object System.Drawing.Pen((Col '#000000' 28), [float]([Math]::Max(1, $S * 0.012)))
  $g.DrawRectangle($edgePen, 0, 0, $Size - 1, $Size - 1)

  $path = Join-Path $out $Name
  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose()
  $bmp.Dispose()
  Write-Output "wrote $path"
}

New-Icon -Size 192 -Name 'pwa-192x192.png'
New-Icon -Size 512 -Name 'pwa-512x512.png'
New-Icon -Size 512 -Name 'maskable-512x512.png' -ArtScale 0.82
New-Icon -Size 180 -Name 'apple-touch-icon.png'

