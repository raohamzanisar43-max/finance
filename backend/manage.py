#!/usr/bin/env python
"""
Finance Portal - Unified Microservices Management CLI
Usage:
    python manage.py <service> <command> [options]
    python manage.py all <command>

Available Services:
    auth         [:8000] - JWT Authentication & User Management
    expenses     [:8001] - Expenses & Reimbursements
    procurement  [:8002] - Purchase Requests & Vendor Orders
    payroll      [:8003] - Payroll & Salary Disbursals
    projects     [:8004] - Projects & Cost Center Tracking
    budgeting    [:8005] - Department Budgets & Forecasts
    audit        [:8006] - Audit Trails & Compliance Logging
    all          - Executes the command across all microservices

Examples:
    python manage.py auth runserver 8000
    python manage.py expenses migrate
    python manage.py all migrate
    python manage.py all runserver
    python manage.py all seed
"""
import os
import sys
import subprocess
import time
from pathlib import Path

SERVICES = {
    'auth':        {'port': 8000, 'label': 'Auth Service'},
    'expenses':    {'port': 8001, 'label': 'Expenses Service'},
    'procurement': {'port': 8002, 'label': 'Procurement Service'},
    'payroll':     {'port': 8003, 'label': 'Payroll Service'},
    'projects':    {'port': 8004, 'label': 'Projects Service'},
    'budgeting':   {'port': 8005, 'label': 'Budgeting Service'},
    'audit':       {'port': 8006, 'label': 'Audit Service'},
}

BASE_DIR = Path(__file__).resolve().parent

def show_help():
    print(__doc__.strip())
    sys.exit(0)

def run_service_command(service_name, command_args):
    if service_name not in SERVICES:
        print(f"Error: Unknown service '{service_name}'.")
        print(f"Available services: {', '.join(SERVICES.keys())} or 'all'")
        sys.exit(1)

    service_dir = BASE_DIR / service_name
    if not service_dir.exists():
        print(f"Error: Directory '{service_dir}' does not exist.")
        sys.exit(1)

    # Ensure service directory and backend directory are in Python path
    sys.path.insert(0, str(service_dir))
    sys.path.insert(0, str(BASE_DIR))

    os.environ['DJANGO_SETTINGS_MODULE'] = 'config.settings'
    os.chdir(str(service_dir))

    from django.core.management import execute_from_command_line
    # Prepend manage.py to command args
    django_args = [sys.argv[0]] + command_args
    execute_from_command_line(django_args)

def run_all_migrate():
    print("=========================================")
    print("  Migrating all microservice databases")
    print("=========================================\n")
    for name, info in SERVICES.items():
        print(f"-> Migrating {info['label']} ({name})...")
        cmd = [sys.executable, str(Path(__file__).resolve()), name, 'migrate', '--no-input']
        ret = subprocess.run(cmd, cwd=str(BASE_DIR))
        if ret.returncode != 0:
            print(f"[FAIL] Migration failed for {name}")
            sys.exit(ret.returncode)
        print(f"  [OK] {info['label']} migrated successfully.\n")
    print("All microservices migrated successfully!\n")

def run_all_check():
    print("=========================================")
    print("  Checking all microservices")
    print("=========================================\n")
    for name, info in SERVICES.items():
        print(f"-> Checking {info['label']} ({name})...")
        cmd = [sys.executable, str(Path(__file__).resolve()), name, 'check']
        ret = subprocess.run(cmd, cwd=str(BASE_DIR))
        if ret.returncode != 0:
            print(f"[FAIL] Check failed for {name}")
            sys.exit(ret.returncode)
    print("\nAll microservices healthy!\n")

def run_all_seed():
    print("=========================================")
    print("  Seeding demo data")
    print("=========================================\n")
    seed_script = BASE_DIR / "seed_data.py"
    if seed_script.exists():
        subprocess.run([sys.executable, str(seed_script)], cwd=str(BASE_DIR), check=True)
    else:
        print(f"Seed script not found at {seed_script}")

def run_all_runserver():
    print("=========================================")
    print("  Finance Portal - Microservices Engine")
    print("=========================================")
    procs = []

    try:
        for name, info in SERVICES.items():
            port = info['port']
            label = info['label']
            cmd = [
                sys.executable,
                str(Path(__file__).resolve()),
                name,
                'runserver',
                f'127.0.0.1:{port}',
                '--noreload',
            ]
            p = subprocess.Popen(
                cmd,
                cwd=str(BASE_DIR),
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                bufsize=1,
            )
            procs.append((name, port, label, p))
            print(f"  [OK] Started {label:20} -> http://127.0.0.1:{port}")
            time.sleep(0.3)

        print("\nAll 7 microservices are live!")
        print("Press Ctrl+C to terminate all services.\n")

        while True:
            time.sleep(1)
            for name, port, label, p in procs:
                if p.poll() is not None:
                    print(f"[WARN] {label} exited with code {p.poll()}")

    except KeyboardInterrupt:
        print("\nShutting down all microservices...")
    finally:
        for name, port, label, p in procs:
            if p.poll() is None:
                p.terminate()
        for name, port, label, p in procs:
            p.wait()
        print("All microservices stopped.")

def main():
    if len(sys.argv) < 2 or sys.argv[1] in ('-h', '--help', 'help'):
        show_help()

    target = sys.argv[1].lower()
    rest_args = sys.argv[2:]

    if target == 'all':
        if not rest_args or rest_args[0] in ('-h', '--help'):
            print("Usage: python manage.py all <command>")
            print("Commands: runserver, migrate, check, seed")
            sys.exit(0)

        cmd = rest_args[0].lower()
        if cmd == 'migrate':
            run_all_migrate()
        elif cmd == 'runserver':
            run_all_runserver()
        elif cmd == 'check':
            run_all_check()
        elif cmd == 'seed':
            run_all_seed()
        else:
            print(f"Unknown 'all' command '{cmd}'. Supported: runserver, migrate, check, seed")
            sys.exit(1)
    else:
        run_service_command(target, rest_args)

if __name__ == '__main__':
    main()
