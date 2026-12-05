param(
  [string]$StoreUrl = "http://127.0.0.1:8080",
  [string]$SentinelUrl = "http://127.0.0.1:8000"
)

$ErrorActionPreference = "Stop"

Write-Host "=== Trivora Sentinel Preflight Check ==="

try {
  $sh = Invoke-RestMethod -Method Get -Uri "$StoreUrl/health" -TimeoutSec 3
  Write-Host "[OK] Storefront $StoreUrl/health -> $($sh.status)"
} catch {
  Write-Error "[FAIL] Storefront unreachable at $StoreUrl"
  exit 1
}

try {
  $sp = Invoke-RestMethod -Method Get -Uri "$StoreUrl/api/products" -TimeoutSec 3
  $count = if ($sp.items) { $sp.items.Count } else { $sp.Count }
  Write-Host "[OK] Storefront /api/products -> $count products"
} catch {
  Write-Error "[FAIL] Storefront /api/products failed"
  exit 1
}

try {
  $bh = Invoke-RestMethod -Method Get -Uri "$SentinelUrl/api/health" -TimeoutSec 3
  Write-Host "[OK] Sentinel $SentinelUrl/api/health -> ok=$($bh.ok) model=$($bh.model)"
} catch {
  Write-Error "[FAIL] Sentinel unreachable at $SentinelUrl"
  exit 1
}

try {
  $cfg = Invoke-RestMethod -Method Get -Uri "$SentinelUrl/api/config" -TimeoutSec 3
  Write-Host "[OK] Config loaded (storeUrl=$($cfg.storeUrl), replayMode=$($cfg.replayMode), killSwitch=$($cfg.killSwitch), demoAuthRequired=$($cfg.demoAuthRequired))"
} catch {
  Write-Error "[FAIL] /api/config failed"
  exit 1
}

Write-Host "=== Preflight PASSED ==="
exit 0
