# Enterprise Finance Portal

A modern, full-stack enterprise finance management application built with a **React 18 + Vite** frontend and a **single Django REST Framework backend** serving every finance domain from one port.

---

## 🏛️ Architecture Overview

```text
finance/
├── frontend/                     # React 18 + Vite SPA with Tailwind-style CSS
│   ├── src/
│   │   ├── components/           # UI Views (Expenses, Payroll, Budgeting, etc.)
│   │   ├── context/              # Global state (Auth & Finance contexts)
│   │   ├── services/api.js       # API client — one base URL
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
│
├── backend/                      # Single Django project — port 8000
│   ├── config/                   # Settings, root URLs, WSGI/ASGI
│   │   ├── settings.py
│   │   ├── urls.py
│   │   ├── wsgi.py
│   │   └── asgi.py
│   ├── apps/
│   │   ├── common/               # Shared helpers, health check, seed command
│   │   ├── users/                # JWT authentication & user management
│   │   ├── expenses/             # Expense claims & reimbursements
│   │   ├── procurement/          # Purchase orders & vendor invoices
│   │   ├── payroll/              # Salaries & disbursals
│   │   ├── projects/             # Projects, cost centers & client invoices
│   │   ├── budgeting/            # Department budgets & forecasts
│   │   └── audit/                # Compliance & activity audit logs
│   ├── manage.py                 # Standard Django CLI
│   ├── db.sqlite3                # One database for all domains
│   └── requirements.txt          # Python dependencies
│
├── start_project.bat             # 1-Click launcher (File Explorer)
├── start_project.ps1             # PowerShell launcher
├── push.bat                      # 1-Click push to GitHub
└── .gitignore
```

---

## ⚙️ API Endpoints

The entire API is served from **`http://localhost:8000`**. Each domain is a Django app mounted under its own prefix:

| Domain | Endpoint Prefix |
| :--- | :--- |
| **Auth** | `/api/auth/` |
| **Expenses** | `/api/expenses/` |
| **Procurement** | `/api/procurement/` |
| **Payroll** | `/api/payroll/` |
| **Projects** | `/api/projects/` |
| **Budgeting** | `/api/budgeting/` |
| **Audit** | `/api/audit-logs/` |
| **Health** | `/api/health/` |

Interactive API documentation covering every domain: **[http://localhost:8000/api/docs/](http://localhost:8000/api/docs/)**

---

## 🚀 Getting Started

### 1. Launch Everything (1-Click)
* **Windows File Explorer**: Double-click `start_project.bat`
* **PowerShell**:
  ```powershell
  powershell .\start_project.ps1
  ```
The frontend opens at **`http://localhost:3000`** and the API runs at **`http://localhost:8000`**.

### 2. Manual Setup
```bash
cd backend
pip install -r requirements.txt
python manage.py migrate
python manage.py seed          # demo users + sample finance records
python manage.py runserver     # http://localhost:8000
```

```bash
cd frontend
npm install
npm run dev                    # http://localhost:3000
```

---

## 🛠️ Backend CLI

`backend/manage.py` is the standard Django management CLI:

```bash
python manage.py runserver          # Start the API on port 8000
python manage.py migrate            # Apply database migrations
python manage.py makemigrations     # Generate migrations after model changes
python manage.py seed               # Load demo users and finance data
python manage.py check              # Run Django system checks
python manage.py createsuperuser    # Create an admin for /admin/
python manage.py shell              # Interactive shell
```

---

## 🔧 Configuration

The backend reads optional environment variables from a `.env` file in `backend/`:

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `SECRET_KEY` | dev fallback | Django secret & JWT signing key |
| `DEBUG` | `True` | Debug mode |
| `ALLOWED_HOSTS` | `*` | Comma-separated allowed hosts |

The frontend points at `http://localhost:8000/api` by default; override with `VITE_API_BASE`.

---

## 🔑 Demo Login Credentials

| Email | Password | Role |
| :--- | :--- | :--- |
| `admin@finance.com` | `Admin@1234` | System Administrator |
| `cfo@finance.com` | `CFO@12345` | Chief Financial Officer (CFO) |
| `manager@finance.com` | `Manager@123` | HR Manager |
| `staff@finance.com` | `Staff@1234` | Operations Staff |
