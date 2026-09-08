#!/usr/bin/env pwsh
<#
.SYNOPSIS
    Finance Portal — First-Time Setup Script
    Run ONCE to migrate all databases and seed demo data.
    
    Usage: .\backend\setup.ps1
#>

$BackendPath = Split-Path -Parent $MyInvocation.MyCommand.Path
$Python = "python"

Write-Host "`n============================================" -ForegroundColor Cyan
Write-Host "  Finance Portal — First Time Setup" -ForegroundColor Cyan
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
    Write-Host "  → $($svc.dir)..." -ForegroundColor Gray
    foreach ($app in $svc.apps) {
        & $Python (Join-Path $svcPath "manage.py") makemigrations $app --settings=$($svc.settings) --no-input 2>&1 | Out-Null
    }
    & $Python (Join-Path $svcPath "manage.py") migrate --settings=$($svc.settings) --no-input 2>&1
    Write-Host "    ✅ Done" -ForegroundColor Green
}

Write-Host "`nStep 2: Creating demo users in Auth Service..." -ForegroundColor Yellow
$seedScript = @"
import django, os, sys
sys.path.insert(0, r'$($BackendPath)\auth_service')
os.environ['DJANGO_SETTINGS_MODULE'] = 'auth_service.settings'
django.setup()

from users.models import FinanceUser

users = [
    {'email': 'admin@finance.com',   'first_name': 'System',  'last_name': 'Administrator', 'role': 'admin',   'department': 'Finance',     'password': 'Admin@1234'},
    {'email': 'cfo@finance.com',     'first_name': 'Marcus',  'last_name': 'Vance',         'role': 'cfo',     'department': 'Finance',     'password': 'CFO@12345'},
    {'email': 'manager@finance.com', 'first_name': 'Elena',   'last_name': 'Rostova',       'role': 'manager', 'department': 'HR',          'password': 'Manager@123'},
    {'email': 'staff@finance.com',   'first_name': 'James',   'last_name': 'Montgomery',    'role': 'staff',   'department': 'Operations',  'password': 'Staff@1234'},
]

for u in users:
    if not FinanceUser.objects.filter(email=u['email']).exists():
        FinanceUser.objects.create_user(**u)
        print(f'  Created: {u[\"email\"]} ({u[\"role\"]})')
    else:
        print(f'  Exists: {u[\"email\"]}')

print('Demo users ready!')
"@

$seedScript | & $Python -c "import sys; exec(sys.stdin.read())"

Write-Host "`n============================================" -ForegroundColor Green
Write-Host "  ✅ Setup Complete!" -ForegroundColor Green
Write-Host "============================================" -ForegroundColor Green
Write-Host ""
Write-Host "  Demo Login Credentials:" -ForegroundColor Yellow
Write-Host "  ┌─────────────────────────────────────┐" -ForegroundColor Gray
Write-Host "  │ admin@finance.com   │ Admin@1234    │" -ForegroundColor White
Write-Host "  │ cfo@finance.com     │ CFO@12345     │" -ForegroundColor White
Write-Host "  │ manager@finance.com │ Manager@123   │" -ForegroundColor White
Write-Host "  │ staff@finance.com   │ Staff@1234    │" -ForegroundColor White
Write-Host "  └─────────────────────────────────────┘" -ForegroundColor Gray
Write-Host ""
Write-Host "  Next: run .\backend\start_all.ps1 to launch all services" -ForegroundColor Cyan
Write-Host "  Then: run npm run dev in the project root for the frontend" -ForegroundColor Cyan
Write-Host ""
