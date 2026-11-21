import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { FinanceProvider } from './context/FinanceContext';
import { LoginPage } from './components/LoginPage';
import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { ExpensesView } from './components/ExpensesView';
import { ReimbursementsView } from './components/ReimbursementsView';
import { ProcurementView } from './components/ProcurementView';
import { BudgetingView } from './components/BudgetingView';
import { PayrollView } from './components/PayrollView';
import { VendorInvoicesView } from './components/VendorInvoicesView';
import { ClientInvoicesView } from './components/ClientInvoicesView';
import { ProjectsView } from './components/ProjectsView';
import { ReportsView } from './components/ReportsView';
import { AuditTrailView } from './components/AuditTrailView';
import { AdminView } from './components/AdminView';
import { ToastHost } from './components/ToastHost';
import { AssistantWidget } from './components/AssistantWidget';

// ─── Authenticated Main Layout ─────────────────────────────────────────────
const MainLayout = () => {
  const { user } = useAuth();
  const isLeadership = ['manager', 'cfo', 'admin'].includes(user?.role);
  // A plain staff user lands on Expenses; the finance-leadership screens are not available to them.
  const [activeTab, setActiveTab] = useState(isLeadership ? 'dashboard' : 'expenses');
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Automatically close mobile menu when expanding to desktop viewport
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const STAFF_TABS = ['expenses', 'reimbursements', 'procurement'];

  const renderContent = () => {
    if (!isLeadership && !STAFF_TABS.includes(activeTab)) return <ExpensesView />;
    switch (activeTab) {
      case 'dashboard':       return <DashboardView setActiveTab={setActiveTab} />;
      case 'expenses':        return <ExpensesView />;
      case 'reimbursements':  return <ReimbursementsView />;
      case 'procurement':     return <ProcurementView />;
      case 'budgeting':       return <BudgetingView />;
      case 'payroll':         return <PayrollView />;
      case 'vendor-invoices': return <VendorInvoicesView />;
      case 'client-invoices': return <ClientInvoicesView />;
      case 'projects':        return <ProjectsView />;
      case 'reports':         return <ReportsView />;
      case 'audit':           return ['manager', 'cfo', 'admin'].includes(user?.role) ? <AuditTrailView /> : <DashboardView setActiveTab={setActiveTab} />;
      case 'admin':           return user?.role === 'admin' ? <AdminView /> : <DashboardView setActiveTab={setActiveTab} />;
      default:                return <DashboardView setActiveTab={setActiveTab} />;
    }
  };

  return (
    <div className="app-container relative">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        mobileOpen={mobileMenuOpen}
        setMobileOpen={setMobileMenuOpen}
      />

      <div className="main-content">
        <Navbar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          onOpenAudit={() => setIsAuditModalOpen(true)}
          onToggleMobileMenu={() => setMobileMenuOpen(prev => !prev)}
        />

        <main className="page-wrapper">
          {renderContent()}
        </main>
      </div>

      <ToastHost />
      <AssistantWidget />

      {/* Audit Quick Modal */}
      {isAuditModalOpen && (
        <div className="modal-overlay" onClick={() => setIsAuditModalOpen(false)}>
          <div className="modal-content p-6" style={{ maxWidth: '56rem' }} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
              <h3 className="text-lg font-extrabold text-slate-900">System Audit Log Overview</h3>
              <button
                onClick={() => setIsAuditModalOpen(false)}
                className="btn btn-secondary text-xs py-1.5"
              >
                Close
              </button>
            </div>
            <AuditTrailView />
          </div>
        </div>
      )}
    </div>
  );
};

// ─── Auth Guard ────────────────────────────────────────────────────────────
const AppContent = () => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-[#062f25] to-[#031a14] flex items-center justify-center">
        <div className="text-center">
          <div className="relative inline-flex items-center justify-center w-16 h-16 mb-5">
            <span className="absolute inset-0 rounded-2xl bg-emerald-400/30 animate-ping" />
            <span className="relative inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 shadow-lg shadow-emerald-500/40 text-2xl">💼</span>
          </div>
          <p className="text-emerald-100/70 text-sm font-medium tracking-wide">Loading Finance Portal…</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  return (
    <FinanceProvider>
      <MainLayout />
    </FinanceProvider>
  );
};

// ─── Root App ──────────────────────────────────────────────────────────────
export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
