# Verify the published table before drawing this story graphic.
param([Parameter(Mandatory=$true)][string]$HubRoot)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$story='20261225-fx-dollar-won'
$article=Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $HubRoot "articles/$story/index.html")
$rowPattern='<th scope="row"[^>]*>([^<>]+)</th><td[^>]*>([+−]\d+\.\d{2}%)</td>'
$rows=[regex]::Matches($article,$rowPattern)
$expected=[ordered]@{'한국 원화'='+7.23%';'중국 위안화'='+4.39%';'일본 엔화'='−3.39%';'대만달러'='−5.48%'}
if ($rows.Count -ne $expected.Count) {throw 'Check public table size'}
foreach ($key in @('2025년 12월 31일 대비 2026년 12월 24일','한국은행 ECOS 731Y001','서울 외환시장 주간 종가 기준 원화 +7.8%')) {
    if (-not $article.Contains($key)) {throw ('Source mismatch '+$key)}
}
$png=Join-Path $HubRoot "articles/$story/preview.png"
$bmp=[Drawing.Bitmap]::new(1600,900)
$g=[Drawing.Graphics]::FromImage($bmp)
$g.TextRenderingHint=[Drawing.Text.TextRenderingHint]::AntiAliasGridFit
function New-Ink([string]$hex){[Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml($hex))}
$paper=New-Ink '#FAF9F6'
$navy=New-Ink '#062433'
$copper=New-Ink '#8A4B1C'
$accent=New-Ink '#F2C4A0'
$slate=New-Ink '#53626A'
$grid=New-Ink '#DADFE0'
function Write-FxLabel([string]$msg,[double]$x,[double]$y,[int]$size,$pen,[string]$anchor='left',[bool]$bold=$false,[string]$face='Malgun Gothic'){
    $style=if($bold){[Drawing.FontStyle]::Bold}else{[Drawing.FontStyle]::Regular}
    $font=[Drawing.Font]::new($face,$size,$style,[Drawing.GraphicsUnit]::Pixel)
    $width=$g.MeasureString($msg,$font).Width
    if ($anchor -eq 'right') {$x-=$width}
    if ($anchor -eq 'center') {$x-=$width/2}
    if ($x -lt 35 -or ($x+$width) -gt 1565) {throw ('Out of bounds '+$msg)}
    if ($size -eq 48) {$g.FillRectangle($paper,[float]$x,[float]$y,[float]$width,68.0)}
    $g.DrawString($msg,$font,$pen,[float]$x,[float]$y)
    $font.Dispose()
}
$g.Clear($paper.Color)
$g.FillRectangle($navy,0,0,1600,215)
Write-FxLabel '아시아 4개 통화의 달러 대비 가치 변화' 66 27 69 $paper 'left' $true
Write-FxLabel '2025년 12월 31일 대비 2026년 12월 24일   ·   한국은행 매매기준율' 71 132 35 $accent
$zero=886
$scale=61
foreach ($tick in -8,-4,0,4,8){
    $x=$zero+$tick*$scale
    if ($tick -eq 0) {$g.FillRectangle($slate,($x-2),294,4,427)}
    else {$g.FillRectangle($grid,($x-1),294,2,427)}
    $label=if($tick -gt 0){"+$tick%"}elseif($tick -lt 0){'−'+[math]::Abs($tick)+'%'}else{'0%'}
    Write-FxLabel $label $x 235 32 $slate 'center' $false 'Segoe UI'
}
for ($i=0;$i -lt $rows.Count;$i++) {
    $country=$rows[$i].Groups[1].Value
    $pct=$rows[$i].Groups[2].Value
    if ($country -ne @($expected.Keys)[$i] -or $pct -ne $expected[$country]) {throw 'Table values changed'}
    $value=[double]::Parse($pct.TrimEnd('%').Replace('−','-'),[Globalization.CultureInfo]::InvariantCulture)
    $width=[int][Math]::Round($scale*[Math]::Abs($value))
    $mid=347+107*$i
    $left=if($value -lt 0){$zero-$width}else{$zero}
    $ink=if($value -lt 0){$navy}else{$copper}
    $g.FillRectangle($ink,$left,($mid-28),$width,56)
    Write-FxLabel $country 67 ($mid-33) 45 $navy 'left' $true
    if ($value -gt 0) {Write-FxLabel $pct ($zero+$width+10) ($mid-34) 48 $ink 'left' $true 'Segoe UI'}
    else {Write-FxLabel $pct ($left-10) ($mid-34) 48 $ink 'right' $true 'Segoe UI'}
    Write-Output "$country $pct ($width px)"
}
$g.FillRectangle($grid,75,753,1450,2)
Write-FxLabel '서울 외환시장 주간 종가로 계산한 같은 기간의 원화 상승률은 7.8%입니다.' 72 770 31 $navy
Write-FxLabel '자료   한국은행 ECOS 731Y001  ·  FX워치 DATA TRACE' 72 830 29 $slate
Write-FxLabel 'databrew  /  STORIES' 1531 829 30 $navy 'right' $true 'Segoe UI'
$bmp.Save($png,[Drawing.Imaging.ImageFormat]::Png)
$g.Dispose()
$bmp.Dispose()
foreach ($ink in @($paper,$navy,$copper,$accent,$slate,$grid)) {$ink.Dispose()}
$check=[Drawing.Bitmap]::new($png)
if($check.Width -ne 1600 -or $check.Height -ne 900){throw 'Dimensions'}
$check.Dispose()
Write-Output $png
