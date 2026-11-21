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
  LogOut,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import logoIcon from '../assets/logo-icon.png';

const ROLE_LABEL = {
  admin: 'Administrator',
  cfo: 'CFO',
  manager: 'Manager',
  staff: 'Finance Staff',
};

export const Sidebar = ({ activeTab, setActiveTab, mobileOpen, setMobileOpen }) => {
  const { pendingApprovalsCount, overdueVendorInvoicesCount } = useFinance();
  const { user, logout } = useAuth();
  const userRole = user?.role;

  const handleSelectTab = (id) => {
    setActiveTab(id);
    if (setMobileOpen) setMobileOpen(false);
  };

  const menuGroups = [
    {
      title: 'Overview',
      items: [
        { id: 'dashboard', label: 'Executive Dashboard', icon: LayoutDashboard, roles: ['manager', 'cfo', 'admin'] },
        { id: 'reports', label: 'Financial Reports & P&L', icon: TrendingUp, roles: ['manager', 'cfo', 'admin'] },
      ],
    },
    {
      title: 'Spend',
      items: [
        { id: 'expenses', label: 'Expense Management', icon: Receipt, badge: pendingApprovalsCount > 0 ? pendingApprovalsCount : null },
        { id: 'reimbursements', label: 'Reimbursements', icon: RotateCcw },
        { id: 'procurement', label: 'Procurement & Orders', icon: ShoppingCart },
        { id: 'budgeting', label: 'Budgeting & Control', icon: PieChart, roles: ['manager', 'cfo', 'admin'] },
        { id: 'payroll', label: 'Monthly Payroll', icon: Users, roles: ['manager', 'cfo', 'admin'] },
      ],
    },
    {
      title: 'Invoicing',
      items: [
        { id: 'vendor-invoices', label: 'Vendor Invoices (Out)', icon: FileSpreadsheet, badge: overdueVendorInvoicesCount > 0 ? overdueVendorInvoicesCount : null, badgeColor: 'bg-rose-500', roles: ['manager', 'cfo', 'admin'] },
        { id: 'client-invoices', label: 'Client Revenue (In)', icon: ArrowDownLeft, roles: ['manager', 'cfo', 'admin'] },
      ],
    },
    {
      title: 'Operations',
      items: [
        { id: 'projects', label: 'Ongoing Projects', icon: FolderGit2, roles: ['manager', 'cfo', 'admin'] },
        { id: 'audit', label: 'Audit Trail Logs', icon: History, roles: ['manager', 'cfo', 'admin'] },
        { id: 'admin', label: 'Admin & System Setup', icon: Settings, roles: ['admin'] },
      ],
    },
  ];

  const initial = (user?.first_name?.[0] || user?.email?.[0] || '?').toUpperCase();

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-40 lg:hidden transition-opacity duration-300"
          onClick={() => setMobileOpen && setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] lg:static lg:w-64 shrink-0 h-screen select-none flex flex-col bg-gradient-to-b from-[#062f25] via-[#05281f] to-[#031a14] text-emerald-50 border-r border-black/20 transform transition-transform duration-300 ease-in-out shadow-2xl lg:shadow-none ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand */}
        <div className="px-5 pt-5 pb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-slate-900/80 border border-blue-400/30 flex items-center justify-center p-1.5 shadow-lg shadow-blue-500/20 ring-1 ring-white/10 shrink-0">
              <img src={logoIcon} alt="Novu Labs" className="w-full h-full object-contain filter drop-shadow" />
            </div>
            <div className="leading-tight min-w-0">
              <p className="text-[15px] font-extrabold tracking-tight text-white flex items-center gap-1.5">
                <span>Novu</span>
                <span className="bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent">Labs</span>
              </p>
              <p className="text-[11px] text-emerald-200/60 font-medium">Finance Portal</p>
            </div>
          </div>

          {/* Close button on mobile */}
          <button
            type="button"
            onClick={() => setMobileOpen && setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-emerald-200/70 hover:text-white hover:bg-white/10 transition-colors focus:outline-none"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="sidebar-scroll flex-1 overflow-y-auto px-3 py-2 space-y-5">
          {menuGroups.map((group) => {
            const visible = group.items.filter(item => !item.roles || item.roles.includes(userRole));
            if (visible.length === 0) return null;

            return (
              <div key={group.title}>
                <p className="px-3 mb-1.5 text-[10px] font-bold text-emerald-200/40 uppercase tracking-[0.14em]">{group.title}</p>
                <div className="space-y-0.5">
                  {visible.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;

                    return (
                      <button
                        key={item.id}
                        onClick={() => handleSelectTab(item.id)}
                        className={`group relative w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] font-medium transition-all duration-150 ${
                          isActive
                            ? 'bg-white/10 text-white shadow-inner'
                            : 'text-emerald-100/70 hover:text-white hover:bg-white/5'
                        }`}
                      >
                        {isActive && (
                          <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.8)]" />
                        )}
                        <div className="flex items-center gap-3 min-w-0">
                          <Icon className={`w-4 h-4 shrink-0 transition-colors ${isActive ? 'text-emerald-300' : 'text-emerald-200/50 group-hover:text-emerald-200'}`} />
                          <span className="truncate">{item.label}</span>
                        </div>

                        {item.badge && (
                          <span className={`text-[10px] font-bold min-w-[20px] h-5 px-1.5 inline-flex items-center justify-center rounded-full text-white shrink-0 ${item.badgeColor || 'bg-amber-500'}`}>
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* User card + sign out */}
        <div className="p-3 border-t border-white/10">
          <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white/5 ring-1 ring-white/10">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-emerald-300 to-teal-500 flex items-center justify-center text-[#052e22] text-sm font-extrabold shrink-0">
              {initial}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-white truncate">{user?.full_name || user?.email || 'User'}</p>
              <p className="text-[10px] text-emerald-200/60 font-medium">{ROLE_LABEL[user?.role] || 'Finance Staff'}</p>
            </div>
            <button
              onClick={() => {
                if (setMobileOpen) setMobileOpen(false);
                logout();
              }}
              className="p-2 rounded-lg text-emerald-100/60 hover:text-white hover:bg-rose-500/80 transition-colors"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
