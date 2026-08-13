import React, { useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import {
  RotateCcw,
  Plus,
  Paperclip,
  CheckCircle2,
  DollarSign,
  User,
  Calendar,
  X
} from 'lucide-react';

export const ReimbursementsView = () => {
  const {
    reimbursements,
    departments,
    locations,
    userRole,
    addReimbursement,
    approveReimbursement,
    markReimbursementPaid
  } = useFinance();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [payModalId, setPayModalId] = useState(null);
  const [paidDateInput, setPaidDateInput] = useState(new Date().toISOString().split('T')[0]);
  const [previewReceiptUrl, setPreviewReceiptUrl] = useState(null);

  const [formData, setFormData] = useState({
    employeeName: '',
    amount: '',
    reason: '',
    department: departments[0] || 'Engineering',
    location: locations[0] || 'San Francisco (HQ)',
    receipt: ''
  });

  const handleReceiptUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData(prev => ({ ...prev, receipt: reader.result }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.employeeName || !formData.amount || !formData.reason) {
      alert('Please fill in employee name, claim amount, and reason.');
      return;
    }
    addReimbursement({
      ...formData,
      amount: Number(formData.amount),
      receipt: formData.receipt || 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="%23ecfdf5"/><text x="20" y="100" fill="%23047857" font-size="14" font-weight="bold">Verified Claim Receipt</text></svg>'
    });
    setIsModalOpen(false);
    setFormData({
      employeeName: '',
      amount: '',
      reason: '',
      department: departments[0],
      location: locations[0],
      receipt: ''
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            Employee Reimbursements
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-mono font-bold">
              {reimbursements.length} Claims
            </span>
          </h2>
          <p className="text-xs text-slate-600 font-medium mt-1">
            Out-of-pocket claims logged by Finance staff. CFO approval & payment date tracking.
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="btn btn-primary text-xs shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Log Reimbursement Claim
        </button>
      </div>

      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Claim ID</th>
                <th>Employee Name</th>
                <th>Reason / Description</th>
                <th>Amount</th>
                <th>Dept & Location</th>
                <th>Receipt Proof</th>
                <th>Status</th>
                <th>Payment Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {reimbursements.map(rmb => (
                <tr key={rmb.id}>
                  <td className="font-mono text-xs font-bold text-emerald-700">{rmb.id}</td>
                  <td className="font-bold text-slate-900 flex items-center gap-2">
                    <User className="w-3.5 h-3.5 text-slate-500" />
                    {rmb.employeeName}
                  </td>
                  <td className="text-slate-700 text-xs font-medium">{rmb.reason}</td>
                  <td className="amount-mono text-emerald-700 font-extrabold text-base">
                    ${rmb.amount.toLocaleString()}
                  </td>
                  <td className="text-xs text-slate-700">
                    <p className="font-bold">{rmb.department}</p>
                    <p className="text-[10px] text-slate-500 font-medium">{rmb.location}</p>
                  </td>
                  <td>
                    {rmb.receipt ? (
                      <button
                        onClick={() => setPreviewReceiptUrl(rmb.receipt)}
                        className="flex items-center gap-1 text-xs text-emerald-700 hover:underline font-bold"
                      >
                        <Paperclip className="w-3.5 h-3.5" />
                        Receipt
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">None</span>
                    )}
                  </td>
                  <td>
                    <span className={`badge ${
                      rmb.status === 'Paid' ? 'badge-paid' :
                      rmb.status === 'Approved' ? 'badge-approved' : 'badge-pending'
                    }`}>
                      {rmb.status}
                    </span>
                  </td>
                  <td className="font-mono text-xs text-slate-600 font-medium">
                    {rmb.paidDate || '—'}
                  </td>
                  <td>
                    <div className="flex items-center gap-2">
                      {rmb.status === 'Pending' && userRole === 'cfo' && (
                        <button
                          onClick={() => approveReimbursement(rmb.id)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 hover:bg-emerald-600 hover:text-white text-xs font-bold border border-emerald-300 shadow-xs"
                        >
                          CFO Approve
                        </button>
                      )}

                      {rmb.status === 'Approved' && (
                        <button
                          onClick={() => setPayModalId(rmb.id)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 text-xs font-bold shadow-xs"
                        >
                          Mark Paid
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Log Reimbursement Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <RotateCcw className="w-5 h-5 text-emerald-700" />
                Log Out-of-Pocket Claim (Finance Staff)
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Employee Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Sarah Jenkins"
                    value={formData.employeeName}
                    onChange={(e) => setFormData({ ...formData, employeeName: e.target.value })}
                    className="input-field mt-1"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Claim Amount ($ USD)</label>
                  <input
                    type="number"
                    placeholder="e.g. 450"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    className="input-field mt-1 amount-mono"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 uppercase">Reason / Supporting Expense Details</label>
                <input
                  type="text"
                  placeholder="e.g. Overseas Client Dinner & Taxi Fares"
                  value={formData.reason}
                  onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                  className="input-field mt-1"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Department</label>
                  <select
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="input-field mt-1"
                  >
                    {departments.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Location</label>
                  <select
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                    className="input-field mt-1"
                  >
                    {locations.map(l => <option key={l} value={l}>{l}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 uppercase">Upload Supporting Receipt</label>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleReceiptUpload}
                  className="input-field mt-1 text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
                <button type="button" onClick={() => setIsModalOpen(false)} className="btn btn-secondary text-xs">
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary text-xs">
                  Submit Claim
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Payment Date Modal */}
      {payModalId && (
        <div className="modal-overlay">
          <div className="modal-content p-6 space-y-4 max-w-sm">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-700" />
              Confirm Payment Execution Date
            </h3>

            <div>
              <label className="text-xs font-bold text-slate-700 uppercase">Payment Date</label>
              <input
                type="date"
                value={paidDateInput}
                onChange={(e) => setPaidDateInput(e.target.value)}
                className="input-field mt-1"
              />
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-3">
              <button onClick={() => setPayModalId(null)} className="btn btn-secondary text-xs">
                Cancel
              </button>
              <button
                onClick={() => {
                  markReimbursementPaid(payModalId, paidDateInput);
                  setPayModalId(null);
                }}
                className="btn btn-primary text-xs"
              >
                Confirm Paid
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Receipt Modal */}
      {previewReceiptUrl && (
        <div className="modal-overlay" onClick={() => setPreviewReceiptUrl(null)}>
          <div className="modal-content p-6 max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between border-b border-slate-200 pb-2 mb-4">
              <h3 className="text-sm font-bold text-slate-900">Supporting Claim Receipt</h3>
              <button onClick={() => setPreviewReceiptUrl(null)} className="text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
            </div>
            <img src={previewReceiptUrl} alt="Receipt" className="w-full rounded-lg border border-slate-200" />
          </div>
        </div>
      )}
    </div>
  );
};
