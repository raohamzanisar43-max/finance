import React, { useState } from 'react';
import { ImportButton } from './ImportButton';
import { formatPKR } from '../utils/currency';
import { useFinance } from '../context/FinanceContext';
import {
  PieChart,
  Edit2,
  AlertTriangle,
  CheckCircle2,
  Building2,
  MapPin,
  ShieldAlert,
  Info,
  FolderGit2,
  Plus,
  X
} from 'lucide-react';

export const BudgetingView = () => {
  const {
    budgets,
    expenses,
    procurement,
    payroll,
    projects,
    departments,
    locations,
    userRole,
    setBudgetAmount,
    addBudget
  } = useFinance();

  const [activeTab, setActiveTab] = useState('department');
  const [editingBudget, setEditingBudget] = useState(null);
  const [newBudgetAmount, setNewBudgetAmount] = useState('');
  const [showTaxStub, setShowTaxStub] = useState(false);
  const [isNewOpen, setIsNewOpen] = useState(false);
  const [newBudget, setNewBudget] = useState({ type: 'department', name: '', amount: '' });
  const canManage = ['cfo', 'admin'].includes(userRole);

  const nameOptions = {
    department: departments,
    location: locations,
    project: projects.map(p => p.name),
  };

  const submitNewBudget = async (e) => {
    e.preventDefault();
    const saved = await addBudget({ ...newBudget, amount: Number(newBudget.amount) });
    if (!saved) return;
    setActiveTab(newBudget.type);
    setIsNewOpen(false);
    setNewBudget({ type: newBudget.type, name: '', amount: '' });
  };

  const calculateSpend = (type, name) => {
    let exp = 0;
    let prc = 0;
    let pay = 0;

    if (type === 'department') {
      exp = expenses.filter(e => e.department === name && e.status === 'Approved').reduce((a, b) => a + Number(b.amount || 0), 0);
      prc = procurement.filter(p => p.department === name && p.cfoApproval === 'Approved').reduce((a, b) => a + Number(b.estimatedCost || 0), 0);
      pay = payroll.filter(p => p.department === name).reduce((a, b) => a + Number(b.grossSalary || 0), 0);
    } else if (type === 'project') {
      exp = expenses.filter(e => e.project === name && e.status === 'Approved').reduce((a, b) => a + Number(b.amount || 0), 0);
      prc = procurement.filter(p => p.project === name && p.cfoApproval === 'Approved').reduce((a, b) => a + Number(b.estimatedCost || 0), 0);
    } else if (type === 'location') {
      exp = expenses.filter(e => e.location === name && e.status === 'Approved').reduce((a, b) => a + Number(b.amount || 0), 0);
      prc = procurement.filter(p => p.location === name && p.cfoApproval === 'Approved').reduce((a, b) => a + Number(b.estimatedCost || 0), 0);
      pay = payroll.filter(p => p.location === name).reduce((a, b) => a + Number(b.grossSalary || 0), 0);
    }

    return { exp, prc, pay, total: exp + prc + pay };
  };

  const filteredBudgets = budgets.filter(b => b.type === activeTab);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            Budgeting & Financial Controls
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-mono font-bold">
              CFO Controlled
            </span>
          </h2>
          <p className="text-xs text-slate-600 font-medium mt-1">
            Define departmental & location spending limits. Soft-flag overage alerts without blocking operational flow.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManage && <ImportButton dataset="budgets" label="Budgets" />}
          {canManage && (
            <button
              onClick={() => {
                setNewBudget({ type: activeTab, name: '', amount: '' });
                setIsNewOpen(true);
              }}
              className="btn btn-primary text-xs shadow-sm"
            >
              <Plus className="w-4 h-4" />
              New Budget
            </button>
          )}
          <button
            onClick={() => setShowTaxStub(true)}
            className="btn btn-secondary text-xs shadow-xs"
          >
            <Info className="w-4 h-4 text-emerald-700" />
            Extensibility Architecture (Tax Rules Engine)
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
        <button
          onClick={() => setActiveTab('department')}
          className={`px-4 py-2 rounded-lg text-xs font-extrabold transition-all ${
            activeTab === 'department'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
              : 'text-slate-600 hover:text-slate-900 bg-white border border-slate-200'
          }`}
        >
          Departmental Budgets
        </button>
        <button
          onClick={() => setActiveTab('location')}
          className={`px-4 py-2 rounded-lg text-xs font-extrabold transition-all ${
            activeTab === 'location'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
              : 'text-slate-600 hover:text-slate-900 bg-white border border-slate-200'
          }`}
        >
          Location Budgets
        </button>
        <button
          onClick={() => setActiveTab('project')}
          className={`px-4 py-2 rounded-lg text-xs font-extrabold transition-all ${
            activeTab === 'project'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
              : 'text-slate-600 hover:text-slate-900 bg-white border border-slate-200'
          }`}
        >
          Project Budgets
        </button>
      </div>

      {filteredBudgets.length === 0 && (
        <div className="glass-card p-10 text-center text-sm text-slate-500 font-medium">
          No {activeTab} budgets yet.{canManage ? ' Use "New Budget" to add one.' : ''}
        </div>
      )}

      {/* New Budget Modal */}
      {isNewOpen && (
        <div className="modal-overlay" onClick={() => setIsNewOpen(false)}>
          <form
            onSubmit={submitNewBudget}
            className="modal-content p-6 space-y-4"
            style={{ maxWidth: '28rem' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900">Create Budget</h3>
              <button type="button" onClick={() => setIsNewOpen(false)} aria-label="Close" className="p-1 text-slate-500 hover:text-slate-900">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 uppercase">Budget Type<span className="text-rose-500"> *</span></label>
              <select
                required
                value={newBudget.type}
                onChange={(e) => setNewBudget({ type: e.target.value, name: '', amount: newBudget.amount })}
                className="input-field mt-1"
              >
                <option value="department">Department</option>
                <option value="location">Location</option>
                <option value="project">Project</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 uppercase">Name<span className="text-rose-500"> *</span></label>
              <select
                required
                value={newBudget.name}
                onChange={(e) => setNewBudget({ ...newBudget, name: e.target.value })}
                className="input-field mt-1"
              >
                <option value="">Select…</option>
                {nameOptions[newBudget.type].map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 uppercase">Budget Limit (PKR)<span className="text-rose-500"> *</span></label>
              <input
                type="number"
                required
                min="0"
                step="any"
                value={newBudget.amount}
                onChange={(e) => setNewBudget({ ...newBudget, amount: e.target.value })}
                className="input-field mt-1 amount-mono"
                placeholder="e.g. 5000000"
              />
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-3">
              <button type="button" onClick={() => setIsNewOpen(false)} className="btn btn-secondary text-xs">Cancel</button>
              <button type="submit" className="btn btn-primary text-xs">Create Budget</button>
            </div>
          </form>
        </div>
      )}

      {/* Budget Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {filteredBudgets.map(b => {
          const spendObj = calculateSpend(b.type, b.name);
          const percentUsed = b.amount > 0 ? (spendObj.total / b.amount) * 100 : 0;
          const isOver = spendObj.total > b.amount;

          return (
            <div key={b.id} className={`glass-card p-6 space-y-4 ${isOver ? 'border-amber-300 bg-amber-50/20' : 'border-slate-200'}`}>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                    {b.type === 'department' ? <Building2 className="w-4 h-4 text-emerald-700" /> : b.type === 'project' ? <FolderGit2 className="w-4 h-4 text-emerald-700" /> : <MapPin className="w-4 h-4 text-emerald-700" />}
                    {b.name}
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">Budget ID: {b.id}</p>
                </div>

                {['cfo', 'admin'].includes(userRole) && (
                  <button
                    onClick={() => {
                      setEditingBudget(b);
                      setNewBudgetAmount(b.amount);
                    }}
                    className="p-2 rounded-lg bg-slate-100 hover:bg-emerald-100 hover:text-emerald-800 text-slate-600 transition-colors border border-slate-200"
                    title="Edit Budget Limit"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Progress Meter */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-slate-600">Actual Spend vs. Budget Limit</span>
                  <span className={`amount-mono ${isOver ? 'text-amber-800' : 'text-slate-900'}`}>
                    {formatPKR(spendObj.total)} / {formatPKR(b.amount)} ({percentUsed.toFixed(1)}%)
                  </span>
                </div>
                <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden p-0.5 border border-slate-200">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isOver ? 'bg-amber-500' : percentUsed > 80 ? 'bg-amber-400' : 'bg-emerald-600'
                    }`}
                    style={{ width: `${Math.min(percentUsed, 100)}%` }}
                  />
                </div>
              </div>

              {/* Breakdown Pills */}
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 text-center">
                  <p className="text-[10px] text-slate-500 font-bold">Expenses</p>
                  <p className="text-xs font-mono text-emerald-800 font-bold">{formatPKR(spendObj.exp)}</p>
                </div>
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 text-center">
                  <p className="text-[10px] text-slate-500 font-bold">Procurement</p>
                  <p className="text-xs font-mono text-emerald-800 font-bold">{formatPKR(spendObj.prc)}</p>
                </div>
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 text-center">
                  <p className="text-[10px] text-slate-500 font-bold">Payroll</p>
                  <p className="text-xs font-mono text-emerald-800 font-bold">{formatPKR(spendObj.pay)}</p>
                </div>
              </div>

              {/* Soft Warning Banner */}
              {isOver && (
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2 font-medium">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Soft Flag: Spend exceeds budget limit by {formatPKR((spendObj.total - b.amount))}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Edit Budget Modal */}
      {editingBudget && (
        <div className="modal-overlay">
          <div className="modal-content p-6 space-y-4 max-w-sm">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Edit2 className="w-4 h-4 text-emerald-700" />
              Set Budget Limit for {editingBudget.name}
            </h3>

            <div>
              <label className="text-xs font-bold text-slate-700 uppercase">Target Budget (PKR)</label>
              <input
                type="number"
                value={newBudgetAmount}
                onChange={(e) => setNewBudgetAmount(e.target.value)}
                className="input-field mt-1 amount-mono"
              />
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-3">
              <button onClick={() => setEditingBudget(null)} className="btn btn-secondary text-xs">
                Cancel
              </button>
              <button
                onClick={async () => {
                  const saved = await setBudgetAmount(editingBudget.id, newBudgetAmount);
                  if (saved) setEditingBudget(null);
                }}
                className="btn btn-primary text-xs"
              >
                Save Budget
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tax Rules Architecture Modal */}
      {showTaxStub && (
        <div className="modal-overlay">
          <div className="modal-content p-6 space-y-4 max-w-lg">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-emerald-700" />
                Section 3.10 Compliance Architecture
              </h3>
              <button onClick={() => setShowTaxStub(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs space-y-3 text-slate-700 font-medium">
              <p>
                <strong>Future Tax Engine Readiness:</strong> In v1, tax calculations are explicitly out of scope. However, the data model is pre-structured with decoupled schema fields:
              </p>
              <ul className="list-disc pl-4 space-y-1 text-slate-600 font-mono">
                <li>amount_net (Base gross expense/salary)</li>
                <li>tax_jurisdiction_id (State / Country tax rate stub)</li>
                <li>deduction_rules (FICA, Medicare, VAT, Corp Tax)</li>
              </ul>
              <p className="text-[11px] text-slate-500 italic">
                When tax rules are enabled in v2, no database rebuilds or schema migrations will be required.
              </p>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-200">
              <button onClick={() => setShowTaxStub(false)} className="btn btn-secondary text-xs">
                Close Architecture Brief
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
