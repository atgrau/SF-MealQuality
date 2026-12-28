# Renders poster.html with Chrome: images\*.png and docs\img\*.jpg
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$tmp = Join-Path $env:TEMP 'mealquality_render'
New-Item -ItemType Directory -Force $tmp | Out-Null
$url = 'file:///' + ("$PSScriptRoot\poster.html" -replace '\\', '/' -replace ' ', '%20')
$jpg = [Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object MimeType -eq 'image/jpeg'
$opt = New-Object Drawing.Imaging.EncoderParameters 1
$opt.Param[0] = New-Object Drawing.Imaging.EncoderParameter ([Drawing.Imaging.Encoder]::Quality), 90L
$jobs = @(@{ n = 'thumbnail'; q = 'l=en&t=1'; h = 1024 }) + ('en', 'es', 'fr', 'de', 'it' | ForEach-Object { @{ n = "title_$_"; q = "l=$_"; h = 674 } })
foreach ($j in $jobs) {
  $png = "$tmp\$($j.n).png"
  $a = "--headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --user-data-dir=`"$tmp\profile`" --window-size=1536,$($j.h) --screenshot=`"$png`" `"$url`?$($j.q)`""
  Start-Process $chrome $a -Wait
  $img = [Drawing.Image]::FromFile($png)
  $img.Save("$PSScriptRoot\..\docs\img\$($j.n).jpg", $jpg, $opt)
  $img.Dispose()
}
Copy-Item "$tmp\thumbnail.png" "$PSScriptRoot\thumbnail_1.0.png" -Force
Copy-Item "$tmp\title_en.png" "$PSScriptRoot\title_1.0.png" -Force
Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
