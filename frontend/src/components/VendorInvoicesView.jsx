import React, { useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import {
  FileSpreadsheet,
  Plus,
  AlertCircle,
  CheckCircle2,
  Calendar,
  Building,
  DollarSign,
  X
} from 'lucide-react';

export const VendorInvoicesView = () => {
  const {
    vendorInvoices,
    procurement,
    addVendorInvoice,
    markVendorInvoicePaid,
    overdueVendorInvoicesCount
  } = useFinance();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    vendorName: '',
    amount: '',
    dueDate: '',
    linkedProcurementId: '',
    description: ''
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.vendorName || !formData.amount || !formData.dueDate) {
      alert('Please fill in vendor name, amount, and due date.');
      return;
    }
    addVendorInvoice({
      ...formData,
      amount: Number(formData.amount)
    });
    setIsModalOpen(false);
    setFormData({
      vendorName: '',
      amount: '',
      dueDate: '',
      linkedProcurementId: '',
      description: ''
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            Vendor Invoices (Money Out)
            {overdueVendorInvoicesCount > 0 && (
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300 font-mono font-bold">
                {overdueVendorInvoicesCount} Overdue Alert
              </span>
            )}
          </h2>
          <p className="text-xs text-slate-600 font-medium mt-1">
            Log vendor invoices received. Automatic payment due date tracking & overdue alerting.
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="btn btn-primary text-xs shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Log Vendor Invoice
        </button>
      </div>

      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Invoice ID</th>
                <th>Vendor & Description</th>
                <th>Amount</th>
                <th>Due Date</th>
                <th>Linked Order</th>
                <th>Payment Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {vendorInvoices.map(inv => (
                <tr key={inv.id}>
                  <td className="font-mono text-xs font-bold text-emerald-700">{inv.id}</td>
                  <td>
                    <div>
                      <p className="font-bold text-slate-900">{inv.vendorName}</p>
                      <p className="text-xs text-slate-500 font-medium">{inv.description || 'Vendor Payable'}</p>
                    </div>
                  </td>
                  <td className="amount-mono text-slate-900 font-extrabold text-base">
                    ${inv.amount.toLocaleString()}
                  </td>
                  <td className="font-mono text-xs text-slate-700 font-bold">
                    {inv.dueDate}
                  </td>
                  <td className="text-xs text-emerald-800 font-mono font-bold">
                    {inv.linkedProcurementId || '—'}
                  </td>
                  <td>
                    <span className={`badge ${
                      inv.status === 'Paid' ? 'badge-paid' :
                      inv.status === 'Overdue' ? 'badge-overdue' : 'badge-unpaid'
                    }`}>
                      {inv.status}
                    </span>
                  </td>
                  <td>
                    {inv.status !== 'Paid' && (
                      <button
                        onClick={() => markVendorInvoicePaid(inv.id)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 hover:bg-emerald-600 hover:text-white text-xs font-bold border border-emerald-300 transition-colors shadow-xs"
                      >
                        Mark Invoice Paid
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Log Vendor Invoice Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-emerald-700" />
                Log Received Vendor Invoice
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Vendor Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Slack Technologies Inc"
                    value={formData.vendorName}
                    onChange={(e) => setFormData({ ...formData, vendorName: e.target.value })}
                    className="input-field mt-1"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Invoice Amount ($ USD)</label>
                  <input
                    type="number"
                    placeholder="e.g. 8200"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    className="input-field mt-1 amount-mono"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Payment Due Date</label>
                  <input
                    type="date"
                    value={formData.dueDate}
                    onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                    className="input-field mt-1 font-mono"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Link Procurement Record</label>
                  <select
                    value={formData.linkedProcurementId}
                    onChange={(e) => setFormData({ ...formData, linkedProcurementId: e.target.value })}
                    className="input-field mt-1"
                  >
                    <option value="">None / Standalone Invoice</option>
                    {procurement.map(p => <option key={p.id} value={p.id}>{p.id} - {p.item}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 uppercase">Description / Notes</label>
                <input
                  type="text"
                  placeholder="e.g. Enterprise License Annual Renewal Invoice"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="input-field mt-1"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
                <button type="button" onClick={() => setIsModalOpen(false)} className="btn btn-secondary text-xs">
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary text-xs">
                  Log Invoice
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
