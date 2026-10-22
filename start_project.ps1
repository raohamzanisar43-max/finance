# Finance Portal - Full Stack Startup Script
$RootPath = $PSScriptRoot
if (-not $RootPath) { $RootPath = Split-Path -Parent $MyInvocation.MyCommand.Path }

$env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User")

Write-Host "`n=========================================" -ForegroundColor Cyan
Write-Host "  Finance Portal - Full Stack Startup     " -ForegroundColor Cyan
Write-Host "=========================================`n" -ForegroundColor Cyan

# 1. Start the Django backend (single process, port 8000)
Write-Host "[1/2] Starting Django backend on port 8000..." -ForegroundColor Yellow
$BackendCmd = "cd '$RootPath\backend'; `$env:Path = [System.Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [System.Environment]::GetEnvironmentVariable('Path','User'); python manage.py migrate --no-input; python manage.py seed; python manage.py runserver 8000; Read-Host 'Press Enter to exit'"
Start-Process powershell -ArgumentList "-NoExit", "-Command", $BackendCmd -WindowStyle Normal
Start-Sleep -Seconds 3

# 2. Start Frontend Dev Server
Write-Host "`n[2/2] Starting Frontend (React + Vite)..." -ForegroundColor Yellow
$FrontendCmd = "cd '$RootPath\frontend'; `$env:Path = [System.Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [System.Environment]::GetEnvironmentVariable('Path','User'); npm run dev; Read-Host 'Press Enter to exit'"
Start-Process powershell -ArgumentList "-NoExit", "-Command", $FrontendCmd -WindowStyle Normal

Write-Host "`n=========================================" -ForegroundColor Green
Write-Host "  Finance Portal is running!" -ForegroundColor Green
Write-Host "  Frontend:  http://localhost:3000" -ForegroundColor Cyan
Write-Host "  API:       http://localhost:8000/api/" -ForegroundColor Cyan
Write-Host "  API Docs:  http://localhost:8000/api/docs/" -ForegroundColor Cyan
Write-Host "=========================================`n" -ForegroundColor Green
