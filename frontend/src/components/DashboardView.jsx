import React from 'react';
import { useFinance } from '../context/FinanceContext';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  PieChart,
  Users,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
  PlusCircle,
  ShieldAlert
} from 'lucide-react';

export const DashboardView = ({ setActiveTab }) => {
  const {
    totalRevenue,
    totalCosts,
    totalApprovedExpenses,
    totalProcurementSpend,
    totalPayrollSpend,
    netGrossProfit,
    grossMarginPercent,
    pendingApprovalsCount,
    overdueVendorInvoicesCount,
    budgets,
    expenses,
    procurement,
    payroll,
    projects,
    userRole
  } = useFinance();

  const getDepartmentSpend = (deptName) => {
    const exp = expenses.filter(e => e.department === deptName && e.status === 'Approved').reduce((a, b) => a + Number(b.amount || 0), 0);
    const prc = procurement.filter(p => p.department === deptName && p.cfoApproval === 'Approved').reduce((a, b) => a + Number(b.estimatedCost || 0), 0);
    const pay = payroll.filter(p => p.department === deptName).reduce((a, b) => a + Number(b.grossSalary || 0), 0);
    return exp + prc + pay;
  };

  const overbudgetDepartments = budgets
    .filter(b => b.type === 'department')
    .map(b => ({
      ...b,
      spend: getDepartmentSpend(b.name)
    }))
    .filter(b => b.spend > b.amount);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-5 bg-gradient-to-br from-[#064e3b] via-[#065f46] to-[#0f766e] p-7 rounded-2xl shadow-lg shadow-emerald-900/20">
        <div className="pointer-events-none absolute -right-16 -top-24 w-72 h-72 rounded-full bg-emerald-300/20 blur-3xl" />
        <div className="pointer-events-none absolute right-40 -bottom-24 w-56 h-56 rounded-full bg-teal-300/20 blur-3xl" />
        <div className="relative">
          <span className="inline-flex items-center gap-1.5 text-[10px] px-2.5 py-1 rounded-full bg-white/10 text-emerald-100 ring-1 ring-white/20 font-bold uppercase tracking-wider">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
            Live Analytics
          </span>
          <h3 className="mt-3 text-2xl font-extrabold text-white tracking-tight">CFO Executive Overview</h3>
          <p className="text-sm text-emerald-100/80 font-medium mt-1 max-w-xl">
            Real-time financial status, gross profit/loss calculations, expense control, and approval pipelines.
          </p>
          <div className="mt-4 flex flex-wrap items-baseline gap-2">
            <span className="text-xs font-semibold text-emerald-200/70 uppercase tracking-wider">Net profit</span>
            <span className={`text-xl amount-mono ${netGrossProfit >= 0 ? 'text-emerald-200' : 'text-rose-200'}`}>${netGrossProfit.toLocaleString()}</span>
            <span className="text-xs font-bold text-white/80 bg-white/10 px-2 py-0.5 rounded-full">{grossMarginPercent}% margin</span>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="relative flex flex-wrap items-center gap-2">
          <button
            onClick={() => setActiveTab('expenses')}
            className="btn text-xs bg-white text-emerald-800 hover:bg-emerald-50 shadow-md"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            Log Expense
          </button>
          <button
            onClick={() => setActiveTab('client-invoices')}
            className="btn text-xs bg-white/10 text-white ring-1 ring-white/25 hover:bg-white/20"
          >
            <ArrowDownRight className="w-3.5 h-3.5" />
            Log Revenue Payment
          </button>
        </div>
      </div>

      {/* KPI Metric Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Client Revenue */}
        <div className="glass-card kpi-card p-5" style={{ '--kpi-glow': 'rgba(16,185,129,0.10)' }}>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Client Revenue Received</span>
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 shadow-md shadow-emerald-500/30 flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-white" />
            </div>
          </div>
          <p className="text-[26px] font-extrabold text-slate-900 amount-mono mt-3">
            ${totalRevenue.toLocaleString()}
          </p>
          <p className="text-[11px] text-slate-500 font-medium mt-1 flex items-center gap-1">
            <ArrowUpRight className="w-3.5 h-3.5 text-emerald-600" />
            Recorded post-payment receipt
          </p>
        </div>

        {/* Total Costs */}
        <div className="glass-card kpi-card p-5" style={{ '--kpi-glow': 'rgba(244,63,94,0.08)' }}>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Operational Spend</span>
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-400 to-rose-600 shadow-md shadow-rose-500/30 flex items-center justify-center">
              <TrendingDown className="w-4 h-4 text-white" />
            </div>
          </div>
          <p className="text-[26px] font-extrabold text-slate-900 amount-mono mt-3">
            ${totalCosts.toLocaleString()}
          </p>
          <p className="text-[11px] text-slate-500 font-medium mt-1">
            Expenses + Procurement + Payroll
          </p>
        </div>

        {/* Net Gross Profit */}
        <div className="glass-card kpi-card p-5" style={{ '--kpi-glow': 'rgba(20,184,166,0.10)' }}>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Net Gross Profit</span>
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-md ${netGrossProfit >= 0 ? 'bg-gradient-to-br from-teal-400 to-teal-600 shadow-teal-500/30' : 'bg-gradient-to-br from-rose-400 to-rose-600 shadow-rose-500/30'}`}>
              <DollarSign className="w-4 h-4 text-white" />
            </div>
          </div>
          <p className={`text-[26px] font-extrabold amount-mono mt-3 ${netGrossProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
            ${netGrossProfit.toLocaleString()}
          </p>
          <p className="text-[11px] text-slate-600 font-medium mt-1">
            Margin: <span className="font-bold text-slate-900 font-mono">{grossMarginPercent}%</span>
          </p>
        </div>

        {/* Pending Approvals */}
        <div className="glass-card kpi-card p-5" style={{ '--kpi-glow': 'rgba(245,158,11,0.10)' }}>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Pending Approvals</span>
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 shadow-md shadow-amber-500/30 flex items-center justify-center">
              <Clock className="w-4 h-4 text-white" />
            </div>
          </div>
          <p className="text-[26px] font-extrabold text-slate-900 amount-mono mt-3">
            {pendingApprovalsCount}
          </p>
          <p className="text-[11px] text-slate-500 font-medium mt-1">
            Expenses, Reimbursements, Procurement
          </p>
        </div>
      </div>

      {/* Warning Banners */}
      {overbudgetDepartments.length > 0 && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="text-xs font-bold uppercase tracking-wider text-amber-800">Budget Overage Flag (Non-Blocking)</h4>
            <p className="text-xs text-amber-900/90 font-medium">
              The following departments have exceeded their target budget allocation. Per v1 policy, transactions are logged but flagged:
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {overbudgetDepartments.map(dept => (
                <span key={dept.id} className="text-[11px] px-2.5 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-900 font-semibold">
                  {dept.name}: ${dept.spend.toLocaleString()} / ${dept.amount.toLocaleString()} limit
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Main Charts & Breakdown Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Cost Breakdown Column */}
        <div className="lg:col-span-2 space-y-6">
          {/* Spend Structure Card */}
          <div className="glass-card p-6 space-y-4">
            <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider flex items-center justify-between">
              <span>Operational Cost Distribution</span>
              <span className="text-xs font-mono text-slate-600 font-bold">Total: ${totalCosts.toLocaleString()}</span>
            </h3>

            <div className="flex w-full h-3 rounded-full overflow-hidden bg-slate-100">
              <div className="h-full bg-emerald-500 transition-all duration-700" style={{ width: `${totalCosts > 0 ? (totalApprovedExpenses / totalCosts) * 100 : 0}%` }} />
              <div className="h-full bg-teal-400 transition-all duration-700" style={{ width: `${totalCosts > 0 ? (totalProcurementSpend / totalCosts) * 100 : 0}%` }} />
              <div className="h-full bg-emerald-800 transition-all duration-700" style={{ width: `${totalCosts > 0 ? (totalPayrollSpend / totalCosts) * 100 : 0}%` }} />
            </div>

            <div className="space-y-3.5 pt-1">
              {/* Approved Expenses */}
              <div>
                <div className="flex justify-between text-xs font-semibold mb-1.5">
                  <span className="text-slate-700 flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />Operational Expenses</span>
                  <span className="text-slate-900 amount-mono">${totalApprovedExpenses.toLocaleString()} ({(totalCosts > 0 ? (totalApprovedExpenses / totalCosts) * 100 : 0).toFixed(1)}%)</span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                    style={{ width: `${totalCosts > 0 ? (totalApprovedExpenses / totalCosts) * 100 : 0}%` }}
                  />
                </div>
              </div>

              {/* Procurement Spend */}
              <div>
                <div className="flex justify-between text-xs font-semibold mb-1.5">
                  <span className="text-slate-700 flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-sm bg-teal-400" />Procurement & Software Licenses</span>
                  <span className="text-slate-900 amount-mono">${totalProcurementSpend.toLocaleString()} ({(totalCosts > 0 ? (totalProcurementSpend / totalCosts) * 100 : 0).toFixed(1)}%)</span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-teal-400 rounded-full transition-all duration-500"
                    style={{ width: `${totalCosts > 0 ? (totalProcurementSpend / totalCosts) * 100 : 0}%` }}
                  />
                </div>
              </div>

              {/* Monthly Payroll */}
              <div>
                <div className="flex justify-between text-xs font-semibold mb-1.5">
                  <span className="text-slate-700 flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-800" />Monthly Salaried Payroll</span>
                  <span className="text-slate-900 amount-mono">${totalPayrollSpend.toLocaleString()} ({(totalCosts > 0 ? (totalPayrollSpend / totalCosts) * 100 : 0).toFixed(1)}%)</span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-800 rounded-full transition-all duration-500"
                    style={{ width: `${totalCosts > 0 ? (totalPayrollSpend / totalCosts) * 100 : 0}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Active Projects Status Widget */}
          <div className="glass-card p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">Internal Projects Cost Summary</h3>
              <button
                onClick={() => setActiveTab('projects')}
                className="text-xs font-bold text-emerald-700 hover:text-emerald-800 transition-colors"
              >
                View All ({projects.length}) →
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>Project Name</th>
                    <th>Department</th>
                    <th>Target Budget</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {projects.slice(0, 4).map(p => (
                    <tr key={p.id}>
                      <td className="font-bold text-slate-900">{p.name}</td>
                      <td className="text-slate-600 font-medium">{p.department}</td>
                      <td className="amount-mono text-emerald-700 font-extrabold">${p.targetBudget.toLocaleString()}</td>
                      <td>
                        <span className="badge badge-ongoing">{p.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Sidebar Status Widgets Column */}
        <div className="space-y-6">
          {/* Executive Quick Actions */}
          <div className="glass-card p-5 space-y-3">
            <h3 className="text-xs font-extrabold text-slate-500 uppercase tracking-wider mb-2">Finance Department Shortcuts</h3>
            
            <button
              onClick={() => setActiveTab('procurement')}
              className="w-full p-3 rounded-xl bg-slate-50/70 border border-slate-200/80 hover:bg-emerald-50/60 hover:border-emerald-300 flex items-center justify-between text-left transition-all group"
            >
              <div>
                <p className="text-xs font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">Purchase Request</p>
                <p className="text-[10px] text-slate-500">Software, subscriptions, tools</p>
              </div>
              <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-700 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>

            <button
              onClick={() => setActiveTab('reimbursements')}
              className="w-full p-3 rounded-xl bg-slate-50/70 border border-slate-200/80 hover:bg-emerald-50/60 hover:border-emerald-300 flex items-center justify-between text-left transition-all group"
            >
              <div>
                <p className="text-xs font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">Employee Claim</p>
                <p className="text-[10px] text-slate-500">Out-of-pocket expenses</p>
              </div>
              <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-700 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>

            <button
              onClick={() => setActiveTab('payroll')}
              className="w-full p-3 rounded-xl bg-slate-50/70 border border-slate-200/80 hover:bg-emerald-50/60 hover:border-emerald-300 flex items-center justify-between text-left transition-all group"
            >
              <div>
                <p className="text-xs font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">Monthly Payroll Run</p>
                <p className="text-[10px] text-slate-500">Generate payslips & salaries</p>
              </div>
              <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-700 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>

            <button
              onClick={() => setActiveTab('reports')}
              className="w-full p-3 rounded-xl bg-slate-50/70 border border-slate-200/80 hover:bg-emerald-50/60 hover:border-emerald-300 flex items-center justify-between text-left transition-all group"
            >
              <div>
                <p className="text-xs font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">Export P&L Reports</p>
                <p className="text-[10px] text-slate-500">Download CSV statements</p>
              </div>
              <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-700 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          </div>

          {/* Pending Approval Inbox Quick Widget */}
          <div className="glass-card p-5">
            <h3 className="text-xs font-extrabold text-slate-500 uppercase tracking-wider mb-3 flex items-center justify-between">
              <span>Pending Action Inbox</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-mono font-bold border border-amber-200">{pendingApprovalsCount}</span>
            </h3>

            {pendingApprovalsCount === 0 ? (
              <div className="text-center py-6 text-slate-500 text-xs flex flex-col items-center gap-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-600" />
                <p className="font-semibold text-slate-700">All expenses & requests approved!</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {expenses.filter(e => e.status === 'Pending').map(e => (
                  <div key={e.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-slate-900">{e.id} • {e.category}</p>
                      <p className="text-[10px] text-slate-600 font-medium">{e.department} • ${e.amount.toLocaleString()}</p>
                    </div>
                    <button
                      onClick={() => setActiveTab('expenses')}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold hover:bg-emerald-700 shadow-xs"
                    >
                      Review
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
