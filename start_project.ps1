# Finance Portal - Full Stack Startup Script
$RootPath = $PSScriptRoot
if (-not $RootPath) { $RootPath = Split-Path -Parent $MyInvocation.MyCommand.Path }

$env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User")

Write-Host "`n=========================================" -ForegroundColor Cyan
Write-Host "  Finance Portal - Full Stack Startup     " -ForegroundColor Cyan
Write-Host "=========================================`n" -ForegroundColor Cyan

# 1. Start Backend Microservices
Write-Host "[1/2] Starting 7 Backend Microservices via unified manage.py..." -ForegroundColor Yellow
$BackendCmd = "cd '$RootPath\backend'; `$env:Path = [System.Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [System.Environment]::GetEnvironmentVariable('Path','User'); python manage.py all runserver; Read-Host 'Press Enter to exit'"
Start-Process powershell -ArgumentList "-NoExit", "-Command", $BackendCmd -WindowStyle Normal
Start-Sleep -Seconds 2

# 2. Start Frontend Dev Server
Write-Host "`n[2/2] Starting Frontend (React + Vite)..." -ForegroundColor Yellow
$FrontendCmd = "cd '$RootPath\frontend'; `$env:Path = [System.Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [System.Environment]::GetEnvironmentVariable('Path','User'); npm run dev; Read-Host 'Press Enter to exit'"
Start-Process powershell -ArgumentList "-NoExit", "-Command", $FrontendCmd -WindowStyle Normal

Write-Host "`n=========================================" -ForegroundColor Green
Write-Host "  Finance Portal is running!" -ForegroundColor Green
Write-Host "  Frontend: http://localhost:3000" -ForegroundColor Cyan
Write-Host "  Auth API: http://localhost:8000/api/auth/" -ForegroundColor Cyan
Write-Host "=========================================`n" -ForegroundColor Green
