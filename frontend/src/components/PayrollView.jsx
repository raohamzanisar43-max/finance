import React, { useState } from 'react';
import { ImportButton } from './ImportButton';
import { ConfirmDialog } from './ConfirmDialog';
import { CustomFieldInputs, ManageColumnsButton, formatCustomValue } from './CustomFields';
import { AttachmentsButton, useAttachmentCounts } from './AttachmentsButton';
import { ExportButton } from './ExportButton';
import { formatPKR } from '../utils/currency';
import { useFinance } from '../context/FinanceContext';
import {
  Users,
  Plus,
  FileText,
  Building,
  MapPin,
  CheckCircle2,
  Printer,
  Pencil,
  Trash2,
  X
} from 'lucide-react';

export const PayrollView = () => {
  const {
    payroll,
    departments,
    locations,
    addPayrollEntry,
    userRole,
    markPayrollPaid,
    updatePayrollEntry,
    deletePayrollEntry,
    customFields,
    totalPayrollSpend
  } = useFinance();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);      // salary entry being edited (admin)
  const [deleting, setDeleting] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [selectedPayslip, setSelectedPayslip] = useState(null);

  const emptyForm = () => ({
    employeeName: '',
    designation: '',
    department: departments[0] || 'Engineering',
    location: locations[0] || 'Islamabad',
    payPeriod: new Date().toISOString().slice(0, 7),   // <input type="month"> value, e.g. 2026-09
    basicSalary: '',
    allowances: '',
    taxDeducted: '',
    otherDeductions: '',
    paymentMode: 'Cheque',
    paymentStatus: 'Unpaid',
    payeeType: 'Employee',
    paymentDate: '',
    chequeNumber: '',
    chequeDate: '',
    extraExpenses: '',
    notes: '',
    extra: {},
  });
  const [formData, setFormData] = useState(emptyForm);
  const earnings = (Number(formData.basicSalary) || 0) + (Number(formData.allowances) || 0) + (Number(formData.extraExpenses) || 0);
  // Salaries paid before extra expenses were added to net pay keep their original amount.
  const extraInNet = (p) => p.grossSalary >= p.basicSalary + p.allowances + p.extraExpenses - 0.005;
  const previewNet = earnings - (Number(formData.taxDeducted) || 0) - (Number(formData.otherDeductions) || 0);

  // ── Month filter: every month's sheet lives side by side ──
  const [month, setMonth] = useState('All');
  const monthStart = (label) => { const d = new Date(`${label} 1`); return Number.isNaN(d.getTime()) ? 0 : d.getTime(); };
  const months = [...new Set(payroll.map(p => p.payPeriod).filter(Boolean))].sort((a, b) => monthStart(b) - monthStart(a));
  const rows = month === 'All' ? payroll : payroll.filter(p => p.payPeriod === month);
  const unpaidRows = rows.filter(p => p.paymentStatus !== 'Paid');
  const canPay = ['cfo', 'admin'].includes(userRole);
  const canSeeProofs = ['manager', 'cfo', 'admin'].includes(userRole);
  const [proofCounts, reloadProofs] = useAttachmentCounts('payroll', canSeeProofs);
  const monthLabel = month === 'All' ? 'All months' : month;

  const isAdmin = userRole === 'admin';
  const extraColumns = customFields.payroll;

  const monthValue = (label) => {                 // "September 2026" -> "2026-09" for <input type="month">
    const d = new Date(`${label} 1`);
    return Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  };

  const openAdd = () => {
    setEditingId(null);
    setFormData(emptyForm());
    setIsModalOpen(true);
  };

  const openEdit = (pay) => {
    setEditingId(pay.id);
    setFormData({
      employeeName: pay.employeeName,
      designation: pay.designation,
      department: pay.department,
      location: pay.location,
      payPeriod: monthValue(pay.payPeriod),
      basicSalary: pay.basicSalary,
      allowances: pay.allowances || '',
      taxDeducted: pay.taxDeducted || '',
      otherDeductions: pay.otherDeductions || '',
      paymentMode: pay.paymentMode,
      paymentStatus: pay.paymentStatus,
      payeeType: pay.payeeType,
      paymentDate: pay.paymentDate,
      chequeNumber: pay.chequeNumber,
      chequeDate: pay.chequeDate,
      extraExpenses: pay.extraExpenses || '',
      notes: pay.notes,
      extra: { ...(pay.extra || {}) },
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingId(null);
  };

  const confirmDelete = async () => {
    setDeleteBusy(true);
    const ok = await deletePayrollEntry(deleting.id);
    setDeleteBusy(false);
    if (ok) setDeleting(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.employeeName || !formData.basicSalary) {
      alert('Please fill in employee name and basic salary.');
      return;
    }
    // Keep the form open (and the data typed in) if the server rejects it.
    const payload = { ...formData, basicSalary: Number(formData.basicSalary) };
    const saved = editingId ? await updatePayrollEntry(editingId, payload) : await addPayrollEntry(payload);
    if (!saved) return;
    closeModal();
    setFormData(emptyForm());
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            Monthly Salaried Payroll
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-mono font-bold">
              {monthLabel}
            </span>
          </h2>
          <p className="text-xs text-slate-600 font-medium mt-1">
            Salaried employee payroll processing. Automatic payslip generation & total monthly payroll cost summary.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs shadow-xs">
            <span className="text-slate-500 font-medium">Total cost ({monthLabel}): </span>
            <span className="amount-mono text-emerald-700 font-extrabold">{formatPKR(rows.reduce((a, p) => a + p.grossSalary, 0))}</span>
          </div>

          {['manager', 'cfo', 'admin'].includes(userRole) && (
            <div className="flex flex-wrap items-center gap-2">
              <ImportButton dataset="payroll" label="Payroll Entries" />
                  <ExportButton dataset="payroll" period={month === 'All' ? '' : month} />
                  {isAdmin && <ManageColumnsButton dataset="payroll" label="Payroll" />}
              <button
              onClick={openAdd}
              className="btn btn-primary text-xs shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Add Salaried Employee
            </button>
            </div>
          )}
        </div>
      </div>

      {/* Month toolbar */}
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="payroll-month" className="text-xs font-bold text-slate-700 uppercase">Month</label>
          <select
            id="payroll-month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="input-field w-auto font-medium"
          >
            <option value="All">All months</option>
            {months.map(m => <option key={m} value={m}>{m}</option>)}
          </select>
          <span className="text-xs text-slate-500 font-medium">
            {rows.length} {rows.length === 1 ? 'entry' : 'entries'} · {unpaidRows.length} unpaid
          </span>
        </div>
        {canPay && month !== 'All' && unpaidRows.length > 0 && (
          <button
            className="btn btn-primary text-xs shadow-sm"
            onClick={async () => {
              if (window.confirm(`Mark all ${unpaidRows.length} unpaid ${month} salary entries as paid?`)) {
                await markPayrollPaid({ pay_period: month });
              }
            }}
          >
            <CheckCircle2 className="w-4 h-4" />
            Mark {month} as Paid
          </button>
        )}
      </div>

      {/* Payroll Table */}
      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Payroll Ref</th>
                <th>Employee Name & Role</th>
                <th>Cheque</th>
                <th>Earnings (Basic + Conveyance)</th>
                <th>Deductions</th>
                <th>Net Salary</th>
                <th>Department</th>
                <th>Month</th>
                {extraColumns.map(f => <th key={f.key}>{f.label}</th>)}
                <th>Payment</th>
                <th>Payslip{isAdmin ? ' / Actions' : ' Record'}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(pay => (
                <tr key={pay.id}>
                  <td className="font-mono text-xs font-bold text-emerald-700">{pay.id}</td>
                  <td>
                    <div>
                      <p className="font-bold text-slate-900">{pay.employeeName}</p>
                      <p className="text-xs text-slate-500 font-medium">{pay.designation || 'Salaried Employee'}</p>
                    </div>
                  </td>
                  <td className="text-xs">
                    <p className="font-mono font-bold text-slate-800">{pay.chequeNumber || '—'}</p>
                    <p className="text-[10px] text-slate-500">{pay.chequeDate}</p>
                    {canSeeProofs && (
                      <div className="mt-1">
                        <AttachmentsButton
                          recordType="payroll"
                          recordId={pay._pk}
                          title={`${pay.employeeName} · ${pay.payPeriod}${pay.chequeNumber ? ` · Cheque ${pay.chequeNumber}` : ''}`}
                          count={proofCounts[pay._pk] || 0}
                          defaultKind="Cheque"
                          onChange={reloadProofs}
                        />
                      </div>
                    )}
                    <span className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                      pay.payeeType === 'Stipend'
                        ? 'bg-violet-50 text-violet-700 border-violet-200'
                        : 'bg-sky-50 text-sky-700 border-sky-200'
                    }`}>{pay.payeeType}</span>
                  </td>
                  <td className="amount-mono text-emerald-700 font-extrabold text-base">
                    {formatPKR(pay.grossSalary)}
                    {pay.extraExpenses > 0 && (
                      <span className="block text-[10px] text-slate-500 font-medium">{extraInNet(pay) ? 'incl.' : 'not in net:'} extra exp. {formatPKR(pay.extraExpenses)}</span>
                    )}
                  </td>
                  <td className="amount-mono text-rose-700 font-bold text-sm">
                    {formatPKR(pay.taxDeducted + pay.otherDeductions)}
                  </td>
                  <td className="amount-mono text-slate-900 font-extrabold text-base">
                    {formatPKR(pay.netSalary)}
                  </td>
                  <td className="text-xs text-slate-700 font-bold">
                    {pay.department}
                    <span className="block text-[10px] text-slate-500 font-medium">{pay.location}</span>
                  </td>
                  <td className="font-mono text-xs text-slate-800 font-bold">{pay.payPeriod}</td>
                  {extraColumns.map(f => (
                    <td key={f.key} className="text-xs text-slate-700">{formatCustomValue(f, pay.extra?.[f.key])}</td>
                  ))}
                  <td className="text-xs">
                    <span className={`inline-block px-2 py-0.5 rounded font-bold border ${
                      pay.paymentStatus === 'Paid'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}>{pay.paymentStatus}</span>
                    {pay.paymentMode && <span className="block text-[10px] text-slate-500 mt-0.5">{pay.paymentMode}</span>}
                    {canPay && pay.paymentStatus !== 'Paid' && (
                      <button
                        onClick={() => markPayrollPaid({ ids: [pay._pk] })}
                        className="mt-1 text-[10px] font-bold text-emerald-700 underline hover:text-emerald-900"
                      >
                        Mark paid
                      </button>
                    )}
                  </td>
                  <td>
                    <button
                      onClick={() => setSelectedPayslip(pay)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 hover:bg-emerald-600 hover:text-white text-xs font-bold border border-emerald-300 flex items-center gap-1.5 transition-colors shadow-xs"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      View Payslip
                    </button>
                    {(canPay || pay.paymentStatus !== 'Paid') && (
                      <div className="mt-1.5 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(pay)}
                          title="Edit salary entry"
                          aria-label={`Edit ${pay.id}`}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-slate-700 hover:border-emerald-300 hover:text-emerald-700 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" /> Edit
                        </button>
                        {isAdmin && <button
                          type="button"
                          onClick={() => setDeleting(pay)}
                          title="Delete salary entry"
                          aria-label={`Delete ${pay.id}`}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-rose-200 bg-white text-[11px] font-bold text-rose-600 hover:bg-rose-50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Delete
                        </button>}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              (
                <tr>
                  <td colSpan={10 + extraColumns.length} className="p-0">
                    <button
                      type="button"
                      onClick={openAdd}
                      className="w-full flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold text-emerald-700 hover:bg-emerald-50 transition-colors"
                    >
                      <Plus className="w-4 h-4" /> Add row
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
            {rows.length > 0 && (
              <tfoot className="bg-slate-100 border-t-2 border-slate-300 font-extrabold text-slate-900">
                <tr>
                  <td colSpan={3} className="py-3.5 px-4 uppercase tracking-wide text-xs">
                    Grand Total ({rows.length} {rows.length === 1 ? 'employee' : 'employees'})
                  </td>
                  <td className="py-3.5 px-4 amount-mono text-base text-emerald-700 whitespace-nowrap">
                    {formatPKR(rows.reduce((a, p) => a + p.grossSalary, 0))}
                  </td>
                  <td className="py-3.5 px-4 amount-mono text-rose-700 whitespace-nowrap">
                    {formatPKR(rows.reduce((a, p) => a + p.taxDeducted + p.otherDeductions, 0))}
                  </td>
                  <td className="py-3.5 px-4 amount-mono text-base whitespace-nowrap">
                    {formatPKR(rows.reduce((a, p) => a + p.netSalary, 0))}
                  </td>
                  <td colSpan={4 + extraColumns.length} className="py-3.5 px-4 text-[11px] font-bold text-slate-600">
                    <span className="text-emerald-700">Paid {formatPKR(rows.filter(p => p.paymentStatus === 'Paid').reduce((a, p) => a + p.netSalary, 0))}</span>
                    {' · '}
                    <span className="text-amber-700">Unpaid {formatPKR(rows.filter(p => p.paymentStatus !== 'Paid').reduce((a, p) => a + p.netSalary, 0))}</span>
                    {' · '}
                    <span className="text-slate-600">Extra expenses {formatPKR(rows.reduce((a, p) => a + p.extraExpenses, 0))}</span>
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Add Employee Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <Users className="w-5 h-5 text-emerald-700" />
                {editingId ? `Edit Salary Entry ${editingId}` : 'Add Salaried Employee to Payroll Run'}
              </h3>
              <button onClick={closeModal} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Employee Full Name<span className="text-rose-500"> *</span></label>
                  <input
                    type="text"
                    placeholder="e.g. Elena Rostova"
                    value={formData.employeeName}
                    onChange={(e) => setFormData({ ...formData, employeeName: e.target.value })}
                    className="input-field mt-1"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Job Title / Designation<span className="text-rose-500"> *</span></label>
                  <input
                    required
                    type="text"
                    placeholder="e.g. Lead Software Architect"
                    value={formData.designation}
                    onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                    className="input-field mt-1"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Department<span className="text-rose-500"> *</span></label>
                  <select
                    required
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="input-field mt-1"
                  >
                    {departments.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Location<span className="text-rose-500"> *</span></label>
                  <select
                    required
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                    className="input-field mt-1"
                  >
                    {locations.map(l => <option key={l} value={l}>{l}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Month<span className="text-rose-500"> *</span></label>
                  <input
                    type="month"
                    
                    required
                    placeholder="e.g. 2026-10"
                    value={formData.payPeriod}
                    onChange={(e) => setFormData({ ...formData, payPeriod: e.target.value })}
                    className="input-field mt-1 "
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Basic Salary (PKR)<span className="text-rose-500"> *</span></label>
                  <input
                    type="number"
                    min="0" step="any"
                    required
                    placeholder="e.g. 150000"
                    value={formData.basicSalary}
                    onChange={(e) => setFormData({ ...formData, basicSalary: e.target.value })}
                    className="input-field mt-1 amount-mono"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Conveyance Allowance (PKR)</label>
                  <input
                    type="number"
                    min="0" step="any"
                    
                    placeholder="e.g. 20000"
                    value={formData.allowances}
                    onChange={(e) => setFormData({ ...formData, allowances: e.target.value })}
                    className="input-field mt-1 amount-mono"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Income Tax (PKR)</label>
                  <input
                    type="number"
                    min="0" step="any"
                    
                    placeholder="e.g. 8000"
                    value={formData.taxDeducted}
                    onChange={(e) => setFormData({ ...formData, taxDeducted: e.target.value })}
                    className="input-field mt-1 amount-mono"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Other Deductions (PKR)</label>
                  <input
                    type="number"
                    min="0" step="any"
                    
                    placeholder="Advances / loans / absences"
                    value={formData.otherDeductions}
                    onChange={(e) => setFormData({ ...formData, otherDeductions: e.target.value })}
                    className="input-field mt-1 amount-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Payee Type<span className="text-rose-500"> *</span></label>
                  <select required value={formData.payeeType} onChange={(e) => setFormData({ ...formData, payeeType: e.target.value })} className="input-field mt-1">
                    <option value="Employee">Employee Salary</option>
                    <option value="Stipend">Stipend</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Cheque Number</label>
                  <input type="text" value={formData.chequeNumber} onChange={(e) => setFormData({ ...formData, chequeNumber: e.target.value })} className="input-field mt-1 font-mono" placeholder="e.g. 70378146" />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Cheque Date</label>
                  <input type="date" value={formData.chequeDate} onChange={(e) => setFormData({ ...formData, chequeDate: e.target.value })} className="input-field mt-1 font-mono" />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Date</label>
                  <input type="date" value={formData.paymentDate} onChange={(e) => setFormData({ ...formData, paymentDate: e.target.value })} className="input-field mt-1 font-mono" />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Extra Expenses (PKR)</label>
                  <input type="number" min="0" step="any" value={formData.extraExpenses} onChange={(e) => setFormData({ ...formData, extraExpenses: e.target.value })} className="input-field mt-1 amount-mono" placeholder="Added to net salary" />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm">
                <span className="font-bold text-emerald-900">Net Salary (auto-calculated)</span>
                <span className="amount-mono font-extrabold text-emerald-700 text-lg">{formatPKR(previewNet)}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Payment Mode<span className="text-rose-500"> *</span></label>
                  <select required value={formData.paymentMode} onChange={(e) => setFormData({ ...formData, paymentMode: e.target.value })} className="input-field mt-1">
                    {['Cheque', 'Bank Transfer', 'Cash', 'Online'].map(m => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
                {canPay && <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Payment Status<span className="text-rose-500"> *</span></label>
                  <select required value={formData.paymentStatus} onChange={(e) => setFormData({ ...formData, paymentStatus: e.target.value })} className="input-field mt-1">
                    <option value="Unpaid">Unpaid</option>
                    <option value="Paid">Paid</option>
                  </select>
                </div>}
              </div>

              <CustomFieldInputs
                fields={extraColumns}
                values={formData.extra}
                onChange={(extra) => setFormData({ ...formData, extra })}
              />

              <div>
                <label className="text-xs font-bold text-slate-700 uppercase">Remarks</label>
                <input type="text" value={formData.notes} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} className="input-field mt-1" placeholder="Optional note" />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
                <button type="button" onClick={closeModal} className="btn btn-secondary text-xs">
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary text-xs">
                  {editingId ? 'Save Changes' : 'Add Employee Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleting)}
        title="Delete salary entry?"
        message={deleting && (
          <>
            <p><strong>{deleting.id}</strong> · {deleting.employeeName} · {deleting.payPeriod} · net {formatPKR(deleting.netSalary)}</p>
            <p>This permanently removes the salary entry from the payroll and its totals. This cannot be undone.</p>
          </>
        )}
        busy={deleteBusy}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />

      {/* Generated Payslip Modal */}
      {selectedPayslip && (
        <div className="modal-overlay" onClick={() => setSelectedPayslip(null)}>
          <div className="modal-content p-6 space-y-4 max-w-lg" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-700" />
                Employee Official Payslip Document
              </h3>
              <button onClick={() => setSelectedPayslip(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Printable Payslip Card */}
            <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 space-y-4 text-xs font-sans shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <h4 className="text-base font-extrabold text-slate-900">NOVU LABS</h4>
                  <p className="text-[10px] text-slate-500 font-medium">Finance Department • Monthly Payroll Slip</p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-emerald-700 font-bold">{selectedPayslip.payPeriod}</p>
                  <p className="text-[10px] text-slate-500">Ref: {selectedPayslip.id}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-slate-700">
                <div>
                  <p className="text-slate-500 uppercase text-[10px] font-bold">Employee Name</p>
                  <p className="font-bold text-slate-900 text-sm">{selectedPayslip.employeeName}</p>
                  <p className="text-slate-500 font-medium">{selectedPayslip.designation || 'Salaried Staff'}</p>
                </div>
                <div>
                  <p className="text-slate-500 uppercase text-[10px] font-bold">Department / Location</p>
                  <p className="font-bold text-slate-900">{selectedPayslip.department}</p>
                  <p className="text-slate-500 font-medium">{selectedPayslip.location}</p>
                </div>
              </div>

              <div className="border-t border-b border-slate-200 py-3 space-y-2">
                <div className="flex justify-between font-bold text-slate-900">
                  <span>Basic Salary:</span>
                  <span className="amount-mono">{formatPKR(selectedPayslip.basicSalary)}</span>
                </div>
                <div className="flex justify-between text-slate-700 font-medium">
                  <span>Allowances:</span>
                  <span className="amount-mono">{formatPKR(selectedPayslip.allowances)}</span>
                </div>
                {selectedPayslip.extraExpenses > 0 && (
                  <div className="flex justify-between text-slate-700 font-medium">
                    <span>Extra Expenses{extraInNet(selectedPayslip) ? '' : ' (not part of net)'}:</span>
                    <span className="amount-mono">{formatPKR(selectedPayslip.extraExpenses)}</span>
                  </div>
                )}
                <div className="flex justify-between text-rose-700 font-medium">
                  <span>Tax Deducted:</span>
                  <span className="amount-mono">- {formatPKR(selectedPayslip.taxDeducted)}</span>
                </div>
                <div className="flex justify-between text-rose-700 font-medium">
                  <span>Other Deductions:</span>
                  <span className="amount-mono">- {formatPKR(selectedPayslip.otherDeductions)}</span>
                </div>
              </div>

              <div className="flex justify-between items-center pt-2">
                <span className="font-extrabold text-slate-900">NET PAYOUT:</span>
                <span className="text-xl font-extrabold text-emerald-700 amount-mono">
                  {formatPKR(selectedPayslip.netSalary)}
                </span>
              </div>
              <p className="text-[10px] text-slate-500 font-medium">
                {selectedPayslip.paymentStatus} {selectedPayslip.paymentMode ? `via ${selectedPayslip.paymentMode}` : ''}
              </p>
            </div>

            <div className="flex justify-between items-center border-t border-slate-200 pt-3">
              <button
                onClick={() => window.print()}
                className="btn btn-secondary text-xs flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Payslip
              </button>
              <button onClick={() => setSelectedPayslip(null)} className="btn btn-primary text-xs">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
