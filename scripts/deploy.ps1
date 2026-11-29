param(
  [string]$Org = $env:SPRITE_ORG,
  [string]$Sprite = 'uncle'
)
$ErrorActionPreference = 'Stop'
if (-not $Org) { throw 'Pass -Org <your Sprites organization> or set $env:SPRITE_ORG' }
$root = Split-Path $PSScriptRoot -Parent
$tmp = Join-Path $env:TEMP 'roast-deploy'
New-Item -ItemType Directory -Force $tmp | Out-Null
$tgz = Join-Path $tmp 'roast.tgz'

git -C $root archive --format=tar.gz -o $tgz HEAD
if ($LASTEXITCODE -ne 0) { throw 'git archive failed' }
$commit = git -C $root rev-parse --short HEAD
$wslTgz = '/mnt/' + $tgz.Substring(0, 1).ToLower() + ($tgz.Substring(2) -replace '\\', '/')

$remote = 'rm -rf /home/sprite/roast.new && mkdir -p /home/sprite/roast.new && tar -xzf /home/sprite/roast.tgz -C /home/sprite/roast.new' +
  ' && chmod +x /home/sprite/roast.new/scripts/start-sprite.sh && rm -rf /home/sprite/roast.old' +
  ' && (mv /home/sprite/roast /home/sprite/roast.old 2>/dev/null; true) && mv /home/sprite/roast.new /home/sprite/roast' +
  ' && sprite-env services restart web && sleep 2 && curl -sf localhost:8080/healthz'
wsl.exe -d Ubuntu -- bash -lc "~/.local/bin/sprite exec --no-stdin -o $Org -s $Sprite --file '${wslTgz}:/home/sprite/roast.tgz' -- sh -c '$remote'"
if ($LASTEXITCODE -ne 0) { throw "deploy of $commit failed" }
"deployed $commit to the $Sprite Sprite"
