# Sevara platformasi - birinchi o'rnatish (Windows, PowerShell)
# Ishlatish: platforma papkasida PowerShell oching va yozing:
#   powershell -ExecutionPolicy Bypass -File scripts\windows\ornatish.ps1
# Skript hech narsani o'chirmaydi. .env bor bo'lsa, unga tegmaydi.
$ErrorActionPreference = "Stop"
$Root = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
Set-Location $Root
function Step($t) { Write-Host ""; Write-Host "== $t" -ForegroundColor Green }
function Fail($t) { Write-Host "XATO: $t" -ForegroundColor Red; exit 1 }

Step "1/6 Dasturlar tekshiruvi"
$node = (Get-Command node -ErrorAction SilentlyContinue)
if (-not $node) { Fail "Node.js topilmadi. nodejs.org dan LTS (22 yoki 24) o'rnating, keyin PowerShell'ni qayta oching." }
$nv = [int]((node -v).TrimStart("v").Split(".")[0])
if ($nv -lt 22) { Fail "Node.js $((node -v)) eski. 22 yoki undan yangisi kerak." }
Write-Host "Node.js $(node -v) OK"
$claude = (Get-Command claude -ErrorAction SilentlyContinue)
if (-not $claude) {
  Write-Host "Claude Code topilmadi - platforma o'rnatiladi, lekin agentlar (miya) ishlamaydi. Keyin: docs\ULASH-QOLLANMA.md 1-bo'lim." -ForegroundColor Yellow
} else { Write-Host "Claude Code $(claude --version) OK" }

Step "2/6 Sozlamalar fayli (.env)"
if (Test-Path ".env") {
  Write-Host ".env allaqachon bor - o'zgartirilmadi."
} else {
  $bytes = New-Object byte[] 48; [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  $secret = [Convert]::ToBase64String($bytes)
  $pw1 = Read-Host "Platformaga kirish uchun yangi parol (kamida 10 belgi)" -AsSecureString
  $pw = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($pw1))
  if ($pw.Length -lt 10) { Fail "Parol juda qisqa." }
  if ($pw -match '["$]') { Fail 'Parolda " va $ belgilari bo''lmasin.' }
  $env_ = Get-Content ".env.example" -Raw -Encoding UTF8
  $env_ = $env_ -replace 'AGENT_RUNNER="mock"', 'AGENT_RUNNER="claude-cli"'
  $env_ = $env_ -replace 'SESSION_SECRET=""', "SESSION_SECRET=`"$secret`""
  $env_ = $env_ -replace 'APP_URL="http://localhost:3000"', 'APP_URL="http://localhost:3100"'
  $env_ = $env_ -replace '(?m)^NO_LOGIN=.*$', 'NO_LOGIN=0'
  $env_ = $env_ -replace '(?m)^FACTORY_SCHEDULER=.*$', 'FACTORY_SCHEDULER=0'
  $env_ += "`r`n# Faqat birinchi ishga tushishda ishlatiladi (login: admin va sevara). Kirgandan keyin Sozlamalarda o'zgartiring.`r`nADMIN_INITIAL_PASSWORD=`"$pw`"`r`n"
  [IO.File]::WriteAllText((Join-Path $Root ".env"), $env_, (New-Object System.Text.UTF8Encoding $false))
  Write-Host ".env yaratildi (Claude: shu kompyuter logini, avtopilot o'chiq, login yoqiq) OK"
}

Step "3/6 Paketlar (bir necha daqiqa)"
npm ci --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { Fail "npm ci ishlamadi." }

Step "4/6 Baza"
if (Test-Path "malumot\app.db") {
  Write-Host "Sevara ma'lumotlari tiklanmoqda (malumot\ papkasi: baza + media)..."
  node scripts/malumot-tiklash.mjs
  if ($LASTEXITCODE -ne 0) { Fail "Ma'lumotlarni tiklash ishlamadi." }
}
npx prisma migrate deploy
if ($LASTEXITCODE -ne 0) { Fail "Baza migratsiyasi ishlamadi." }
if (Test-Path "malumot\app.db") {
  node scripts/malumot-tiklash.mjs --parol
  if ($LASTEXITCODE -ne 0) { Fail "Parol o'rnatilmadi." }
}
if ((Test-Path "brendlar-eksport.json") -and -not (Test-Path "malumot\app.db")) {
  Write-Host "Brend profillari yuklanmoqda (brendlar-eksport.json)..."
  node scripts/brend-import.mjs brendlar-eksport.json
  if ($LASTEXITCODE -ne 0) { Fail "Brend importi ishlamadi." }
}
npx playwright install chromium
if ($LASTEXITCODE -ne 0) { Write-Host "Chromium o'rnatilmadi - PDF/render uchun .env da CHROME_PATH ga Chrome yo'lini yozing." -ForegroundColor Yellow }

Step "5/6 Ishchi versiyani yig'ish (build)"
npm run build
if ($LASTEXITCODE -ne 0) { Fail "Build ishlamadi." }

Step "6/6 Tekshiruv (Claude'dan 'pong' so'raydi)"
if ($claude) { npm run doctor } else { npm run doctor:quick }
Write-Host ""
Write-Host "Tayyor. Yoqish: scripts\windows\yoqish.bat (ish stoliga yorliq qo'yishingiz mumkin)." -ForegroundColor Green
Write-Host "Kompyuter yonganda o'zi yoqilsin desangiz: scripts\windows\avto-yoqish.bat"
