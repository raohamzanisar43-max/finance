"""
Finance Portal - Unified Backend Runner
Runs all 7 Django microservices concurrently in a single process.
"""
import subprocess
import sys
import os
import signal
import time

SERVICES = [
    ("auth_service", 8000, "auth_service.settings"),
    ("expenses_service", 8001, "expenses_service.settings"),
    ("procurement_service", 8002, "procurement_service.settings"),
    ("payroll_service", 8003, "payroll_service.settings"),
    ("projects_service", 8004, "projects_service.settings"),
    ("budgeting_service", 8005, "budgeting_service.settings"),
    ("audit_service", 8006, "audit_service.settings"),
]

def main():
    base_dir = os.path.dirname(os.path.abspath(__file__))
    procs = []

    print("=========================================")
    print("  Finance Portal - Starting Microservices")
    print("=========================================")

    try:
        for dir_name, port, settings in SERVICES:
            cwd = os.path.join(base_dir, dir_name)
            env = os.environ.copy()
            env["DJANGO_SETTINGS_MODULE"] = settings
            env["PYTHONUNBUFFERED"] = "1"

            cmd = [sys.executable, "manage.py", "runserver", f"127.0.0.1:{port}", "--noreload"]
            p = subprocess.Popen(
                cmd,
                cwd=cwd,
                env=env,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                bufsize=1,
            )
            procs.append((dir_name, port, p))
            print(f"  [OK] Started {dir_name} on http://127.0.0.1:{port}")
            time.sleep(0.3)

        print("\nAll 7 microservices are live!")
        print("Press Ctrl+C to terminate all services.\n")

        # Keep parent alive while child processes are running
        while True:
            time.sleep(1)
            for name, port, p in procs:
                ret = p.poll()
                if ret is not None:
                    print(f"[WARN] {name} exited with code {ret}")

    except KeyboardInterrupt:
        print("\nShutting down all microservices...")
    finally:
        for name, port, p in procs:
            if p.poll() is None:
                p.terminate()
        for name, port, p in procs:
            p.wait()
        print("All microservices stopped.")

if __name__ == "__main__":
    main()
