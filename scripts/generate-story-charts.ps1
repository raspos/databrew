# Windows PowerShell 5 or later. All graphics are drawn from story facts.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$charts = Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot 'story-charts.json') | ConvertFrom-Json
function New-ChartBrush([string] $hex) { return [System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml($hex)) }
$paper = New-ChartBrush '#FAF9F6'
$slate = New-ChartBrush '#53626A'
$navy = New-ChartBrush '#062433'
$copper = New-ChartBrush '#8A4B1C'
$accent = New-ChartBrush '#F2C4A0'
$line = New-ChartBrush '#DADFE0'
function Write-ChartLabel ($msg,$x,$y,$size,$ink,$right=$false,$strong=$false,$limit=1440){
  $weight = if ($strong) {[Drawing.FontStyle]::Bold} else {[Drawing.FontStyle]::Regular}
  $font = [Drawing.Font]::new('Malgun Gothic',[float] $size,$weight,[Drawing.GraphicsUnit]::Pixel)
  $width = $canvas.MeasureString([string] $msg,$font).Width
  if ($width -gt $limit) {throw "Label too long $msg"}
  if ($right) {$x -= $width}
  $canvas.DrawString([string] $msg,$font,$ink,[float] $x,[float] $y)
  $font.Dispose()
}
foreach ($item in $charts.PSObject.Properties) {
  $id = $item.Name
  if ($id -eq "20261225-fx-dollar-won") { & (Join-Path $PSScriptRoot "fx-20261225-preview.ps1") -HubRoot (Split-Path $PSScriptRoot -Parent); continue }
  if ($id -eq "20261224-road-to-50k-defense") { & (Join-Path $PSScriptRoot "road-20261224-preview.ps1") -HubRoot (Split-Path $PSScriptRoot -Parent); continue }
  if ($id -notmatch '^\d{8}-[a-z0-9-]+$') {throw "Invalid ID"}
  $chart = $item.Value
  $image = [Drawing.Bitmap]::new(1600,900)
  $canvas = [Drawing.Graphics]::FromImage($image)
  $canvas.TextRenderingHint = [Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  $canvas.Clear($paper.Color)
  $canvas.FillRectangle($navy,0,0,1600,228)
  Write-ChartLabel $chart[0] 72 36 68 $paper $false $true
  Write-ChartLabel $chart[1] 78 144 34 $accent
  $rows = @($chart[3].PSObject.Properties)
  $labels = $rows[0].Value -is [string]
  if (!$labels) {
    $max = ($rows | ForEach-Object {[math]::Abs([double] $_.Value)} | Measure-Object -Maximum).Maximum
  }
  $stride = [int] (532/$rows.Length)
  $i=0
  foreach ($row in $rows) {
    $y = [int] (248 + $stride * ($i + 0.5))
    Write-ChartLabel $row.Name 76 ($y - 31) 42 $navy $false $true 340
    if ($labels) {
      if ($i -gt 0) {$canvas.FillRectangle($line,418,($y - $stride),4,$stride)}
      $canvas.FillEllipse($copper,405,($y-15),30,30)
      Write-ChartLabel $row.Value 500 ($y - 34) 48 $navy $false $true
    } else {
      $len = [int] (820 * [math]::Abs([double] $row.Value) / $max)
      $left = if ($row.Value -lt 0) {1240-$len} else {420}
      $color = if ($len -eq 820) {$copper} else {$navy}
      $height = [Math]::Min([int] ($stride * 0.51),92)
      $canvas.FillRectangle($color,$left,([int]($y - $height/2)),$len,$height)
      Write-ChartLabel ([string] $row.Value + $chart[2]) 1526 ($y - 34) 46 $color $true $true 270
    }
    $i++
  }
  $canvas.FillRectangle($line,80,798,1440,2)
  Write-ChartLabel 'databrew  /  STORIES' 77 817 32 $navy $false $true
  Write-ChartLabel ($id.Substring(0,4)+'.'+$id.Substring(4,2)+'.'+$id.Substring(6,2)) 1526 817 32 $slate $true
  $image.Save((Join-Path $PSScriptRoot "../articles/$id/preview.png"),[Drawing.Imaging.ImageFormat]::Png)
  $canvas.Dispose()
  $image.Dispose()
}
Write-Output "Generated $(@($charts.PSObject.Properties).Count) previews"
