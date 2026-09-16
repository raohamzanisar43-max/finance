import React, { useState } from 'react';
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

// ─── Authenticated Main Layout ─────────────────────────────────────────────
const MainLayout = () => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);

  const renderContent = () => {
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
      case 'audit':           return <AuditTrailView />;
      case 'admin':           return <AdminView />;
      default:                return <DashboardView setActiveTab={setActiveTab} />;
    }
  };

  return (
    <div className="app-container">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />

      <div className="main-content">
        <Navbar onOpenAudit={() => setIsAuditModalOpen(true)} />

        <main className="page-wrapper">
          {renderContent()}
        </main>
      </div>

      {/* Audit Quick Modal */}
      {isAuditModalOpen && (
        <div className="modal-overlay" onClick={() => setIsAuditModalOpen(false)}>
          <div className="modal-content max-w-4xl p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
              <h3 className="text-lg font-bold text-white">System Audit Log Overview</h3>
              <button
                onClick={() => setIsAuditModalOpen(false)}
                className="px-3 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white"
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
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-400 to-emerald-600 mb-4 animate-pulse">
            <span className="text-2xl">💼</span>
          </div>
          <p className="text-slate-400 text-sm mt-2 animate-pulse">Loading Finance Portal...</p>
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
