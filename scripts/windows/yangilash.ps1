# Platformani GitHub'dagi yangi versiyaga yangilash (zaxira bilan).
# Avval platforma oynasini yoping (Ctrl+C), keyin:
#   powershell -ExecutionPolicy Bypass -File scripts\windows\yangilash.ps1
$ErrorActionPreference = "Stop"
$Root = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
Set-Location $Root
function Fail($t) { Write-Host "XATO: $t" -ForegroundColor Red; exit 1 }
if (Get-NetTCPConnection -LocalPort 3100 -State Listen -ErrorAction SilentlyContinue) { Fail "Platforma hali yoqiq. Uning oynasini yoping va qayta urinib ko'ring." }
& (Join-Path $PSScriptRoot "zaxira.ps1") -Nom "yangilash"
# Brend fayllari (dnk.md va h.k.) platformaning o'zi yozadi - ular ruxsat etiladi; boshqa o'zgarish bo'lsa to'xtaymiz.
$dirty = git status --porcelain --untracked-files=no | Where-Object { $_ -notmatch "agents-pack/brands/" }
if ($dirty) { Fail "Papkada saqlanmagan o'zgarishlar bor (git status). Avval ishlab chiquvchiga ayting." }
$old = git rev-parse --short HEAD
git pull --ff-only
if ($LASTEXITCODE -ne 0) { Fail "git pull ishlamadi (brend fayllari yangilanish bilan to'qnashgan bo'lishi mumkin). Hech narsa o'zgarmadi - ishlab chiquvchiga ayting." }
npm ci --no-audit --no-fund; if ($LASTEXITCODE -ne 0) { Fail "npm ci ishlamadi." }
npx prisma migrate deploy; if ($LASTEXITCODE -ne 0) { Fail "Migratsiya ishlamadi. Zaxira data\zaxira da; qaytarish: git checkout $old" }
npm run build; if ($LASTEXITCODE -ne 0) { Fail "Build ishlamadi. Qaytarish: git checkout $old; npm ci; npm run build" }
Write-Host "Yangilandi: $old -> $(git rev-parse --short HEAD). Endi yoqish.bat ni ishga tushiring." -ForegroundColor Green
