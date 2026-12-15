# Bazaning zaxira nusxasi: data\zaxira\app-YYYYMMDD-HHMM.db  (hech narsa o'chirilmaydi)
# Ishlatish: powershell -ExecutionPolicy Bypass -File scripts\windows\zaxira.ps1 [-Nom izoh]
param([string]$Nom = "")
$ErrorActionPreference = "Stop"
$Root = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
Set-Location $Root
$url = (Select-String -Path ".env" -Pattern '^DATABASE_URL="?file:(.+?)"?$').Matches[0].Groups[1].Value
$db = if ([IO.Path]::IsPathRooted($url)) { $url } else { Join-Path $Root $url }
if (-not (Test-Path $db)) { Write-Host "Baza topilmadi: $db" -ForegroundColor Red; exit 1 }
New-Item -ItemType Directory -Force -Path (Join-Path $Root "data\zaxira") | Out-Null
$stamp = Get-Date -Format "yyyyMMdd-HHmm"
$sfx = if ($Nom) { "-$Nom" } else { "" }
$dst = Join-Path $Root "data\zaxira\app-$stamp$sfx.db"
Copy-Item $db $dst
foreach ($x in "-wal","-shm") { if (Test-Path "$db$x") { Copy-Item "$db$x" "$dst$x" } }
Write-Host "Zaxira: $dst" -ForegroundColor Green
Write-Host "Qaytarish: platformani to'xtating va shu faylni $db o'rniga nusxalang."
