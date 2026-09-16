import React from 'react';
import { useFinance } from '../context/FinanceContext';
import {
  LayoutDashboard,
  Receipt,
  RotateCcw,
  ShoppingCart,
  PieChart,
  Users,
  FileSpreadsheet,
  ArrowDownLeft,
  FolderGit2,
  TrendingUp,
  History,
  Settings,
  AlertCircle,
  LogOut
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const Sidebar = ({ activeTab, setActiveTab }) => {
  const { pendingApprovalsCount, overdueVendorInvoicesCount, userRole } = useFinance();
  const { logout } = useAuth();

  const menuItems = [
    { id: 'dashboard', label: 'Executive Dashboard', icon: LayoutDashboard, badge: null },
    { id: 'expenses', label: 'Expense Management', icon: Receipt, badge: pendingApprovalsCount > 0 ? pendingApprovalsCount : null },
    { id: 'reimbursements', label: 'Reimbursements', icon: RotateCcw, badge: null },
    { id: 'procurement', label: 'Procurement & Orders', icon: ShoppingCart, badge: null },
    { id: 'budgeting', label: 'Budgeting & Control', icon: PieChart, badge: null },
    { id: 'payroll', label: 'Monthly Payroll', icon: Users, badge: null },
    { id: 'vendor-invoices', label: 'Vendor Invoices (Out)', icon: FileSpreadsheet, badge: overdueVendorInvoicesCount > 0 ? overdueVendorInvoicesCount : null, badgeColor: 'bg-rose-500' },
    { id: 'client-invoices', label: 'Client Revenue (In)', icon: ArrowDownLeft, badge: null },
    { id: 'projects', label: 'Ongoing Projects', icon: FolderGit2, badge: null },
    { id: 'reports', label: 'Financial Reports & P&L', icon: TrendingUp, badge: null },
    { id: 'audit', label: 'Audit Trail Logs', icon: History, badge: null },
    { id: 'admin', label: 'Admin & System Setup', icon: Settings, badge: null, roleRequired: 'admin' },
  ];

  return (
    <aside className="w-64 bg-white border-r border-slate-200 flex flex-col justify-between shrink-0 h-screen sticky top-0 select-none shadow-sm">
      <div className="p-4 space-y-1 overflow-y-auto">
        <p className="px-3 text-[10px] font-extrabold text-emerald-800/60 uppercase tracking-wider mb-3">Navigation Menu</p>
        
        {menuItems.map((item) => {
          if (item.roleRequired && userRole !== item.roleRequired) return null;

          const Icon = item.icon;
          const isActive = activeTab === item.id;
          
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all duration-150 ${
                isActive
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20 font-bold'
                  : 'bg-transparent text-slate-600 hover:text-emerald-700 hover:bg-emerald-50/80'
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                <span className="truncate">{item.label}</span>
              </div>
              
              {item.badge && (
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full text-white shrink-0 ${item.badgeColor || 'bg-emerald-700'}`}>
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Sign Out Button */}
      <div className="px-3 pb-2">
        <button
          onClick={() => logout()}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-rose-600 hover:text-white hover:bg-rose-600 transition-all duration-150 border border-rose-200/60 hover:border-rose-600 shadow-xs"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Role Notice Footer */}
      <div className="p-4 border-t border-slate-100 bg-slate-50/80">
        <div className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50/60 border border-emerald-100">
          <AlertCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-[11px] font-bold text-emerald-900">Internal Access Only</p>
            <p className="text-[10px] text-slate-600 leading-tight mt-0.5">
              Employee submissions processed manually by Finance staff.
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
};
