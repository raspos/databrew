# Verify the published table before drawing this story graphic.
param([Parameter(Mandatory=$true)][string]$HubRoot)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$story='20261224-road-to-50k-defense'
$article=Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $HubRoot "articles/$story/index.html")
$table=[regex]::Match($article,'(?s)<table aria-label="국민소득 5만 달러 달성 이후 하락한 국가들".*?</table>').Value
$rows=[regex]::Matches($table,'<th scope="row"[^>]*>([^<>]+)</th><td[^>]*>(\d{4})년</td><td[^>]*>([\d,]+) \((\d{4})\)</td>')
$expected=@('일본:2011:35,854:2024','아일랜드:2007:39,955:2012','스위스:1995:41,631:2001','캐나다:2011:41,797:2016','네덜란드:2007:45,139:2015','독일:2018:48,599:2020','호주:2010:49,121:2016')
if ($rows.Count -ne $expected.Count) {throw 'Check public table size'}
foreach ($key in @('기본 비교국 14개국','11개국 중 7개국','자료: 세계은행 WDI','시장환율 기준. 최초 도달 이후 2025년까지')) {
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
function Write-GniLabel([string]$msg,[double]$x,[double]$y,[int]$size,$pen,[string]$anchor='left',[bool]$bold=$false,[string]$face='Malgun Gothic'){
    $style=if($bold){[Drawing.FontStyle]::Bold}else{[Drawing.FontStyle]::Regular}
    $font=[Drawing.Font]::new($face,$size,$style,[Drawing.GraphicsUnit]::Pixel)
    $width=$g.MeasureString($msg,$font).Width
    if ($anchor -eq 'right') {$x-=$width}
    if ($anchor -eq 'center') {$x-=$width/2}
    if ($x -lt 35 -or ($x+$width) -gt 1565) {throw ('Out of bounds '+$msg)}
    $g.DrawString($msg,$font,$pen,[float]$x,[float]$y)
    $font.Dispose()
}
$g.Clear($paper.Color)
$g.FillRectangle($navy,0,0,1600,206)
Write-GniLabel '5만 달러를 넘고 다시 밑돈 7개국' 66 23 69 $paper 'left' $true
Write-GniLabel '1인당 명목 국민총소득(GNI)   ·   첫 돌파 이후 2025년까지의 최저치' 71 126 35 $accent
Write-GniLabel '국가' 69 229 31 $slate
Write-GniLabel '첫 돌파' 383 229 31 $slate 'center'
Write-GniLabel '0' 486 229 31 $slate 'center' $false 'Segoe UI'
Write-GniLabel '5만 달러' 1120 229 31 $slate 'center'
Write-GniLabel '최저액' 1324 229 31 $slate 'right'
Write-GniLabel '해당 연도' 1529 229 31 $slate 'right'
$g.FillRectangle($grid,75,282,1450,2)
$g.FillRectangle($slate,1118,282,3,462)
for ($i=0;$i -lt $rows.Count;$i++) {
    $v=$rows[$i].Groups
    $text=@($v[1].Value,$v[2].Value,$v[3].Value,$v[4].Value) -join ':'
    if ($text -ne $expected[$i]){throw 'Public table value mismatch'}
    $value=[int]$v[3].Value.Replace(',','')
    if($value -ge 50000 -or [int]$v[2].Value -ge [int]$v[4].Value){throw 'Invalid threshold or year'}
    $width=[int][Math]::Round(634*$value/50000)
    $mid=317+66*$i
    $ink=if($i -eq 0){$copper}else{$navy}
    $g.FillRectangle($grid,486,($mid-16),632,32)
    $g.FillRectangle($ink,486,($mid-16),$width,32)
    Write-GniLabel $v[1].Value 68 ($mid-27) 38 $ink 'left' $true
    Write-GniLabel $v[2].Value 383 ($mid-24) 34 $slate 'center' $false 'Segoe UI'
    Write-GniLabel ($v[3].Value+'달러') 1327 ($mid-25) 35 $ink 'right' $true
    Write-GniLabel $v[4].Value 1530 ($mid-25) 36 $ink 'right' $false 'Segoe UI'
    Write-Output "$text ($width px)"
}
$g.FillRectangle($grid,75,744,1450,2)
Write-GniLabel '비교 대상 14개국 중 11개국이 5만 달러를 넘었고, 이 중 7개국이 이후 다시 밑돌았습니다.' 72 765 31 $navy
Write-GniLabel '자료   세계은행 WDI  ·  ROAD TO $50K  ·  시장환율 기준, 미 달러' 72 826 29 $slate
Write-GniLabel 'databrew  /  STORIES' 1531 825 30 $navy 'right' $true 'Segoe UI'
$bmp.Save($png,[Drawing.Imaging.ImageFormat]::Png)
$g.Dispose()
$bmp.Dispose()
foreach ($ink in @($paper,$navy,$copper,$accent,$slate,$grid)) {$ink.Dispose()}
$check=[Drawing.Bitmap]::new($png)
if($check.Width -ne 1600 -or $check.Height -ne 900){throw 'Dimensions'}
$check.Dispose()
Write-Output $png
