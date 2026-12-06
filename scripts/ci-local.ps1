<#
.SYNOPSIS
  Local CI verification gate (mirrors .github/workflows/pr-ci.yml) before raising a PR.
#>
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot

Write-Host "`n[1/4] Scanning repository for accidental hardcoded secrets..." -ForegroundColor Cyan
$sourceFiles = Get-ChildItem -Path $root -Recurse -File | Where-Object {
  $_.FullName -notmatch '\\(node_modules|target|dist|\.git|\.idea)\\'
}
$tokenHits = $sourceFiles | Select-String -Pattern "(ghp_[A-Za-z0-9]{20,}|gho_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|BEGIN (RSA|OPENSSH|EC) PRIVATE KEY)"
if ($tokenHits) {
  $tokenHits | Format-Table Path, LineNumber
  throw "Secret pattern detected! Remove before committing."
}
$yamlPasswordHits = Get-ChildItem -Path (Join-Path $root "backend\src\main\resources") -Filter "application*.yml" |
  Select-String -Pattern 'DB_PASSWORD:[^}]+\}'
if ($yamlPasswordHits) {
  $yamlPasswordHits | Format-Table Path, LineNumber
  throw "Hardcoded DB_PASSWORD fallback detected in application*.yml! Move local password to application-local.yml or User env var."
}
Write-Host "Secret scan passed." -ForegroundColor Green

Write-Host "`n[2/4] Running Spring Boot Maven tests..." -ForegroundColor Cyan
Push-Location (Join-Path $root "backend")
mvn -B test
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "Backend tests failed." }
Pop-Location

Write-Host "`n[3/4] Running TypeScript check & Vite production build..." -ForegroundColor Cyan
Push-Location (Join-Path $root "frontend")
npm.cmd run build
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "Frontend build failed." }
Pop-Location

Write-Host "`n[4/4] Validating Docker Compose config..." -ForegroundColor Cyan
Push-Location $root
docker compose config -q
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "docker-compose.yml validation failed." }
Pop-Location

Write-Host "`nALL LOCAL CI CHECKS PASSED — Safe to open your Pull Request!" -ForegroundColor Green
