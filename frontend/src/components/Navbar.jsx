import React from 'react';
import { useFinance } from '../context/FinanceContext';
import { useAuth } from '../context/AuthContext';
import { Bell, RefreshCw, FileText, AlertCircle, CalendarDays, Menu } from 'lucide-react';

const ROLE_BADGE = {
  admin:   { label: 'Administrator', color: 'bg-rose-50 text-rose-700 ring-rose-200',       dot: 'bg-rose-500'    },
  cfo:     { label: 'CFO',           color: 'bg-violet-50 text-violet-700 ring-violet-200', dot: 'bg-violet-500'  },
  manager: { label: 'Manager',       color: 'bg-blue-50 text-blue-700 ring-blue-200',       dot: 'bg-blue-500'    },
  staff:   { label: 'Finance Staff', color: 'bg-emerald-50 text-emerald-700 ring-emerald-200', dot: 'bg-emerald-500' },
};

const PAGE_TITLES = {
  'dashboard':       ['Executive Dashboard', 'Overview'],
  'expenses':        ['Expense Management', 'Spend'],
  'reimbursements':  ['Reimbursements', 'Spend'],
  'procurement':     ['Procurement & Orders', 'Spend'],
  'budgeting':       ['Budgeting & Control', 'Spend'],
  'payroll':         ['Monthly Payroll', 'Spend'],
  'vendor-invoices': ['Vendor Invoices', 'Invoicing'],
  'client-invoices': ['Client Revenue', 'Invoicing'],
  'projects':        ['Ongoing Projects', 'Operations'],
  'reports':         ['Financial Reports & P&L', 'Overview'],
  'audit':           ['Audit Trail Logs', 'Operations'],
  'admin':           ['Admin & System Setup', 'Operations'],
};

export const Navbar = ({ activeTab, setActiveTab, onOpenAudit, onToggleMobileMenu }) => {
  const { pendingApprovalsCount, overdueVendorInvoicesCount, resetData } = useFinance();
  const { user } = useAuth();

  const badge = ROLE_BADGE[user?.role] || ROLE_BADGE.staff;
  const [title, section] = PAGE_TITLES[activeTab] || PAGE_TITLES.dashboard;
  const today = new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

  return (
    <header className="sticky top-0 z-40 w-full bg-white/80 backdrop-blur-xl border-b border-slate-200/70 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
      {/* Left: Mobile Toggle + Page context */}
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={onToggleMobileMenu}
          className="lg:hidden p-2 -ml-1 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors focus:outline-none ring-1 ring-slate-200/80 active:scale-95"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0">
          <p className="text-[10px] sm:text-[11px] font-semibold text-slate-400 flex items-center gap-1.5 truncate">
            <span className="font-bold text-slate-700">Novu Labs</span>
            <span className="text-slate-300">/</span>
            <span className="text-emerald-600">{section}</span>
          </p>
          <h1 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-tight truncate">{title}</h1>
        </div>
      </div>

      {/* Right section */}
      <div className="flex items-center gap-2.5">
        <div className="hidden xl:flex items-center gap-1.5 text-xs font-medium text-slate-500 pr-2">
          <CalendarDays className="w-4 h-4 text-slate-400" />
          {today}
        </div>

        {pendingApprovalsCount > 0 && (
          <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-50 ring-1 ring-amber-200 text-amber-800 text-xs font-semibold">
            <span className="relative flex w-2 h-2">
              <span className="absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75 animate-ping" />
              <span className="relative inline-flex w-2 h-2 rounded-full bg-amber-500" />
            </span>
            {pendingApprovalsCount} pending
          </div>
        )}

        {overdueVendorInvoicesCount > 0 && (
          <div className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-50 ring-1 ring-rose-200 text-rose-700 text-xs font-semibold">
            <AlertCircle className="w-3.5 h-3.5" />
            {overdueVendorInvoicesCount} overdue
          </div>
        )}

        <div className="h-6 w-px bg-slate-200 mx-1 hidden sm:block" />

        {['manager', 'cfo', 'admin'].includes(user?.role) && (
          <button
            onClick={onOpenAudit}
            className="relative p-2 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 transition-colors"
            title="View Audit Trail Log"
          >
            <FileText className="w-[18px] h-[18px]" />
          </button>
        )}

        <button
          onClick={() => setActiveTab('expenses')}
          className="relative p-2 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 transition-colors"
          title={`${pendingApprovalsCount} pending approvals`}
        >
          <Bell className="w-[18px] h-[18px]" />
          {pendingApprovalsCount > 0 && (
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white" />
          )}
        </button>

        <button
          onClick={() => {
            if (confirm('Reset system data to initial factory defaults?')) {
              resetData();
            }
          }}
          className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
          title="Reset Portal Demo Data"
        >
          <RefreshCw className="w-[18px] h-[18px]" />
        </button>

        {user && (
          <div className={`hidden sm:inline-flex items-center gap-1.5 ml-1 px-2.5 py-1 rounded-full text-[11px] font-bold ring-1 ${badge.color}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
            {badge.label}
          </div>
        )}
      </div>
    </header>
  );
};
