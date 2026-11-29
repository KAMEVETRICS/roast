param([Parameter(ValueFromRemainingArguments = $true)][string[]]$Names)
$ErrorActionPreference = 'Stop'

$root = Split-Path $PSScriptRoot -Parent
$edge = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
if (-not (Test-Path $edge)) { throw "Microsoft Edge not found at $edge" }
$ff = (Get-Command ffmpeg -ErrorAction Stop).Source
$tmp = Join-Path $env:TEMP 'uncle-art'
New-Item -ItemType Directory -Force $tmp | Out-Null
$profileDir = Join-Path $tmp 'edge-profile'

function Render-Svg([string]$svgPath, [string]$name, [string]$w, [string]$h) {
  $png = Join-Path $tmp "$name.png"
  if (Test-Path $png) { Remove-Item $png }
  $url = 'file:///' + ($svgPath -replace '\\', '/')
  $edgeArgs = @('--headless=new', '--disable-gpu', '--hide-scrollbars', "--user-data-dir=$profileDir",
    '--default-background-color=00000000', "--window-size=$w,$h", "--screenshot=$png", $url)
  $p = Start-Process -FilePath $edge -ArgumentList $edgeArgs -NoNewWindow -PassThru `
    -RedirectStandardError (Join-Path $tmp 'edge.err.log') -RedirectStandardOutput (Join-Path $tmp 'edge.out.log')
  if (-not $p.WaitForExit(60000)) { $p.Kill(); throw "Edge timed out rendering $name" }
  if (-not (Test-Path $png)) { throw "Edge did not render $name; see $tmp\edge.err.log" }
  $out = Join-Path $root "public\$name.webp"
  & $ff -hide_banner -loglevel error -y -i $png -c:v libwebp -quality 88 -pix_fmt yuva420p $out
  if ($LASTEXITCODE -ne 0) { throw "ffmpeg failed on $name" }
  "{0}: {1}x{2} -> public\{0}.webp ({3} KB), preview {4}" -f $name, $w, $h, [math]::Round((Get-Item $out).Length / 1KB), $png
}

foreach ($f in Get-ChildItem (Join-Path $root 'art') -Filter *.svg) {
  $svg = Get-Content $f.FullName -Raw
  if ($svg -notmatch '<svg[^>]*\swidth="(\d+)"[^>]*\sheight="(\d+)"') { throw "$($f.Name): <svg> needs width then height in pixels" }
  $w = $Matches[1]; $h = $Matches[2]

  $variants = @()
  if ($svg -match 'data-variants="([^"]+)"') {
    foreach ($spec in ($Matches[1] -split '\s*;\s*')) {
      $parts = $spec -split '\s+'
      $vars = @{}
      foreach ($kv in $parts[1..($parts.Length - 1)]) { $k, $v = $kv -split '=', 2; $vars[$k] = $v }
      $variants += [pscustomobject]@{ Name = $parts[0]; Vars = $vars }
    }
  } else {
    $variants += [pscustomobject]@{ Name = $f.BaseName; Vars = @{} }
  }

  foreach ($v in $variants) {
    if ($Names -and -not ($Names -contains $v.Name -or $Names -contains $f.BaseName)) { continue }
    $text = $svg
    foreach ($k in $v.Vars.Keys) { $text = $text.Replace("{{$k}}", $v.Vars[$k]) }
    if ($text -match '\{\{(\w+)\}\}') { throw "$($f.Name) variant $($v.Name): no value for {{$($Matches[1])}}" }
    $src = $f.FullName
    if ($v.Vars.Count -gt 0) {
      $src = Join-Path $tmp "$($v.Name).svg"
      [IO.File]::WriteAllText($src, $text)
    }
    Render-Svg $src $v.Name $w $h
  }
}
