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
  ShieldAlert,
  ArrowRight
} from 'lucide-react';
import {
  MetricCard,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Button,
  Badge,
  Table,
  TableContainer,
  TableHead,
  TableBody,
  TableRow,
  TableHeader,
  TableCell
} from './ui';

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
      <div className="relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-5 bg-gradient-to-br from-[#064e3b] via-[#065f46] to-[#0f766e] p-6 sm:p-7 rounded-2xl shadow-lg shadow-emerald-900/20">
        <div className="pointer-events-none absolute -right-16 -top-24 w-72 h-72 rounded-full bg-emerald-300/20 blur-3xl" />
        <div className="pointer-events-none absolute right-40 -bottom-24 w-56 h-56 rounded-full bg-teal-300/20 blur-3xl" />
        <div className="relative">
          <span className="inline-flex items-center gap-1.5 text-[10px] px-2.5 py-1 rounded-full bg-white/10 text-emerald-100 ring-1 ring-white/20 font-bold uppercase tracking-wider">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
            Live Analytics
          </span>
          <h3 className="mt-3 text-2xl sm:text-3xl font-extrabold text-white tracking-tight">CFO Executive Overview</h3>
          <p className="text-sm text-emerald-100/85 font-medium mt-1 max-w-xl">
            Real-time financial status, gross profit/loss calculations, expense control, and approval pipelines.
          </p>
          <div className="mt-4 flex flex-wrap items-baseline gap-2">
            <span className="text-xs font-semibold text-emerald-200/70 uppercase tracking-wider">Net profit</span>
            <span className={`text-xl font-extrabold font-mono ${netGrossProfit >= 0 ? 'text-emerald-200' : 'text-rose-200'}`}>${netGrossProfit.toLocaleString()}</span>
            <span className="text-xs font-bold text-white/90 bg-white/15 px-2.5 py-0.5 rounded-full">{grossMarginPercent}% margin</span>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="relative flex flex-wrap items-center gap-2.5">
          <Button
            onClick={() => setActiveTab('expenses')}
            variant="secondary"
            size="sm"
            icon={PlusCircle}
            className="shadow-md font-bold"
          >
            Log Expense
          </Button>
          <Button
            onClick={() => setActiveTab('client-invoices')}
            variant="ghost"
            size="sm"
            icon={ArrowDownRight}
            className="text-white ring-1 ring-white/25 hover:bg-white/15 hover:text-white"
          >
            Log Revenue Payment
          </Button>
        </div>
      </div>

      {/* KPI Metric Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Client Revenue */}
        <MetricCard
          title="Client Revenue Received"
          value={`$${totalRevenue.toLocaleString()}`}
          icon={TrendingUp}
          color="emerald"
          trend="+12.4%"
          trendUp={true}
          subtext="Recorded receipts"
          onClick={() => setActiveTab('client-invoices')}
        />

        {/* Total Costs */}
        <MetricCard
          title="Total Operational Spend"
          value={`$${totalCosts.toLocaleString()}`}
          icon={TrendingDown}
          color="rose"
          trendUp={false}
          subtext="Expenses + Procurement + Payroll"
          onClick={() => setActiveTab('expenses')}
        />

        {/* Net Gross Profit */}
        <MetricCard
          title="Net Gross Profit"
          value={`$${netGrossProfit.toLocaleString()}`}
          icon={DollarSign}
          color={netGrossProfit >= 0 ? 'teal' : 'rose'}
          trend={`${grossMarginPercent}% margin`}
          trendUp={netGrossProfit >= 0}
          subtext="Current fiscal period"
        />

        {/* Pending Approvals */}
        <MetricCard
          title="Pending Approvals"
          value={pendingApprovalsCount}
          icon={Clock}
          color="amber"
          subtext="Expenses, Claims, Procurement"
          onClick={() => setActiveTab('expenses')}
        />
      </div>

      {/* Warning Banners */}
      {overbudgetDepartments.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="text-xs font-bold uppercase tracking-wider text-amber-800">Budget Overage Flag (Non-Blocking)</h4>
            <p className="text-xs text-amber-900/90 font-medium">
              The following departments have exceeded their target budget allocation. Per v1 policy, transactions are logged but flagged:
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {overbudgetDepartments.map(dept => (
                <span key={dept.id} className="text-[11px] px-2.5 py-0.5 rounded-lg bg-amber-100 border border-amber-300 text-amber-900 font-semibold">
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
          <Card hoverable className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">Operational Cost Distribution</h3>
              <span className="text-xs font-mono text-slate-600 font-bold">Total: ${totalCosts.toLocaleString()}</span>
            </div>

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
                  <span className="text-slate-900 font-mono font-bold">${totalApprovedExpenses.toLocaleString()} ({(totalCosts > 0 ? (totalApprovedExpenses / totalCosts) * 100 : 0).toFixed(1)}%)</span>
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
                  <span className="text-slate-900 font-mono font-bold">${totalProcurementSpend.toLocaleString()} ({(totalCosts > 0 ? (totalProcurementSpend / totalCosts) * 100 : 0).toFixed(1)}%)</span>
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
                  <span className="text-slate-900 font-mono font-bold">${totalPayrollSpend.toLocaleString()} ({(totalCosts > 0 ? (totalPayrollSpend / totalCosts) * 100 : 0).toFixed(1)}%)</span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-800 rounded-full transition-all duration-500"
                    style={{ width: `${totalCosts > 0 ? (totalPayrollSpend / totalCosts) * 100 : 0}%` }}
                  />
                </div>
              </div>
            </div>
          </Card>

          {/* Active Projects Status Widget */}
          <Card hoverable className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">Internal Projects Cost Summary</h3>
              <button
                onClick={() => setActiveTab('projects')}
                className="text-xs font-bold text-emerald-700 hover:text-emerald-800 transition-colors inline-flex items-center gap-1"
              >
                <span>View All ({projects.length})</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <TableContainer>
              <Table>
                <TableHead>
                  <tr>
                    <TableHeader>Project Name</TableHeader>
                    <TableHeader>Department</TableHeader>
                    <TableHeader>Target Budget</TableHeader>
                    <TableHeader>Status</TableHeader>
                  </tr>
                </TableHead>
                <TableBody>
                  {projects.slice(0, 4).map(p => (
                    <TableRow key={p.id}>
                      <TableCell className="font-bold text-slate-900">{p.name}</TableCell>
                      <TableCell className="text-slate-600 font-medium">{p.department}</TableCell>
                      <TableCell className="font-mono text-emerald-700 font-extrabold">${p.targetBudget.toLocaleString()}</TableCell>
                      <TableCell>
                        <Badge variant="ongoing" dot>{p.status}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>
        </div>

        {/* Sidebar Status Widgets Column */}
        <div className="space-y-6">
          {/* Executive Quick Actions */}
          <Card className="p-5 space-y-3">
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
          </Card>

          {/* Pending Approval Inbox Quick Widget */}
          <Card className="p-5">
            <h3 className="text-xs font-extrabold text-slate-500 uppercase tracking-wider mb-3 flex items-center justify-between">
              <span>Pending Action Inbox</span>
              <Badge variant="pending" size="sm">{pendingApprovalsCount}</Badge>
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
                    <Button
                      size="xs"
                      variant="primary"
                      onClick={() => setActiveTab('expenses')}
                    >
                      Review
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

export default DashboardView;
