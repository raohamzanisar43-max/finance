import React, { useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import {
  TrendingUp,
  Download,
  Building2,
  MapPin,
  FolderGit2,
  PieChart,
  FileSpreadsheet,
  CheckCircle2
} from 'lucide-react';

export const ReportsView = () => {
  const {
    departments,
    locations,
    projects,
    expenses,
    procurement,
    payroll,
    clientInvoices,
    totalRevenue,
    totalCosts,
    netGrossProfit,
    grossMarginPercent
  } = useFinance();

  const [reportView, setReportView] = useState('department');

  const getDeptFinancials = (deptName) => {
    const exp = expenses.filter(e => e.department === deptName && e.status === 'Approved').reduce((a, b) => a + Number(b.amount || 0), 0);
    const prc = procurement.filter(p => p.department === deptName && p.cfoApproval === 'Approved').reduce((a, b) => a + Number(b.estimatedCost || 0), 0);
    const pay = payroll.filter(p => p.department === deptName).reduce((a, b) => a + Number(b.grossSalary || 0), 0);
    const totalCost = exp + prc + pay;

    const deptProjects = projects.filter(p => p.department === deptName).map(p => p.name);
    const rev = clientInvoices.filter(c => deptProjects.includes(c.linkedProject)).reduce((a, b) => a + Number(b.amount || 0), 0);

    return { exp, prc, pay, totalCost, rev, net: rev - totalCost };
  };

  const getLocFinancials = (locName) => {
    const exp = expenses.filter(e => e.location === locName && e.status === 'Approved').reduce((a, b) => a + Number(b.amount || 0), 0);
    const prc = procurement.filter(p => p.location === locName && p.cfoApproval === 'Approved').reduce((a, b) => a + Number(b.estimatedCost || 0), 0);
    const pay = payroll.filter(p => p.location === locName).reduce((a, b) => a + Number(b.grossSalary || 0), 0);
    const totalCost = exp + prc + pay;

    const locProjects = projects.filter(p => p.location === locName).map(p => p.name);
    const rev = clientInvoices.filter(c => locProjects.includes(c.linkedProject)).reduce((a, b) => a + Number(b.amount || 0), 0);

    return { exp, prc, pay, totalCost, rev, net: rev - totalCost };
  };

  const exportToCSV = () => {
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Category/Segment,Client Revenue ($),Expenses ($),Procurement ($),Payroll ($),Total Cost ($),Net Gross Profit ($)\n";

    if (reportView === 'department') {
      departments.forEach(d => {
        const f = getDeptFinancials(d);
        csvContent += `"${d}",${f.rev},${f.exp},${f.prc},${f.pay},${f.totalCost},${f.net}\n`;
      });
    } else {
      locations.forEach(l => {
        const f = getLocFinancials(l);
        csvContent += `"${l}",${f.rev},${f.exp},${f.prc},${f.pay},${f.totalCost},${f.net}\n`;
      });
    }

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Finance_Portal_Gross_Profit_Loss_${reportView}_Report.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            Gross Profit & Loss Financial Reports
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-mono font-bold">
              Section 3.9 Executive Reporting
            </span>
          </h2>
          <p className="text-xs text-slate-600 font-medium mt-1">
            Client revenue received minus associated operational costs (expenses, procurement, payroll). Filterable by department & location.
          </p>
        </div>

        <button
          onClick={exportToCSV}
          className="btn btn-primary text-xs shadow-sm flex items-center gap-2"
        >
          <Download className="w-4 h-4" />
          Export Report to CSV
        </button>
      </div>

      {/* High Level Executive Statement Card */}
      <div className="glass-card p-6 border border-emerald-200 bg-gradient-to-r from-emerald-50 via-teal-50/50 to-white shadow-xs">
        <h3 className="text-xs font-extrabold text-emerald-900 uppercase tracking-wider mb-4">Enterprise Consolidated P&L Summary</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
          <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-xs">
            <p className="text-[10px] text-slate-500 font-bold uppercase">Gross Revenue Received</p>
            <p className="text-xl font-extrabold text-emerald-700 amount-mono mt-1">${totalRevenue.toLocaleString()}</p>
          </div>
          <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-xs">
            <p className="text-[10px] text-slate-500 font-bold uppercase">Total Operational Costs</p>
            <p className="text-xl font-extrabold text-rose-700 amount-mono mt-1">${totalCosts.toLocaleString()}</p>
          </div>
          <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-xs">
            <p className="text-[10px] text-slate-500 font-bold uppercase">Net Gross Profit</p>
            <p className={`text-xl font-extrabold amount-mono mt-1 ${netGrossProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
              ${netGrossProfit.toLocaleString()}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-xs">
            <p className="text-[10px] text-slate-500 font-bold uppercase">Gross Profit Margin</p>
            <p className="text-xl font-extrabold text-slate-900 font-mono mt-1">{grossMarginPercent}%</p>
          </div>
        </div>
      </div>

      {/* Segment Switcher */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
        <button
          onClick={() => setReportView('department')}
          className={`px-4 py-2 rounded-lg text-xs font-extrabold transition-all ${
            reportView === 'department'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
              : 'text-slate-600 hover:text-slate-900 bg-white border border-slate-200'
          }`}
        >
          View P&L by Department
        </button>
        <button
          onClick={() => setReportView('location')}
          className={`px-4 py-2 rounded-lg text-xs font-extrabold transition-all ${
            reportView === 'location'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
              : 'text-slate-600 hover:text-slate-900 bg-white border border-slate-200'
          }`}
        >
          View P&L by Location Branch
        </button>
      </div>

      {/* Breakdown Table */}
      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="custom-table">
            <thead>
              <tr>
                <th>{reportView === 'department' ? 'Department' : 'Location Branch'}</th>
                <th>Client Revenue ($)</th>
                <th>Expenses ($)</th>
                <th>Procurement ($)</th>
                <th>Payroll ($)</th>
                <th>Total Cost ($)</th>
                <th>Net Gross Profit ($)</th>
              </tr>
            </thead>
            <tbody>
              {reportView === 'department' ? (
                departments.map(d => {
                  const fin = getDeptFinancials(d);
                  return (
                    <tr key={d}>
                      <td className="font-extrabold text-slate-900 flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-emerald-700" />
                        {d}
                      </td>
                      <td className="amount-mono text-emerald-700 font-extrabold">${fin.rev.toLocaleString()}</td>
                      <td className="amount-mono text-slate-700 font-semibold">${fin.exp.toLocaleString()}</td>
                      <td className="amount-mono text-slate-700 font-semibold">${fin.prc.toLocaleString()}</td>
                      <td className="amount-mono text-slate-700 font-semibold">${fin.pay.toLocaleString()}</td>
                      <td className="amount-mono text-rose-700 font-extrabold">${fin.totalCost.toLocaleString()}</td>
                      <td className={`amount-mono font-extrabold text-base ${fin.net >= 0 ? 'text-emerald-700' : 'text-amber-700'}`}>
                        ${fin.net.toLocaleString()}
                      </td>
                    </tr>
                  );
                })
              ) : (
                locations.map(l => {
                  const fin = getLocFinancials(l);
                  return (
                    <tr key={l}>
                      <td className="font-extrabold text-slate-900 flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-emerald-700" />
                        {l}
                      </td>
                      <td className="amount-mono text-emerald-700 font-extrabold">${fin.rev.toLocaleString()}</td>
                      <td className="amount-mono text-slate-700 font-semibold">${fin.exp.toLocaleString()}</td>
                      <td className="amount-mono text-slate-700 font-semibold">${fin.prc.toLocaleString()}</td>
                      <td className="amount-mono text-slate-700 font-semibold">${fin.pay.toLocaleString()}</td>
                      <td className="amount-mono text-rose-700 font-extrabold">${fin.totalCost.toLocaleString()}</td>
                      <td className={`amount-mono font-extrabold text-base ${fin.net >= 0 ? 'text-emerald-700' : 'text-amber-700'}`}>
                        ${fin.net.toLocaleString()}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
