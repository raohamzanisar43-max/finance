param(
    [switch]$Background = $false
)

$BackendPath = Split-Path -Parent $MyInvocation.MyCommand.Path

# Ensure current process and child processes have full updated PATH
$env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User")

$PythonExe = "$env:LOCALAPPDATA\Programs\Python\Python312\python.exe"
if (-not (Test-Path $PythonExe)) {
    $PythonExe = (Get-Command python.exe -ErrorAction SilentlyContinue | Where-Object { $_.Source -notlike "*WindowsApps*" } | Select-Object -ExpandProperty Source -First 1)
    if (-not $PythonExe) {
        $PythonExe = "python"
    }
}

$services = @(
    @{ dir="auth_service";        port=8000; settings="auth_service.settings";        label="Auth Service" },
    @{ dir="expenses_service";    port=8001; settings="expenses_service.settings";    label="Expenses Service" },
    @{ dir="procurement_service"; port=8002; settings="procurement_service.settings"; label="Procurement Service" },
    @{ dir="payroll_service";     port=8003; settings="payroll_service.settings";     label="Payroll Service" },
    @{ dir="projects_service";    port=8004; settings="projects_service.settings";    label="Projects Service" },
    @{ dir="budgeting_service";   port=8005; settings="budgeting_service.settings";   label="Budgeting Service" },
    @{ dir="audit_service";       port=8006; settings="audit_service.settings";       label="Audit Service" }
)

Write-Host "`n=========================================" -ForegroundColor Cyan
Write-Host "  Finance Portal - Microservices Startup  " -ForegroundColor Cyan
Write-Host "=========================================`n" -ForegroundColor Cyan

# Step 1: Run migrations for all services
Write-Host "Running migrations for all services..." -ForegroundColor Yellow
foreach ($svc in $services) {
    $svcPath = Join-Path $BackendPath $svc.dir
    Write-Host "  -> Migrating $($svc.label)..." -ForegroundColor Gray
    $env:DJANGO_SETTINGS_MODULE = $svc.settings
    & $PythonExe (Join-Path $svcPath "manage.py") makemigrations --no-input 2>&1 | Out-Null
    & $PythonExe (Join-Path $svcPath "manage.py") migrate --no-input 2>&1 | Out-Null
    Write-Host "    [OK] $($svc.label) migrated" -ForegroundColor Green
}

# Step 2: Start all services
Write-Host "`nStarting all microservices..." -ForegroundColor Yellow
foreach ($svc in $services) {
    $svcPath = Join-Path $BackendPath $svc.dir
    $title   = "$($svc.label) [:$($svc.port)]"
    $env:DJANGO_SETTINGS_MODULE = $svc.settings

    if ($Background) {
        $proc = Start-Process -FilePath $PythonExe -ArgumentList @("manage.py", "runserver", "127.0.0.1:$($svc.port)", "--noreload") -WorkingDirectory $svcPath -PassThru -WindowStyle Hidden
        Write-Host "  [OK] Started (PID: $($proc.Id)): $title -> http://localhost:$($svc.port)" -ForegroundColor Green
    } else {
        $cmd = "`$env:DJANGO_SETTINGS_MODULE='$($svc.settings)'; cd '$svcPath'; & '$PythonExe' manage.py runserver 127.0.0.1:$($svc.port); Read-Host 'Press Enter to close'"
        Start-Process powershell -ArgumentList "-NoExit", "-Command", $cmd -WindowStyle Normal
        Write-Host "  [OK] Started: $title -> http://localhost:$($svc.port)" -ForegroundColor Green
    }
    Start-Sleep -Milliseconds 400
}

Write-Host "`n=========================================" -ForegroundColor Cyan
Write-Host "  All services running!" -ForegroundColor Green
Write-Host "" 
Write-Host "  Auth Service:        http://localhost:8000/api/auth/" -ForegroundColor White
Write-Host "  Auth Docs:           http://localhost:8000/api/docs/" -ForegroundColor White
Write-Host "  Expenses Service:    http://localhost:8001/api/expenses/" -ForegroundColor White
Write-Host "  Procurement Service: http://localhost:8002/api/procurement/" -ForegroundColor White
Write-Host "  Payroll Service:     http://localhost:8003/api/payroll/" -ForegroundColor White
Write-Host "  Projects Service:    http://localhost:8004/api/projects/" -ForegroundColor White
Write-Host "  Budgeting Service:   http://localhost:8005/api/budgeting/" -ForegroundColor White
Write-Host "  Audit Service:       http://localhost:8006/api/audit-logs/" -ForegroundColor White
Write-Host "" 
Write-Host "  Demo Credentials:" -ForegroundColor Yellow
Write-Host "    admin@finance.com   / Admin@1234   (Admin)" -ForegroundColor White
Write-Host "    cfo@finance.com     / CFO@12345    (CFO)" -ForegroundColor White
Write-Host "    manager@finance.com / Manager@123  (Manager)" -ForegroundColor White
Write-Host "    staff@finance.com   / Staff@1234   (Staff)" -ForegroundColor White
Write-Host "=========================================`n" -ForegroundColor Cyan
