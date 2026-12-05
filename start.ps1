param(
  [switch]$Dev,
  [switch]$Preflight
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$venvPy = Join-Path $root "backend\.venv\Scripts\python.exe"

if (-not (Test-Path $venvPy)) {
  Write-Error "Missing backend\.venv. Create it with: python -m venv backend\.venv"
  exit 1
}

if (-not (Test-Path (Join-Path $root "frontend\dist\index.html"))) {
  Write-Host "[build] Building Sentinel frontend..." -ForegroundColor Cyan
  pnpm --dir (Join-Path $root "frontend") build
}

if (-not (Test-Path (Join-Path $root "ecommerce-app\frontend\dist\index.html"))) {
  Write-Host "[build] Building Nuvé. Storefront frontend..." -ForegroundColor Cyan
  pnpm --dir (Join-Path $root "ecommerce-app\frontend") build
}

Write-Host "[1/2] Starting Nuvé. Storefront on http://127.0.0.1:8080 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\ecommerce-app\backend'; & '$venvPy' -m uvicorn app:app --host 127.0.0.1 --port 8080"

Write-Host "[2/2] Starting Trivora Sentinel on http://127.0.0.1:8000 ..." -ForegroundColor DarkYellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\backend'; & '$venvPy' -m uvicorn main:app --host 127.0.0.1 --port 8000"

if ($Dev) {
  Write-Host "[dev] Starting Vite dev server on http://127.0.0.1:5173 ..." -ForegroundColor DarkYellow
  Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\frontend'; pnpm dev --host 127.0.0.1 --port 5173"
}

Write-Host "Nuvé. Storefront:   http://127.0.0.1:8080" -ForegroundColor Green
Write-Host "Sentinel Dashboard: http://127.0.0.1:8000" -ForegroundColor Green

if ($Preflight) {
  Start-Sleep -Seconds 3
  & powershell -ExecutionPolicy Bypass -File (Join-Path $root "demo\preflight.ps1")
}
