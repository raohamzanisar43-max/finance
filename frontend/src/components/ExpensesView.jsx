import React, { useState } from 'react';
import { ImportButton } from './ImportButton';
import { ConfirmDialog } from './ConfirmDialog';
import { CustomFieldInputs, ManageColumnsButton, formatCustomValue } from './CustomFields';
import { AttachmentsButton, useAttachmentCounts } from './AttachmentsButton';
import { ExportButton } from './ExportButton';
import { attachmentsAPI } from '../services/api';
import { formatPKR } from '../utils/currency';
import { useFinance } from '../context/FinanceContext';
import {
  Plus,
  Filter,
  CheckCircle2,
  XCircle,
  Eye,
  Paperclip,
  Pencil,
  Trash2,
  FileText,
  Building,
  MapPin,
  Clock,
  ShieldCheck,
  Search,
  Check,
  X
} from 'lucide-react';
import {
  Button,
  Badge,
  Card,
  Modal,
  Input,
  Select,
  TableContainer,
  Table,
  TableHead,
  TableBody,
  TableFooter,
  TableRow,
  TableHeader,
  TableCell,
  EmptyState
} from './ui';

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
    rejectExpense,
    updateExpense,
    deleteExpense,
    customFields,
    notify
  } = useFinance();
  const extraColumns = customFields.expenses;
  const isAdmin = userRole === 'admin';
  const [proofCounts, reloadProofs] = useAttachmentCounts('expense');

  const [filterCategory, setFilterCategory] = useState('All');
  const [filterStatus, setFilterStatus] = useState('All');
  const [filterDepartment, setFilterDepartment] = useState('All');
  const [filterMonth, setFilterMonth] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);      // expense being edited (admin)
  const [deleting, setDeleting] = useState(null);        // expense awaiting delete confirmation
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [previewReceiptUrl, setPreviewReceiptUrl] = useState(null);

  const today = () => new Date().toISOString().split('T')[0];
  const emptyForm = () => ({
    expenseDate: today(),
    category: categories[0] || 'Stationery',
    description: '',
    quantity: '',
    unit: '',
    unitPrice: '',
    amount: '',
    paidBy: '',
    requestedBy: '',
    approvedBy: '',
    paymentMode: 'Cash',
    nonPaymentMode: '',
    notes: '',
    department: departments[0] || 'Engineering',
    location: locations[0] || 'Islamabad',
    project: '',
    receipt: '',
    receiptFile: null,
    extra: {}
  });
  const [formData, setFormData] = useState(emptyForm);

  // Total = quantity x unit price whenever both are filled (still editable afterwards).
  const updateQtyPrice = (field, value) => {
    setFormData(prev => {
      const next = { ...prev, [field]: value };
      const q = Number(next.quantity);
      const price = Number(next.unitPrice);
      if (next.quantity !== '' && next.unitPrice !== '' && q > 0 && price >= 0) {
        next.amount = String(Math.round(q * price * 100) / 100);
      }
      return next;
    });
  };

  const openAdd = () => {
    setEditingId(null);
    setFormData(emptyForm());
    setIsModalOpen(true);
  };

  const openEdit = (exp) => {
    setEditingId(exp.id);
    setFormData({
      ...emptyForm(),
      expenseDate: exp.expenseDate || today(),
      category: exp.category,
      description: exp.description,
      quantity: exp.quantity ?? '',
      unit: exp.unit || '',
      unitPrice: exp.unitPrice ?? '',
      amount: exp.amount,
      paidBy: exp.paidBy,
      requestedBy: exp.requestedBy,
      approvedBy: exp.approvedBy,
      paymentMode: exp.paymentMode,
      nonPaymentMode: exp.nonPaymentMode,
      notes: exp.notes || '',
      department: exp.department,
      location: exp.location || '',
      project: exp.project || '',
      extra: { ...(exp.extra || {}) },
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingId(null);
  };

  const confirmDelete = async () => {
    setDeleteBusy(true);
    const ok = await deleteExpense(deleting.id);
    setDeleteBusy(false);
    if (ok) setDeleting(null);
  };

  const handleReceiptUpload = (e) => {
    setFormData(prev => ({ ...prev, receiptFile: e.target.files[0] || null }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.description || !formData.amount) {
      alert('Please fill in expense description and amount.');
      return;
    }
    // Keep the form open (and the data typed in) if the server rejects it.
    const { receiptFile, ...expenseData } = formData;
    if (editingId) {
      const updated = await updateExpense(editingId, { ...expenseData, amount: Number(formData.amount) });
      if (!updated) return;
      if (receiptFile) {
        try {
          await attachmentsAPI.upload({ recordType: 'expense', recordId: updated.id, kind: 'Receipt', file: receiptFile });
          reloadProofs();
        } catch (err) {
          notify('error', `Expense updated, but the receipt was not uploaded: ${err.message}`);
        }
      }
      closeModal();
      setFormData(emptyForm());
      return;
    }
    const saved = await addExpense({ ...expenseData, amount: Number(formData.amount), receipt: '' });
    if (!saved) return;
    // The receipt is stored as a private document on the new expense (not inside the row).
    if (receiptFile && saved.id) {
      try {
        await attachmentsAPI.upload({ recordType: 'expense', recordId: saved.id, kind: 'Receipt', file: receiptFile });
        reloadProofs();
      } catch (err) {
        notify('error', `Expense saved, but the receipt was not uploaded: ${err.message}`);
      }
    }
    closeModal();
    setFormData(emptyForm());
  };

  const sumBy = (rows, predicate = () => true) =>
    rows.filter(predicate).reduce((acc, e) => acc + Number(e.amount || 0), 0);

  const monthLabel = (ym) => new Date(`${ym}-01T00:00:00`).toLocaleString('en-US', { month: 'long', year: 'numeric' });
  const expenseMonths = [...new Set(expenses.map(e => (e.expenseDate || '').slice(0, 7)).filter(Boolean))].sort().reverse();

  const filteredExpenses = expenses.filter(exp => {
    const matchesMonth = filterMonth === 'All' || (exp.expenseDate || '').startsWith(filterMonth);
    const matchesCategory = filterCategory === 'All' || exp.category === filterCategory;
    const matchesStatus = filterStatus === 'All' || exp.status === filterStatus;
    const matchesDepartment = filterDepartment === 'All' || exp.department === filterDepartment;
    const matchesSearch = exp.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          exp.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          exp.category.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesMonth && matchesCategory && matchesStatus && matchesDepartment && matchesSearch;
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

        <div className="flex flex-wrap items-center gap-2">
          <ImportButton dataset="expenses" label="Expenses" />
        <ExportButton dataset="expenses" period={filterMonth === 'All' ? '' : filterMonth} />
          {isAdmin && <ManageColumnsButton dataset="expenses" label="Expenses" />}
          <Button
          onClick={openAdd}
          variant="primary"
          size="sm"
          icon={Plus}
        >
          Log New Expense Record
        </Button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[280px]">
          <div className="w-full sm:w-72">
            <Input
              type="text"
              icon={Search}
              placeholder="Search by ID, category, or description..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="w-full sm:w-auto">
            <Select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
            >
              <option value="All">All Statuses</option>
              <option value="Pending">Pending Approval</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
            </Select>
          </div>

          <div className="w-full sm:w-auto">
            <Select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
            >
              <option value="All">All Categories</option>
              {categories.map(c => <option key={c} value={c}>{c}</option>)}
            </Select>
          </div>

          <div className="w-full sm:w-auto">
            <Select
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              aria-label="Filter by month"
            >
              <option value="All">All Months</option>
              {expenseMonths.map(m => <option key={m} value={m}>{monthLabel(m)}</option>)}
            </Select>
          </div>

          <div className="w-full sm:w-auto">
            <Select
              value={filterDepartment}
              onChange={(e) => setFilterDepartment(e.target.value)}
            >
              <option value="All">All Departments</option>
              {departments.map(d => <option key={d} value={d}>{d}</option>)}
            </Select>
          </div>
        </div>
      </Card>

      {/* Expense Table */}
      <TableContainer>
        <Table>
          <TableHead>
            <tr>
              <TableHeader>Expense ID</TableHeader>
              <TableHeader>Date</TableHeader>
              <TableHeader>Category & Description</TableHeader>
              <TableHeader>Qty × Unit Price</TableHeader>
              <TableHeader>Total Amount</TableHeader>
              <TableHeader>Payment</TableHeader>
              {extraColumns.map(f => <TableHeader key={f.key}>{f.label}</TableHeader>)}
              <TableHeader>Dept & Location</TableHeader>
              <TableHeader>Project</TableHeader>
              <TableHeader>Receipt</TableHeader>
              <TableHeader>Approval Status</TableHeader>
              <TableHeader>Actions</TableHeader>
            </tr>
          </TableHead>
          <TableBody>
            {filteredExpenses.length === 0 ? (
              <TableRow hover={false}>
                <TableCell colSpan={11 + extraColumns.length} className="p-0">
                  <EmptyState
                    icon={FileText}
                    title="No expense records found"
                    description="No expenses matched your current search query or filter criteria."
                    action={
                      <Button
                        size="xs"
                        variant="secondary"
                        onClick={() => {
                          setSearchQuery('');
                          setFilterStatus('All');
                          setFilterCategory('All');
                          setFilterDepartment('All');
                          setFilterMonth('All');
                        }}
                      >
                        Reset Filters
                      </Button>
                    }
                  />
                </TableCell>
              </TableRow>
            ) : (
              filteredExpenses.map(exp => (
                <TableRow key={exp.id}>
                  <TableCell className="font-mono text-xs font-bold text-emerald-700">{exp.id}</TableCell>
                  <TableCell className="font-mono text-xs text-slate-700 whitespace-nowrap">{exp.expenseDate}</TableCell>
                  <TableCell>
                    <div>
                      <p className="font-bold text-slate-900">{exp.description}</p>
                      <span className="inline-block mt-0.5 text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold border border-slate-200">
                        {exp.category}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-slate-600 font-mono whitespace-nowrap">
                    {exp.quantity != null
                      ? `${exp.quantity} ${exp.unit} × ${exp.unitPrice != null ? formatPKR(exp.unitPrice) : '—'}`
                      : '—'}
                  </TableCell>
                  <TableCell className="font-mono text-slate-900 text-base font-extrabold">
                    {formatPKR(exp.amount)}
                  </TableCell>
                  <TableCell>
                    <div className="text-[11px] space-y-0.5">
                      {exp.paymentMode && <p className="font-bold text-slate-800">{exp.paymentMode}</p>}
                      {exp.nonPaymentMode && (
                        <span className="inline-block px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 font-bold">
                          {exp.nonPaymentMode}
                        </span>
                      )}
                      {exp.paidBy && <p className="text-slate-500">Paid by {exp.paidBy}</p>}
                      {exp.requestedBy && <p className="text-slate-500">Req: {exp.requestedBy}</p>}
                      {exp.approvedBy && <p className="text-slate-500">Appr: {exp.approvedBy}</p>}
                    </div>
                  </TableCell>
                  {extraColumns.map(f => (
                    <TableCell key={f.key} className="text-xs text-slate-700">{formatCustomValue(f, exp.extra?.[f.key])}</TableCell>
                  ))}
                  <TableCell>
                    <div className="text-xs text-slate-700">
                      <p className="font-bold">{exp.department}</p>
                      <p className="text-[10px] text-slate-500 font-medium">{exp.location}</p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs text-emerald-800 font-bold">{exp.project || 'General'}</span>
                  </TableCell>
                  <TableCell>
                    {exp.receipt ? (
                      <button
                        type="button"
                        onClick={() => setPreviewReceiptUrl(exp.receipt)}
                        className="inline-flex items-center gap-1 text-xs text-emerald-700 hover:text-emerald-800 font-bold underline"
                      >
                        <Paperclip className="w-3.5 h-3.5" />
                        View Receipt
                      </button>
                    ) : null}
                    <div className={exp.receipt ? 'mt-1' : ''}>
                      <AttachmentsButton
                        recordType="expense"
                        recordId={exp._pk}
                        title={`${exp.id} · ${exp.description}`}
                        count={proofCounts[exp._pk] || 0}
                        defaultKind="Receipt"
                        onChange={reloadProofs}
                      />
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      <Badge variant={exp.status} dot>
                        {exp.status}
                      </Badge>
                      <div className="text-[10px] text-slate-500 space-x-2 font-medium">
                        <span>Mgr: <strong className={exp.managerApproval === 'Approved' ? 'text-emerald-700' : exp.managerApproval === 'Rejected' ? 'text-rose-600' : 'text-amber-600'}>{exp.managerApproval}</strong></span>
                        <span>CFO: <strong className={exp.cfoApproval === 'Approved' ? 'text-emerald-700' : exp.cfoApproval === 'Rejected' ? 'text-rose-600' : 'text-amber-600'}>{exp.cfoApproval}</strong></span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      {exp.status === 'Pending' && ['manager', 'cfo', 'admin'].includes(userRole) && (
                        <>
                          <Button
                            size="xs"
                            variant="primary"
                            onClick={() => approveExpense(exp.id)}
                            title="Approve Expense"
                          >
                            Approve
                          </Button>
                          <Button
                            size="xs"
                            variant="danger"
                            onClick={() => rejectExpense(exp.id)}
                            title="Reject Expense"
                          >
                            Reject
                          </Button>
                        </>
                      )}
                      {exp.status !== 'Pending' && !isAdmin && (
                        <span className="text-[11px] text-slate-400 italic">No action</span>
                      )}
                      {isAdmin && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEdit(exp)}
                            title="Edit expense"
                            aria-label={`Edit ${exp.id}`}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-slate-700 hover:border-emerald-300 hover:text-emerald-700 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(exp)}
                            title="Delete expense"
                            aria-label={`Delete ${exp.id}`}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-rose-200 bg-white text-[11px] font-bold text-rose-600 hover:bg-rose-50 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete
                          </button>
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
            <TableRow hover={false}>
              <TableCell colSpan={11 + extraColumns.length} className="p-0">
                <button
                  type="button"
                  onClick={openAdd}
                  className="w-full flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold text-emerald-700 hover:bg-emerald-50 transition-colors"
                >
                  <Plus className="w-4 h-4" /> Add row
                </button>
              </TableCell>
            </TableRow>
          </TableBody>
          {filteredExpenses.length > 0 && (
            <TableFooter>
              <tr>
                <td colSpan={4} className="py-3.5 px-4 uppercase tracking-wide text-xs">
                  Total ({filteredExpenses.length} {filteredExpenses.length === 1 ? 'record' : 'records'})
                </td>
                <td className="py-3.5 px-4 font-mono text-base whitespace-nowrap">
                  {formatPKR(sumBy(filteredExpenses))}
                </td>
                <td colSpan={6 + extraColumns.length} className="py-3.5 px-4 text-[11px] font-bold text-slate-600">
                  <span className="text-emerald-700">Approved {formatPKR(sumBy(filteredExpenses, e => e.status === 'Approved'))}</span>
                  {' · '}
                  <span className="text-amber-700">Pending {formatPKR(sumBy(filteredExpenses, e => e.status === 'Pending'))}</span>
                  {' · '}
                  <span className="text-rose-700">Rejected {formatPKR(sumBy(filteredExpenses, e => e.status === 'Rejected'))}</span>
                  {' · '}
                  <span className="text-slate-700">Not paid {formatPKR(sumBy(filteredExpenses, e => Boolean(e.nonPaymentMode)))}</span>
                </td>
              </tr>
            </TableFooter>
          )}
        </Table>
      </TableContainer>

      {/* Log Expense Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={closeModal}
        title={editingId ? `Edit Expense ${editingId}` : 'Log Expense Record (Finance Staff)'}
        description={editingId
          ? 'Administrator edit. Approval status is not changed by editing.'
          : ['cfo', 'admin'].includes(userRole)
            ? 'Expenses you add are approved immediately.'
            : 'Submit a new verified business expense for Manager & CFO approval.'}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Date"
              type="date"
              required
              value={formData.expenseDate}
              onChange={(e) => setFormData({ ...formData, expenseDate: e.target.value })}
            />
            <Select
              label="Expense Category"
              required
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
            >
              {categories.map(c => <option key={c} value={c}>{c}</option>)}
            </Select>
            <Select
              label="Payment Mode"
              value={formData.paymentMode}
              onChange={(e) => setFormData({ ...formData, paymentMode: e.target.value })}
            >
              <option value="">— Not specified —</option>
              {['Cash', 'Bank Transfer', 'Cheque', 'Card', 'Online'].map(m => <option key={m} value={m}>{m}</option>)}
            </Select>
          </div>

          <Input
            label="Item / Expense Description"
            type="text"
            placeholder="e.g. Ball Pens Point (BLACK & BLUE)"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            required
          />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Input
              label="Qty"
              type="number"
              placeholder="e.g. 2"
              value={formData.quantity}
              onChange={(e) => updateQtyPrice('quantity', e.target.value)}
            />
            <Input
              label="Unit"
              type="text"
              placeholder="Piece / Box / Set"
              value={formData.unit}
              onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
            />
            <Input
              label="Unit Price (PKR)"
              type="number"
              prefix="Rs"
              placeholder="e.g. 200"
              value={formData.unitPrice}
              onChange={(e) => updateQtyPrice('unitPrice', e.target.value)}
            />
            <Input
              label="Total Amount (PKR)"
              type="number"
              prefix="Rs"
              placeholder="auto from Qty x Price"
              value={formData.amount}
              onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Name of Person (Expense Paid By)"
              type="text"
              placeholder="If paid out of pocket"
              value={formData.paidBy}
              onChange={(e) => setFormData({ ...formData, paidBy: e.target.value })}
            />
            <Input
              label="Requested By"
              type="text"
              value={formData.requestedBy}
              onChange={(e) => setFormData({ ...formData, requestedBy: e.target.value })}
            />
            <Input
              label="Approved By"
              type="text"
              value={formData.approvedBy}
              onChange={(e) => setFormData({ ...formData, approvedBy: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Non Payment Mode"
              value={formData.nonPaymentMode}
              onChange={(e) => setFormData({ ...formData, nonPaymentMode: e.target.value })}
            >
              <option value="">— Paid —</option>
              <option value="Not Paid">Not Paid (still to be paid)</option>
            </Select>
            <Input
              label="Remarks"
              type="text"
              placeholder="e.g. Office Equipment Need"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Select
              label="Department"
              required
              value={formData.department}
              onChange={(e) => setFormData({ ...formData, department: e.target.value })}
            >
              {departments.map(d => <option key={d} value={d}>{d}</option>)}
            </Select>

            <Select
              label="Location"
              required
              value={formData.location}
              onChange={(e) => setFormData({ ...formData, location: e.target.value })}
            >
              {locations.map(l => <option key={l} value={l}>{l}</option>)}
            </Select>

            <Select
              label="Associated Project"
              value={formData.project}
              onChange={(e) => setFormData({ ...formData, project: e.target.value })}
            >
              <option value="">None / General</option>
              {projects.map(p => <option key={p.id} value={p.name}>{p.name}</option>)}
            </Select>
          </div>

          <CustomFieldInputs
            fields={extraColumns}
            values={formData.extra}
            onChange={(extra) => setFormData({ ...formData, extra })}
          />

          <div>
            <label className="block text-xs font-semibold text-slate-700 tracking-wide mb-1.5">
              Attach Receipt / Payment Proof (Image / PDF, max 5 MB)
            </label>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
              onChange={handleReceiptUpload}
              className="w-full rounded-xl bg-white border border-slate-300 text-xs text-slate-700 p-2 file:mr-3 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 mt-6">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={closeModal}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
            >
              {editingId ? 'Save Changes' : ['cfo', 'admin'].includes(userRole) ? 'Add Expense' : 'Submit for Approval'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleting)}
        title="Delete expense?"
        message={deleting && (
          <>
            <p><strong>{deleting.id}</strong> · {deleting.description} · {formatPKR(deleting.amount)}</p>
            <p>This permanently removes the expense. Attached documents stay in the system. This cannot be undone.</p>
          </>
        )}
        busy={deleteBusy}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />

      {/* Receipt Viewer Modal */}
      <Modal
        isOpen={Boolean(previewReceiptUrl)}
        onClose={() => setPreviewReceiptUrl(null)}
        title="Attached Receipt Proof"
        description="Verified receipt uploaded with this expense claim."
        size="md"
      >
        <div className="flex items-center justify-center p-4 bg-slate-50 rounded-2xl border border-slate-200 min-h-[260px]">
          <img
            src={previewReceiptUrl || ''}
            alt="Receipt Preview"
            className="max-h-[380px] object-contain rounded-xl shadow-md"
          />
        </div>
      </Modal>
    </div>
  );
};

export default ExpensesView;
