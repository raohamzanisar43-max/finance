# Access Control

The portal uses **role-based access control (RBAC)**. Every account has exactly one role, set by an
Administrator. The role is checked **on the server for every request**, so hiding a button in the UI
is a convenience only; the API enforces the real rules. A role change or deactivation takes effect on the
user's very next request.

Roles: **Admin** > **CFO** > **Manager** > **Staff**.
Admin holds every privilege of every other role, plus user management.

## Permission matrix

| Capability | Staff | Manager | CFO | Admin |
|---|:--:|:--:|:--:|:--:|
| **Sign in / change own password / edit own profile** | ✅ | ✅ | ✅ | ✅ |
| View dashboard, reports, expenses, reimbursements, procurement, vendor & client invoices, projects, budgets, payroll | ✅ | ✅ | ✅ | ✅ |
| **Expenses**: submit | ✅ | ✅ | ✅ | ✅ |
| Expenses: edit/delete own while *Pending* | ✅ | ✅ | ✅ | ✅ |
| Expenses: edit/delete anyone's | ❌ | ✅ | ✅ | ✅ |
| Expenses: approve / reject | ❌ | ✅ (manager sign-off) | ✅ (final) | ✅ (final) |
| **Reimbursements**: submit | ✅ | ✅ | ✅ | ✅ |
| Reimbursements: approve / reject / mark paid | ❌ | ❌ | ✅ | ✅ |
| **Procurement**: raise request | ✅ | ✅ | ✅ | ✅ |
| Procurement: approve / reject | ❌ | ❌ | ✅ | ✅ |
| Procurement: update fulfillment (Ordered/Delivered) | ❌ | ✅ | ✅ | ✅ |
| **Vendor invoices**: record | ✅ | ✅ | ✅ | ✅ |
| Vendor invoices: mark paid | ❌ | ❌ | ✅ | ✅ |
| **Payroll**: add entry | ❌ | ✅ | ✅ | ✅ |
| Payroll: edit / delete entry | ❌ | ❌ | ✅ | ✅ |
| **Projects**: create | ✅ | ✅ | ✅ | ✅ |
| Projects: change status, edit, delete | ❌ | ❌ | ✅ | ✅ |
| **Client revenue**: record | ✅ | ✅ | ✅ | ✅ |
| Client revenue: edit / delete | ❌ | ❌ | ✅ | ✅ |
| **Budgets**: create, change limit, delete | ❌ | ❌ | ✅ | ✅ |
| **Audit trail**: view | ❌ | ✅ | ✅ | ✅ |
| **User directory**: view list | ❌ | ❌ | ✅ | ✅ |
| **User management**: create, change role, activate/deactivate, delete | ❌ | ❌ | ❌ | ✅ |
| Admin page (system setup) | ❌ | ❌ | ❌ | ✅ |

Safety rules that apply even to Admin: you cannot remove your own admin role, deactivate yourself or
delete yourself; finalised items (approved/rejected/paid) cannot be decided twice.

## Authentication

- Email + password login returning a short-lived (1 hour) JWT access token and a 7-day refresh token.
- Refresh tokens rotate and are blacklisted on use and on logout.
- Login is rate-limited; passwords are checked against Django's strength validators.
- Deactivated users are rejected immediately, even with a still-valid token.

## Audit

Every create, approval, rejection, payment, role change and login is written to the audit trail by the
server using the authenticated user's identity (clients cannot supply or forge it).

## AI Data Assistant

A chat assistant (bottom-right "Ask AI" button) answers questions in **English or Roman Urdu** about the
portal's own data only: expenses, budgets and what is remaining, running projects, revenue, profit, payroll,
approvals, vendor invoices, reimbursements and procurement.

- Every number is computed from the live database at question time; nothing is invented.
- Anything outside the portal's data (general knowledge, other topics) is politely declined.
- It is available to every signed-in user, requires authentication, and is rate-limited.
- Each user has their own private conversation history (never visible to others) and can clear it.
- It never exposes the audit trail or user directory, which stay restricted by role.

Example questions: `Kitna expense hua hai aur kitna baqi hai? Kon se projects chal rahe hain?`,
`Engineering ka budget kitna baqi hai`, `Is mahine ka kharcha`, `Profit kitna hai`, `Pending approvals`.

## Importing data (any Excel or CSV)

Each module page has **Import CSV / Excel**. It works with your own spreadsheets, not only the templates:

1. **Analyse** - the file is read (nothing is saved). Every sheet is checked on its own; title lines, empty
   numbered rows and TOTAL rows are ignored. Column headings are matched by meaning ("Particulars" =
   description, "Staff Name" = employee, "Chq No" = cheque number) and tolerate small typos.
2. **Review** - each sheet shows its columns with sample data and a suggested "goes into" field. Sheets whose
   headings are recognised are pre-selected; for a sheet with no usable headings, columns are *guessed* from
   their data (dates, amounts, text) and shown for review only. Change any column, ignore it, or skip a sheet.
3. **Check data** - a full dry run reports every problem by sheet and row, saving nothing.
4. **Import** - all rows are saved, or none if any row is invalid.

Imports follow the same role rules as manual entry and are recorded in the audit trail.
Clearing sample data (admin on the server): `python manage.py clear_data --yes`.

## Custom sheet columns (Admin)

Spreadsheets change, so an **Admin** can add extra columns to the **Expenses** and **Payroll** sheets
(button **Manage Columns**): a heading plus a type (Text, Number, Date, Yes/No) and an optional "required"
flag. A column then appears in the add/edit form, the table, Excel import (matched by heading, or mapped by
hand), the downloadable template and the Excel export. Everyone can read the columns and fill them in when
adding an entry; only an Admin can add, rename, require or archive a column (at most 20 per sheet).
Archiving hides a column but never deletes its data; restoring brings it back.
