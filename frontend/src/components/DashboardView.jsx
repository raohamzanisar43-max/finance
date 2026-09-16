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
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-emerald-50 via-teal-50/60 to-white p-6 rounded-2xl border border-emerald-200/80 shadow-xs">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            CFO Executive Overview
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-mono font-bold">v1 Real-Time Analytics</span>
          </h2>
          <p className="text-xs text-slate-600 font-medium mt-1">
            Real-time financial status, gross profit/loss calculations, expense control, and approval pipelines.
          </p>
        </div>

        {/* Quick Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setActiveTab('expenses')}
            className="btn btn-primary text-xs shadow-sm"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            Log Expense
          </button>
          <button
            onClick={() => setActiveTab('client-invoices')}
            className="btn btn-success text-xs shadow-sm"
          >
            <ArrowDownRight className="w-3.5 h-3.5" />
            Log Revenue Payment
          </button>
        </div>
      </div>

      {/* KPI Metric Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Client Revenue */}
        <div className="glass-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Client Revenue Received</span>
            <div className="w-9 h-9 rounded-xl bg-emerald-100 border border-emerald-200 flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-emerald-700" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-emerald-700 amount-mono mt-3">
            ${totalRevenue.toLocaleString()}
          </p>
          <p className="text-[11px] text-slate-500 font-medium mt-1 flex items-center gap-1">
            <ArrowUpRight className="w-3.5 h-3.5 text-emerald-600" />
            Recorded post-payment receipt
          </p>
        </div>

        {/* Total Costs */}
        <div className="glass-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Operational Spend</span>
            <div className="w-9 h-9 rounded-xl bg-rose-100 border border-rose-200 flex items-center justify-center">
              <TrendingDown className="w-4 h-4 text-rose-700" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-rose-700 amount-mono mt-3">
            ${totalCosts.toLocaleString()}
          </p>
          <p className="text-[11px] text-slate-500 font-medium mt-1">
            Expenses + Procurement + Payroll
          </p>
        </div>

        {/* Net Gross Profit */}
        <div className="glass-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Net Gross Profit</span>
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${netGrossProfit >= 0 ? 'bg-emerald-100 border border-emerald-200' : 'bg-rose-100 border border-rose-200'}`}>
              <DollarSign className={`w-4 h-4 ${netGrossProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`} />
            </div>
          </div>
          <p className={`text-2xl font-extrabold amount-mono mt-3 ${netGrossProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
            ${netGrossProfit.toLocaleString()}
          </p>
          <p className="text-[11px] text-slate-600 font-medium mt-1">
            Margin: <span className="font-bold text-slate-900 font-mono">{grossMarginPercent}%</span>
          </p>
        </div>

        {/* Pending Approvals */}
        <div className="glass-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Pending Approvals</span>
            <div className="w-9 h-9 rounded-xl bg-amber-100 border border-amber-200 flex items-center justify-center">
              <Clock className="w-4 h-4 text-amber-700" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-amber-700 amount-mono mt-3">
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

            <div className="space-y-3.5">
              {/* Approved Expenses */}
              <div>
                <div className="flex justify-between text-xs font-semibold mb-1.5">
                  <span className="text-slate-700">Operational Expenses</span>
                  <span className="text-slate-900 amount-mono">${totalApprovedExpenses.toLocaleString()} ({(totalCosts > 0 ? (totalApprovedExpenses / totalCosts) * 100 : 0).toFixed(1)}%)</span>
                </div>
                <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                  <div
                    className="h-full bg-emerald-600 rounded-full transition-all duration-500"
                    style={{ width: `${totalCosts > 0 ? (totalApprovedExpenses / totalCosts) * 100 : 0}%` }}
                  />
                </div>
              </div>

              {/* Procurement Spend */}
              <div>
                <div className="flex justify-between text-xs font-semibold mb-1.5">
                  <span className="text-slate-700">Procurement & Software Licenses</span>
                  <span className="text-slate-900 amount-mono">${totalProcurementSpend.toLocaleString()} ({(totalCosts > 0 ? (totalProcurementSpend / totalCosts) * 100 : 0).toFixed(1)}%)</span>
                </div>
                <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                  <div
                    className="h-full bg-teal-500 rounded-full transition-all duration-500"
                    style={{ width: `${totalCosts > 0 ? (totalProcurementSpend / totalCosts) * 100 : 0}%` }}
                  />
                </div>
              </div>

              {/* Monthly Payroll */}
              <div>
                <div className="flex justify-between text-xs font-semibold mb-1.5">
                  <span className="text-slate-700">Monthly Salaried Payroll</span>
                  <span className="text-slate-900 amount-mono">${totalPayrollSpend.toLocaleString()} ({(totalCosts > 0 ? (totalPayrollSpend / totalCosts) * 100 : 0).toFixed(1)}%)</span>
                </div>
                <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                  <div
                    className="h-full bg-emerald-700 rounded-full transition-all duration-500"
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
              className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 hover:border-emerald-500/50 flex items-center justify-between text-left transition-all group"
            >
              <div>
                <p className="text-xs font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">Purchase Request</p>
                <p className="text-[10px] text-slate-500">Software, subscriptions, tools</p>
              </div>
              <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-700" />
            </button>

            <button
              onClick={() => setActiveTab('reimbursements')}
              className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 hover:border-emerald-500/50 flex items-center justify-between text-left transition-all group"
            >
              <div>
                <p className="text-xs font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">Employee Claim</p>
                <p className="text-[10px] text-slate-500">Out-of-pocket expenses</p>
              </div>
              <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-700" />
            </button>

            <button
              onClick={() => setActiveTab('payroll')}
              className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 hover:border-emerald-500/50 flex items-center justify-between text-left transition-all group"
            >
              <div>
                <p className="text-xs font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">Monthly Payroll Run</p>
                <p className="text-[10px] text-slate-500">Generate payslips & salaries</p>
              </div>
              <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-700" />
            </button>

            <button
              onClick={() => setActiveTab('reports')}
              className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 hover:border-emerald-500/50 flex items-center justify-between text-left transition-all group"
            >
              <div>
                <p className="text-xs font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">Export P&L Reports</p>
                <p className="text-[10px] text-slate-500">Download CSV statements</p>
              </div>
              <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-700" />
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
