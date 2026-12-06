<#
.SYNOPSIS
  Runs both Spring Boot backend and React Vite frontend locally on Windows,
  automatically loading DB_PASSWORD and GITHUB_* from Windows User Environment Variables.
.EXAMPLE
  .\scripts\dev-local.ps1 -Mode mysql
  .\scripts\dev-local.ps1 -Mode h2
#>
param(
  [ValidateSet("mysql", "h2")]
  [string]$Mode = "mysql"
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot

# Refresh User-scope environment variables into this session
foreach ($var in @("DB_URL", "DB_USERNAME", "DB_PASSWORD", "JWT_SECRET", "GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET", "GITHUB_ADMIN_USERNAMES")) {
  $val = [Environment]::GetEnvironmentVariable($var, "User")
  if (-not [string]::IsNullOrWhiteSpace($val)) {
    Set-Item -Path "env:$var" -Value $val
  }
}

Write-Host "Starting Abhitechdecrypt Supermarket POS ($Mode profile)..." -ForegroundColor Cyan
Write-Host "GitHub OAuth Configured: $(![string]::IsNullOrWhiteSpace($env:GITHUB_CLIENT_ID) -and ![string]::IsNullOrWhiteSpace($env:GITHUB_CLIENT_SECRET))" -ForegroundColor Green

$backendArgs = if ($Mode -eq "h2") {
  'spring-boot:run "-Dspring-boot.run.profiles=h2"'
} else {
  'spring-boot:run'
}

$backendDir = Join-Path $root "backend"
$frontendDir = Join-Path $root "frontend"

Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$backendDir'; mvn $backendArgs"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$frontendDir'; npm.cmd run dev"

Write-Host "`nLaunched Backend & Frontend in separate PowerShell windows:" -ForegroundColor Green
Write-Host "  Frontend App : http://localhost:5173"
Write-Host "  Swagger UI   : http://localhost:8080/swagger-ui.html"
Write-Host "  Health API   : http://localhost:8080/api/health"
