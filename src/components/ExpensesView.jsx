import React, { useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import {
  Plus,
  Filter,
  CheckCircle2,
  XCircle,
  Eye,
  Paperclip,
  FileText,
  Building,
  MapPin,
  Clock,
  ShieldCheck,
  X
} from 'lucide-react';

export const ExpensesView = () => {
  const {
    expenses,
    departments,
    locations,
    categories,
    projects,
    userRole,
    addExpense,
    approveExpense,
    rejectExpense
  } = useFinance();

  const [filterCategory, setFilterCategory] = useState('All');
  const [filterStatus, setFilterStatus] = useState('All');
  const [filterDepartment, setFilterDepartment] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [previewReceiptUrl, setPreviewReceiptUrl] = useState(null);

  const [formData, setFormData] = useState({
    category: categories[0] || 'Software Licenses',
    description: '',
    amount: '',
    department: departments[0] || 'Engineering',
    location: locations[0] || 'San Francisco (HQ)',
    project: projects[0]?.name || 'Cloud Infrastructure Upgrade',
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
    if (!formData.description || !formData.amount) {
      alert('Please fill in expense description and amount.');
      return;
    }
    addExpense({
      ...formData,
      amount: Number(formData.amount),
      receipt: formData.receipt || 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="%23ecfdf5"/><text x="20" y="100" fill="%23047857" font-size="14" font-weight="bold">Verified Receipt Proof</text></svg>'
    });
    setIsModalOpen(false);
    setFormData({
      category: categories[0],
      description: '',
      amount: '',
      department: departments[0],
      location: locations[0],
      project: projects[0]?.name || '',
      receipt: ''
    });
  };

  const filteredExpenses = expenses.filter(exp => {
    const matchesCategory = filterCategory === 'All' || exp.category === filterCategory;
    const matchesStatus = filterStatus === 'All' || exp.status === filterStatus;
    const matchesDepartment = filterDepartment === 'All' || exp.department === filterDepartment;
    const matchesSearch = exp.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          exp.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          exp.category.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesStatus && matchesDepartment && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            Expense Management
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-mono font-bold">
              {expenses.length} Records
            </span>
          </h2>
          <p className="text-xs text-slate-600 font-medium mt-1">
            Log and track internal company expenses. Multi-tier approval routing (Manager → CFO).
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="btn btn-primary text-xs shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Log New Expense Record
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[280px]">
          <input
            type="text"
            placeholder="Search expenses by ID, category, or description..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input-field max-w-sm"
          />

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="input-field w-auto font-medium"
          >
            <option value="All">All Statuses</option>
            <option value="Pending">Pending Approval</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
          </select>

          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="input-field w-auto font-medium"
          >
            <option value="All">All Categories</option>
            {categories.map(c => <option key={c} value={c}>{c}</option>)}
          </select>

          <select
            value={filterDepartment}
            onChange={(e) => setFilterDepartment(e.target.value)}
            className="input-field w-auto font-medium"
          >
            <option value="All">All Departments</option>
            {departments.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
      </div>

      {/* Expense Table */}
      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Expense ID</th>
                <th>Category & Description</th>
                <th>Amount</th>
                <th>Dept & Location</th>
                <th>Project</th>
                <th>Receipt</th>
                <th>Approval Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredExpenses.length === 0 ? (
                <tr>
                  <td colSpan="8" className="text-center py-8 text-slate-500 text-xs">
                    No expense records found matching current filters.
                  </td>
                </tr>
              ) : (
                filteredExpenses.map(exp => (
                  <tr key={exp.id}>
                    <td className="font-mono text-xs font-bold text-emerald-700">{exp.id}</td>
                    <td>
                      <div>
                        <p className="font-bold text-slate-900">{exp.description}</p>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold border border-slate-200">
                          {exp.category}
                        </span>
                      </div>
                    </td>
                    <td className="amount-mono text-slate-900 text-base font-extrabold">
                      ${exp.amount.toLocaleString()}
                    </td>
                    <td>
                      <div className="text-xs text-slate-700">
                        <p className="font-bold">{exp.department}</p>
                        <p className="text-[10px] text-slate-500 font-medium">{exp.location}</p>
                      </div>
                    </td>
                    <td>
                      <span className="text-xs text-emerald-800 font-bold">{exp.project || 'General'}</span>
                    </td>
                    <td>
                      {exp.receipt ? (
                        <button
                          onClick={() => setPreviewReceiptUrl(exp.receipt)}
                          className="flex items-center gap-1 text-xs text-emerald-700 hover:text-emerald-800 font-bold underline"
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                          View Receipt
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">None</span>
                      )}
                    </td>
                    <td>
                      <div className="space-y-1">
                        <span className={`badge ${
                          exp.status === 'Approved' ? 'badge-approved' :
                          exp.status === 'Rejected' ? 'badge-rejected' : 'badge-pending'
                        }`}>
                          {exp.status}
                        </span>
                        <div className="text-[10px] text-slate-500 space-x-2 font-medium">
                          <span>Mgr: <strong className={exp.managerApproval === 'Approved' ? 'text-emerald-700' : exp.managerApproval === 'Rejected' ? 'text-rose-600' : 'text-amber-600'}>{exp.managerApproval}</strong></span>
                          <span>CFO: <strong className={exp.cfoApproval === 'Approved' ? 'text-emerald-700' : exp.cfoApproval === 'Rejected' ? 'text-rose-600' : 'text-amber-600'}>{exp.cfoApproval}</strong></span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="flex items-center gap-1.5">
                        {exp.status === 'Pending' && (userRole === 'cfo' || userRole === 'manager') && (
                          <>
                            <button
                              onClick={() => approveExpense(exp.id, userRole)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 hover:bg-emerald-600 hover:text-white text-xs font-bold border border-emerald-300 transition-colors shadow-xs"
                              title="Approve Expense"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => rejectExpense(exp.id, userRole)}
                              className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-800 hover:bg-rose-600 hover:text-white text-xs font-bold border border-rose-300 transition-colors shadow-xs"
                              title="Reject Expense"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {exp.status !== 'Pending' && (
                          <span className="text-[11px] text-slate-400 italic">No action</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Log Expense Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <FileText className="w-5 h-5 text-emerald-700" />
                Log Expense Record (Finance Staff)
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Category</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="input-field mt-1"
                  >
                    {categories.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Amount ($ USD)</label>
                  <input
                    type="number"
                    placeholder="e.g. 2400"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    className="input-field mt-1 amount-mono"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 uppercase">Expense Description</label>
                <input
                  type="text"
                  placeholder="e.g. AWS Cloud Server Reservation Renewal"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="input-field mt-1"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Associated Project</label>
                  <select
                    value={formData.project}
                    onChange={(e) => setFormData({ ...formData, project: e.target.value })}
                    className="input-field mt-1"
                  >
                    <option value="">None / General</option>
                    {projects.map(p => <option key={p.id} value={p.name}>{p.name}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 uppercase">Attach Receipt Document (Image / PDF)</label>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleReceiptUpload}
                  className="input-field mt-1 text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="btn btn-secondary text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary text-xs"
                >
                  Submit for Approval
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Receipt Viewer Modal */}
      {previewReceiptUrl && (
        <div className="modal-overlay" onClick={() => setPreviewReceiptUrl(null)}>
          <div className="modal-content p-6 space-y-4 max-w-lg" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Paperclip className="w-4 h-4 text-emerald-700" />
                Attached Receipt Proof
              </h3>
              <button onClick={() => setPreviewReceiptUrl(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-center p-4 bg-slate-50 rounded-xl border border-slate-200 min-h-[300px]">
              <img
                src={previewReceiptUrl}
                alt="Receipt Preview"
                className="max-h-[400px] object-contain rounded-lg shadow-md"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
