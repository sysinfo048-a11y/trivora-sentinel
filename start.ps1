$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Write-Host "1/3 Starting FlipMart E-Commerce Website on :8080..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\ecommerce-app\backend'; ..\..\backend\.venv\Scripts\python.exe -m uvicorn app:app --host 127.0.0.1 --port 8080"

Write-Host "2/3 Starting Project Sentinel Backend on :8000..." -ForegroundColor DarkYellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\backend'; .\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000"

Write-Host "3/3 Starting Project Sentinel Dashboard on :5173..." -ForegroundColor DarkYellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\frontend'; pnpm dev --host 127.0.0.1 --port 5173"

Write-Host "FlipMart Storefront: http://127.0.0.1:8080" -ForegroundColor Green
Write-Host "Sentinel Dashboard:  http://127.0.0.1:5173" -ForegroundColor Green
