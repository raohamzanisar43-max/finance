import React from 'react';
import { useFinance } from '../context/FinanceContext';
import { Shield, UserCheck, Bell, Building2, RefreshCw, FileText, ChevronDown } from 'lucide-react';

export const Navbar = ({ onOpenAudit }) => {
  const { userRole, setUserRole, pendingApprovalsCount, overdueVendorInvoicesCount, resetData } = useFinance();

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

      {/* Center Alerts & Role Switcher */}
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

        {/* Role Switcher Box */}
        <div className="flex items-center gap-2 bg-slate-100 border border-slate-200 rounded-xl p-1">
          <div className="flex items-center gap-1.5 px-2.5 py-1">
            <UserCheck className="w-4 h-4 text-emerald-700" />
            <span className="text-xs font-bold text-slate-700 uppercase tracking-wider hidden sm:inline">Role:</span>
          </div>
          
          <div className="relative">
            <select
              value={userRole}
              onChange={(e) => setUserRole(e.target.value)}
              className="bg-white text-slate-900 text-xs font-bold px-3 py-1.5 pr-8 rounded-lg border border-slate-300 hover:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 cursor-pointer appearance-none shadow-xs"
            >
              <option value="cfo">CFO (Full Executive Access)</option>
              <option value="manager">Manager (Approval Access)</option>
              <option value="staff">Finance Staff (Operational Access)</option>
              <option value="admin">Admin (System Configuration)</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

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
      </div>
    </header>
  );
};
