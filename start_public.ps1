param(
  [switch]$SkipBuild
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$venvPy = Join-Path $root "backend\.venv\Scripts\python.exe"
$cf = "C:\Program Files (x86)\cloudflared\cloudflared.exe"

if (-not (Test-Path $venvPy)) {
  Write-Error "Missing backend\.venv."
  exit 1
}
if (-not (Test-Path $cf)) {
  Write-Error "cloudflared.exe not found at $cf"
  exit 1
}

if (-not $SkipBuild) {
  Write-Host "[1/4] Building Sentinel dashboard UI..." -ForegroundColor Cyan
  pnpm --dir (Join-Path $root "frontend") build
  Write-Host "[2/4] Building Nuvé. Storefront UI..." -ForegroundColor Cyan
  pnpm --dir (Join-Path $root "ecommerce-app\frontend") build
}

$logDir = Join-Path $root "demo\tunnel_logs"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$storeLog = Join-Path $logDir "store_tunnel.log"
$sentinelLog = Join-Path $logDir "sentinel_tunnel.log"
Remove-Item $storeLog, $sentinelLog -ErrorAction SilentlyContinue

Write-Host "[3/4] Opening Cloudflare HTTPS tunnel for Storefront (:8080)..." -ForegroundColor Yellow
Start-Process -FilePath $cf -ArgumentList "tunnel", "--url", "http://127.0.0.1:8080", "--protocol", "http2", "--no-autoupdate" -RedirectStandardError $storeLog -WindowStyle Minimized

$storePublic = ""
for ($i = 0; $i -lt 25; $i++) {
  Start-Sleep -Seconds 1
  if (Test-Path $storeLog) {
    $m = Select-String -Path $storeLog -Pattern "https://[a-z0-9-]+\.trycloudflare\.com" -AllMatches
    if ($m) {
      $storePublic = $m.Matches[0].Value
      break
    }
  }
}

Write-Host "[4/4] Opening Cloudflare HTTPS tunnel for Sentinel (:8000)..." -ForegroundColor Yellow
Start-Process -FilePath $cf -ArgumentList "tunnel", "--url", "http://127.0.0.1:8000", "--protocol", "http2", "--no-autoupdate" -RedirectStandardError $sentinelLog -WindowStyle Minimized

$sentinelPublic = ""
for ($i = 0; $i -lt 25; $i++) {
  Start-Sleep -Seconds 1
  if (Test-Path $sentinelLog) {
    $m = Select-String -Path $sentinelLog -Pattern "https://[a-z0-9-]+\.trycloudflare\.com" -AllMatches
    if ($m) {
      $sentinelPublic = $m.Matches[0].Value
      break
    }
  }
}

$cors = "http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:8000"
if ($sentinelPublic) { $cors = "$cors,$sentinelPublic" }

Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\ecommerce-app\backend'; & '$venvPy' -m uvicorn app:app --host 127.0.0.1 --port 8080"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "`$env:PUBLIC_STORE_URL='$storePublic'; `$env:CORS_ORIGINS='$cors'; cd '$root\backend'; & '$venvPy' -m uvicorn main:app --host 127.0.0.1 --port 8000"

Write-Host ""
Write-Host "======================================================" -ForegroundColor Green
Write-Host "  2-LAPTOP LIVE DEMO URLS READY (HTTPS)" -ForegroundColor Green
Write-Host "======================================================" -ForegroundColor Green
Write-Host "  LAPTOP 1 (Website - Nuvé. Store): $storePublic" -ForegroundColor Cyan
Write-Host "  LAPTOP 2 (Sentinel AI Dashboard): $sentinelPublic" -ForegroundColor Yellow
Write-Host "======================================================" -ForegroundColor Green
