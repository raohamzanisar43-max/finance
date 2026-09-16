import React from 'react';
import { useFinance } from '../context/FinanceContext';
import { useAuth } from '../context/AuthContext';
import { Shield, Bell, Building2, RefreshCw, FileText, LogOut } from 'lucide-react';

const ROLE_BADGE = {
  admin:   { label: 'Administrator', color: 'bg-red-100 text-red-700 border-red-200',     dot: 'bg-red-500'   },
  cfo:     { label: 'CFO',           color: 'bg-amber-100 text-amber-700 border-amber-200',dot: 'bg-amber-500' },
  manager: { label: 'Manager',       color: 'bg-blue-100 text-blue-700 border-blue-200',   dot: 'bg-blue-500'  },
  staff:   { label: 'Finance Staff', color: 'bg-emerald-100 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
};

export const Navbar = ({ onOpenAudit }) => {
  const { pendingApprovalsCount, overdueVendorInvoicesCount, resetData } = useFinance();
  const { user, logout } = useAuth();

  const badge = ROLE_BADGE[user?.role] || ROLE_BADGE.staff;

  const handleLogout = async () => {
    if (confirm('Sign out of Finance Portal?')) {
      await logout();
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-slate-200 px-6 py-3 flex items-center justify-between shadow-xs">
      {/* Brand & Context */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-700 via-emerald-600 to-teal-500 flex items-center justify-center shadow-md shadow-emerald-600/20">
            <Shield className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-base font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
              Finance Portal
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono font-bold">v1.0</span>
            </h1>
            <p className="text-[11px] text-slate-500 flex items-center gap-1.5 font-medium">
              <Building2 className="w-3.5 h-3.5 text-emerald-600" />
              Internal Finance Department • Enterprise System
            </p>
          </div>
        </div>
      </div>

      {/* Right section */}
      <div className="flex items-center gap-3">
        {/* Pending Alerts Counter */}
        {pendingApprovalsCount > 0 && (
          <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
            <Bell className="w-4 h-4 text-amber-600 animate-bounce" />
            <span>{pendingApprovalsCount} Action{pendingApprovalsCount > 1 ? 's' : ''} Pending</span>
          </div>
        )}

        {overdueVendorInvoicesCount > 0 && (
          <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
            <FileText className="w-4 h-4 text-rose-600" />
            <span>{overdueVendorInvoicesCount} Overdue Invoice{overdueVendorInvoicesCount > 1 ? 's' : ''}</span>
          </div>
        )}

        {/* Audit Log Quick Trigger */}
        <button
          onClick={onOpenAudit}
          className="p-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 hover:text-emerald-700 transition-colors border border-slate-200 shadow-xs"
          title="View Audit Trail Log"
        >
          <FileText className="w-4 h-4" />
        </button>

        {/* Reset Data Button */}
        <button
          onClick={() => {
            if (confirm('Reset system data to initial factory defaults?')) {
              resetData();
            }
          }}
          className="p-2 rounded-xl bg-white hover:bg-slate-50 text-slate-500 hover:text-rose-600 transition-colors border border-slate-200 shadow-xs"
          title="Reset Portal Demo Data"
        >
          <RefreshCw className="w-4 h-4" />
        </button>

        {/* User Info + Role Badge */}
        {user && (
          <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
            <div className="hidden sm:block text-right">
              <p className="text-xs font-bold text-slate-800 leading-tight">{user.full_name || user.email}</p>
              <div className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold border ${badge.color}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                {badge.label}
              </div>
            </div>
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center text-white text-xs font-bold shadow-sm">
              {(user.first_name?.[0] || user.email?.[0] || '?').toUpperCase()}
            </div>
          </div>
        )}

        {/* Logout Button */}
        <button
          onClick={handleLogout}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-red-600 text-white text-xs font-semibold transition-all duration-200 shadow-xs"
          title="Sign Out"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Sign Out</span>
        </button>
      </div>
    </header>
  );
};
