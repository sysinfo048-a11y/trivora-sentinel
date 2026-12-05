param(
  [string]$SentinelUrl = "http://127.0.0.1:8000",
  [string]$DemoToken = $env:DEMO_TOKEN
)

$ErrorActionPreference = "Stop"
$headers = @{}
if ($DemoToken) { $headers["X-Demo-Token"] = $DemoToken }

Write-Host "[1/6] Resetting clean baseline on $SentinelUrl ..."
Invoke-RestMethod -Method Post -Uri "$SentinelUrl/api/demo/reset" -Headers $headers | Out-Null
Start-Sleep -Seconds 2

Write-Host "[2/6] Triggering Bad Deploy Trap (deploy.json slow_ms=2000) ..."
Invoke-RestMethod -Method Post -Uri "$SentinelUrl/api/demo/bad-deploy" -Headers $headers | Out-Null

$inc = $null
for ($i = 0; $i -lt 20; $i++) {
  Invoke-RestMethod -Method Post -Uri "$SentinelUrl/api/tick" | Out-Null
  $dash = Invoke-RestMethod -Method Get -Uri "$SentinelUrl/api/dashboard"
  $inc = $dash.incidents | Where-Object { $_.scenario -eq "bad_deploy" -and $_.status -ne "Resolved" -and $_.status -ne "Rejected" -and $_.recommendedActions.Count -gt 0 } | Select-Object -First 1
  if ($inc) { break }
  Start-Sleep -Seconds 1
}

if (-not $inc) {
  Write-Error "FAIL: bad_deploy incident was not detected"
  exit 1
}

Write-Host "[3/6] Detected $($inc.id) ($($inc.scenario)); executing Candidate 1 ($($inc.recommendedActions[0].id)) ..."
$body1 = @{ actionId = $inc.recommendedActions[0].id; approvedByHuman = $true } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "$SentinelUrl/api/incidents/$($inc.id)/remediate" -ContentType "application/json" -Body $body1 -Headers $headers | Out-Null

Write-Host "[4/6] Waiting for Candidate 1 SLO verification failure & rollback_deploy approval gate ..."
$paused = $null
for ($i = 0; $i -lt 30; $i++) {
  $dash = Invoke-RestMethod -Method Get -Uri "$SentinelUrl/api/dashboard"
  $cur = $dash.incidents | Where-Object { $_.id -eq $inc.id } | Select-Object -First 1
  if ($cur -and $cur.status -eq "Awaiting Approval") {
    $paused = $cur
    break
  }
  Start-Sleep -Seconds 1
}

if (-not $paused) {
  Write-Error "FAIL: Attempt 1 did not pause for Candidate 2 approval"
  exit 1
}

Write-Host "[5/6] Approving Candidate 2 (rollback_deploy) ..."
$body2 = @{ actionId = "rollback_deploy"; approvedByHuman = $true } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "$SentinelUrl/api/incidents/$($inc.id)/remediate" -ContentType "application/json" -Body $body2 -Headers $headers | Out-Null

Write-Host "[6/6] Waiting for 3x probe verification PASS ..."
$done = $null
for ($i = 0; $i -lt 30; $i++) {
  $dash = Invoke-RestMethod -Method Get -Uri "$SentinelUrl/api/dashboard"
  $cur = $dash.incidents | Where-Object { $_.id -eq $inc.id } | Select-Object -First 1
  if ($cur -and $cur.status -eq "Resolved") {
    $done = $cur
    break
  }
  Start-Sleep -Seconds 1
}

if (-not $done -or $done.finalAction -ne "rollback_deploy") {
  Write-Error "FAIL: Expected Resolved with finalAction=rollback_deploy, got status=$($done.status) finalAction=$($done.finalAction)"
  exit 1
}

Write-Host "PASS: Bad Deploy Trap recovered in $($done.mttrSeconds)s via $($done.finalAction) (attempts=$($done.verification.attempts))"
exit 0
