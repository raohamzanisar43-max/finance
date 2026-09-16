$BackendPath = Split-Path -Parent $MyInvocation.MyCommand.Path
$Python = "python"

Write-Host "`n============================================" -ForegroundColor Cyan
Write-Host "  Finance Portal - First Time Setup" -ForegroundColor Cyan
Write-Host "============================================`n" -ForegroundColor Cyan

$services = @(
    @{ dir="auth_service";        settings="auth_service.settings";        apps=@("users")     },
    @{ dir="expenses_service";    settings="expenses_service.settings";    apps=@("expenses")  },
    @{ dir="procurement_service"; settings="procurement_service.settings"; apps=@("procurement") },
    @{ dir="payroll_service";     settings="payroll_service.settings";     apps=@("payroll")   },
    @{ dir="projects_service";    settings="projects_service.settings";    apps=@("projects")  },
    @{ dir="budgeting_service";   settings="budgeting_service.settings";   apps=@("budgeting") },
    @{ dir="audit_service";       settings="audit_service.settings";       apps=@("audit")     }
)

Write-Host "Step 1: Running migrations for all services..." -ForegroundColor Yellow
foreach ($svc in $services) {
    $svcPath = Join-Path $BackendPath $svc.dir
    Write-Host "  -> $($svc.dir)..." -ForegroundColor Gray
    foreach ($app in $svc.apps) {
        & $Python (Join-Path $svcPath "manage.py") makemigrations $app --settings=$($svc.settings) --no-input 2>&1 | Out-Null
    }
    & $Python (Join-Path $svcPath "manage.py") migrate --settings=$($svc.settings) --no-input 2>&1
    Write-Host "    [OK] Done" -ForegroundColor Green
}

Write-Host "`nStep 2: Creating demo data via seed_data.py..." -ForegroundColor Yellow
$seedScriptPath = Join-Path $BackendPath "seed_data.py"
& $Python $seedScriptPath

Write-Host "`n============================================" -ForegroundColor Green
Write-Host "  Setup Complete!" -ForegroundColor Green
Write-Host "============================================" -ForegroundColor Green
Write-Host ""
Write-Host "  Demo Login Credentials:" -ForegroundColor Yellow
Write-Host "  [admin@finance.com   / Admin@1234]" -ForegroundColor White
Write-Host "  [cfo@finance.com     / CFO@12345]" -ForegroundColor White
Write-Host "  [manager@finance.com / Manager@123]" -ForegroundColor White
Write-Host "  [staff@finance.com   / Staff@1234]" -ForegroundColor White
Write-Host ""
Write-Host "  Next: run .\backend\start_all.ps1 to launch all services" -ForegroundColor Cyan
Write-Host "  Then: run npm run dev in the project root for the frontend" -ForegroundColor Cyan
Write-Host ""
