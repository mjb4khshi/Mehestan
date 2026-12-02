Add-Type -AssemblyName PresentationCore
Add-Type -AssemblyName PresentationFramework
Add-Type -AssemblyName WindowsBase

$resDir = Join-Path $PSScriptRoot "..\android\app\src\main\res"

# Exact crescent vector path from public/mehestan-icon.svg (viewBox 0 0 403 403)
$moonPathData = "M249.915,219.637A142.574,142.574,0,0,1,9.144,229.3a10.687,10.687,0,0,1,5.2-16.123c53.684-19.214,82.435-41.48,99.12-73.329,17.565-33.528,22.1-70.255,9.816-120.6A10.687,10.687,0,0,1,134.236,6.046,142.566,142.566,0,0,1,249.915,219.637Z"
$moonGeometry = [System.Windows.Media.Geometry]::Parse($moonPathData)

$icons = @(
    @{ id = "default";   bg = "#FFFFFF"; crescent = "#0066A4" },
    @{ id = "dark";      bg = "#121212"; crescent = "#10B981" },
    @{ id = "sapphire";  bg = "#0A192F"; crescent = "#38BDF8" },
    @{ id = "cyberpunk"; bg = "#08090D"; crescent = "#00F0FF" },
    @{ id = "gold";      bg = "#18181B"; crescent = "#F59E0B" },
    @{ id = "crimson";   bg = "#1A0A0E"; crescent = "#F43F5E" },
    @{ id = "violet";    bg = "#130924"; crescent = "#C084FC" },
    @{ id = "sunset";    bg = "#1F100A"; crescent = "#FB923C" },
    @{ id = "matcha";    bg = "#F2F9F2"; crescent = "#15803D" },
    @{ id = "rose";      bg = "#FFF1F4"; crescent = "#E11D48" },
    @{ id = "nordic";    bg = "#F0F9FF"; crescent = "#0284C7" },
    @{ id = "stealth";   bg = "#0F172A"; crescent = "#E2E8F0" },
    @{ id = "batman";    bg = "#000000"; crescent = "#FFE600" },
    @{ id = "gta6";      bg = "#5468FF"; crescent = "#FFFFFF"; gradient = $true }
)

$densities = @(
    @{ dir = "mipmap-mdpi";    size = 48 },
    @{ dir = "mipmap-hdpi";    size = 72 },
    @{ dir = "mipmap-xhdpi";   size = 96 },
    @{ dir = "mipmap-xxhdpi";  size = 144 },
    @{ dir = "mipmap-xxxhdpi"; size = 192 }
)

function ConvertFrom-Hex([string]$hex) {
    return [System.Windows.Media.ColorConverter]::ConvertFromString($hex)
}

function Draw-LauncherIcon([string]$outPath, [int]$size, $iconSpec, [bool]$isRound) {
    $visual = New-Object System.Windows.Media.DrawingVisual
    $dc = $visual.RenderOpen()

    $scale = $size / 403.0
    $dc.PushTransform((New-Object System.Windows.Media.ScaleTransform($scale, $scale)))

    # Background shape (rounded rect rx=103 or circle for _round)
    $bgRect = New-Object System.Windows.Rect(0, 0, 403, 403)
    if ($isRound) {
        $bgGeom = New-Object System.Windows.Media.EllipseGeometry($bgRect)
    } else {
        $bgGeom = New-Object System.Windows.Media.RectangleGeometry($bgRect, 103, 103)
    }

    if ($iconSpec.gradient) {
        $stops = New-Object System.Windows.Media.GradientStopCollection
        $stops.Add((New-Object System.Windows.Media.GradientStop((ConvertFrom-Hex "#5468FF"), 0.0)))
        $stops.Add((New-Object System.Windows.Media.GradientStop((ConvertFrom-Hex "#FF2E97"), 0.52)))
        $stops.Add((New-Object System.Windows.Media.GradientStop((ConvertFrom-Hex "#FF9636"), 0.86)))
        $stops.Add((New-Object System.Windows.Media.GradientStop((ConvertFrom-Hex "#FFC23C"), 1.0)))
        $bgBrush = New-Object System.Windows.Media.LinearGradientBrush($stops, (New-Object System.Windows.Point(0, 0)), (New-Object System.Windows.Point(1, 1)))
    } else {
        $bgBrush = New-Object System.Windows.Media.SolidColorBrush((ConvertFrom-Hex $iconSpec.bg))
    }

    $dc.DrawGeometry($bgBrush, $null, $bgGeom)

    # Exact translate(63.357, 52.526) from mehestan-icon.svg
    $dc.PushTransform((New-Object System.Windows.Media.TranslateTransform(63.357, 52.526)))
    $cBrush = New-Object System.Windows.Media.SolidColorBrush((ConvertFrom-Hex $iconSpec.crescent))
    $dc.DrawGeometry($cBrush, $null, $moonGeometry)
    $dc.Pop()

    $dc.Pop()
    $dc.Close()

    $rtb = New-Object System.Windows.Media.Imaging.RenderTargetBitmap($size, $size, 96, 96, [System.Windows.Media.PixelFormats]::Pbgra32)
    $rtb.Render($visual)

    $encoder = New-Object System.Windows.Media.Imaging.PngBitmapEncoder
    $encoder.Frames.Add([System.Windows.Media.Imaging.BitmapFrame]::Create($rtb))

    $fs = [System.IO.File]::Open($outPath, [System.IO.FileMode]::Create)
    try {
        $encoder.Save($fs)
    } finally {
        $fs.Dispose()
    }
}

foreach ($d in $densities) {
    $dirPath = Join-Path $resDir $d.dir
    if (-not (Test-Path $dirPath)) { New-Item -ItemType Directory -Path $dirPath -Force | Out-Null }
    foreach ($ic in $icons) {
        $sqPath = Join-Path $dirPath ("ic_launcher_" + $ic.id + ".png")
        $rdPath = Join-Path $dirPath ("ic_launcher_" + $ic.id + "_round.png")
        Draw-LauncherIcon $sqPath $d.size $ic $false
        Draw-LauncherIcon $rdPath $d.size $ic $true
    }
}

Write-Host "Generated $(14 * 2 * $densities.Count) exact SVG-vector launcher icons in $resDir"
