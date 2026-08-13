import React, { useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import {
  ArrowDownLeft,
  Plus,
  Building,
  Calendar,
  CheckCircle2,
  TrendingUp,
  X
} from 'lucide-react';

export const ClientInvoicesView = () => {
  const {
    clientInvoices,
    projects,
    addClientInvoice,
    totalRevenue
  } = useFinance();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    clientName: '',
    amount: '',
    paymentDate: new Date().toISOString().split('T')[0],
    linkedProject: projects[0]?.name || '',
    notes: ''
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.clientName || !formData.amount || !formData.paymentDate) {
      alert('Please fill in client name, amount, and payment date.');
      return;
    }
    addClientInvoice({
      ...formData,
      amount: Number(formData.amount)
    });
    setIsModalOpen(false);
    setFormData({
      clientName: '',
      amount: '',
      paymentDate: new Date().toISOString().split('T')[0],
      linkedProject: projects[0]?.name || '',
      notes: ''
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            Client Invoicing & Revenue (Money In)
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-mono font-bold">
              Recorded Post-Payment
            </span>
          </h2>
          <p className="text-xs text-slate-600 font-medium mt-1">
            Section 3.7: Client payments logged upon receipt. Revenue feeds directly into Gross Profit/Loss metrics.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs shadow-xs">
            <span className="text-slate-500 font-medium">Total Recorded Revenue: </span>
            <span className="amount-mono text-emerald-700 font-extrabold">${totalRevenue.toLocaleString()}</span>
          </div>

          <button
            onClick={() => setIsModalOpen(true)}
            className="btn btn-primary text-xs shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Log Received Client Payment
          </button>
        </div>
      </div>

      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Receipt ID</th>
                <th>Client Name</th>
                <th>Payment Received ($)</th>
                <th>Date Payment Received</th>
                <th>Linked Project</th>
                <th>Payment Status</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {clientInvoices.map(cli => (
                <tr key={cli.id}>
                  <td className="font-mono text-xs font-bold text-emerald-700">{cli.id}</td>
                  <td className="font-bold text-slate-900">{cli.clientName}</td>
                  <td className="amount-mono text-emerald-700 font-extrabold text-base">
                    +${cli.amount.toLocaleString()}
                  </td>
                  <td className="font-mono text-xs text-slate-700 font-bold">{cli.paymentDate}</td>
                  <td className="text-xs text-emerald-800 font-bold">{cli.linkedProject || 'General Client Revenue'}</td>
                  <td>
                    <span className="badge badge-paid flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                      Paid & Cleared
                    </span>
                  </td>
                  <td className="text-xs text-slate-600 font-medium">{cli.notes || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Log Client Payment Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <ArrowDownLeft className="w-5 h-5 text-emerald-700" />
                Log Received Client Payment (Money In)
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Client Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Apex Capital Partners"
                    value={formData.clientName}
                    onChange={(e) => setFormData({ ...formData, clientName: e.target.value })}
                    className="input-field mt-1"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Payment Amount Received ($ USD)</label>
                  <input
                    type="number"
                    placeholder="e.g. 185000"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    className="input-field mt-1 amount-mono"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Date Payment Received</label>
                  <input
                    type="date"
                    value={formData.paymentDate}
                    onChange={(e) => setFormData({ ...formData, paymentDate: e.target.value })}
                    className="input-field mt-1 font-mono"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Associated Internal Project</label>
                  <select
                    value={formData.linkedProject}
                    onChange={(e) => setFormData({ ...formData, linkedProject: e.target.value })}
                    className="input-field mt-1"
                  >
                    <option value="">General Client Revenue</option>
                    {projects.map(p => <option key={p.id} value={p.name}>{p.name}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 uppercase">Transaction Description / Milestone Notes</label>
                <input
                  type="text"
                  placeholder="e.g. Phase 1 Cloud Migration Milestone Settlement Received"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="input-field mt-1"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
                <button type="button" onClick={() => setIsModalOpen(false)} className="btn btn-secondary text-xs">
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary text-xs">
                  Record Revenue Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
