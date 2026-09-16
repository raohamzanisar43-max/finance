# Finance Portal - Full Stack Startup Script
$env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User")

Write-Host "=========================================" -ForegroundColor Cyan
Write-Host "  Starting Finance Portal (Full Stack)" -ForegroundColor Cyan
Write-Host "=========================================" -ForegroundColor Cyan

Write-Host "`n[1/2] Launching Backend Microservices..." -ForegroundColor Yellow
powershell -ExecutionPolicy Bypass -File "backend\start_all.ps1"

Write-Host "`n[2/2] Launching Frontend (Vite)..." -ForegroundColor Yellow
npm run dev
