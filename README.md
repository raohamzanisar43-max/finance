# Enterprise Finance Portal

A modern, full-stack enterprise finance management application built with a **React 18 + Vite** frontend and **7 decoupled Django REST Framework microservices** in the backend.

---

## 🏛️ Architecture Overview

```text
finance/
├── frontend/                     # React 18 + Vite SPA with Tailwind-style CSS
│   ├── src/
│   │   ├── components/           # UI Views (Expenses, Payroll, Budgeting, etc.)
│   │   ├── context/              # Global state (Auth & Finance contexts)
│   │   ├── services/             # API client configured for microservices
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
│
├── backend/                      # Decoupled Django Microservices
│   ├── auth/                     # Port 8000: JWT Authentication & Users
│   ├── expenses/                 # Port 8001: Expense Claims & Reimbursements
│   ├── procurement/              # Port 8002: Purchase Orders & Vendor Invoices
│   ├── payroll/                  # Port 8003: Salaries & Disbursals
│   ├── projects/                 # Port 8004: Projects & Cost Centers
│   ├── budgeting/                # Port 8005: Department Budgets & Forecasts
│   ├── audit/                    # Port 8006: Compliance & Activity Audit Logs
│   ├── manage.py                 # Single unified management CLI
│   ├── seed_data.py              # Demo database seeder
│   └── requirements.txt          # Python dependencies
│
├── start_project.bat             # 1-Click launcher (File Explorer)
├── start_project.ps1             # PowerShell launcher
├── push.bat                      # 1-Click push to GitHub
└── .gitignore
```

---

## ⚙️ Microservices & Ports

Each backend microservice is fully decoupled with its own independent settings, database, and Swagger documentation:

| Service | Port | Endpoint Prefix | Swagger Docs |
| :--- | :--- | :--- | :--- |
| **Auth** | `8000` | `/api/auth/` | [http://localhost:8000/api/docs/](http://localhost:8000/api/docs/) |
| **Expenses** | `8001` | `/api/expenses/` | [http://localhost:8001/api/docs/](http://localhost:8001/api/docs/) |
| **Procurement** | `8002` | `/api/procurement/` | [http://localhost:8002/api/docs/](http://localhost:8002/api/docs/) |
| **Payroll** | `8003` | `/api/payroll/` | [http://localhost:8003/api/docs/](http://localhost:8003/api/docs/) |
| **Projects** | `8004` | `/api/projects/` | [http://localhost:8004/api/docs/](http://localhost:8004/api/docs/) |
| **Budgeting** | `8005` | `/api/budgeting/` | [http://localhost:8005/api/docs/](http://localhost:8005/api/docs/) |
| **Audit** | `8006` | `/api/audit-logs/` | [http://localhost:8006/api/docs/](http://localhost:8006/api/docs/) |

---

## 🚀 Getting Started

### 1. Launch Everything (1-Click)
* **Windows File Explorer**: Double-click `start_project.bat`
* **PowerShell**:
  ```powershell
  powershell .\start_project.ps1
  ```
The frontend will open at **`http://localhost:3000`** and all 7 microservices will run concurrently.

---

## 🛠️ Unified Backend CLI (`backend/manage.py`)

Manage individual microservices or all services at once from `backend/`:

### Run Commands on All Services:
```bash
python manage.py all runserver     # Launch all 7 microservices concurrently
python manage.py all migrate       # Migrate all 7 databases
python manage.py all check         # Run system checks on all 7 services
python manage.py all seed          # Seed demo users and initial data
```

### Run Commands on Individual Services:
```bash
python manage.py auth runserver 8000
python manage.py expenses migrate
python manage.py procurement makemigrations
python manage.py payroll shell
```

---

## 🔑 Demo Login Credentials

| Email | Password | Role |
| :--- | :--- | :--- |
| `admin@finance.com` | `Admin@1234` | System Administrator |
| `cfo@finance.com` | `CFO@12345` | Chief Financial Officer (CFO) |
| `manager@finance.com` | `Manager@123` | HR Manager |
| `staff@finance.com` | `Staff@1234` | Operations Staff |
