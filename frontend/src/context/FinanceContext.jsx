/**
 * Finance Portal — Finance Context (API-Connected)
 * Fetches all data from the Django DRF backend.
 * Falls back gracefully with error states and loading indicators.
 */
import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from './AuthContext';
import {
  expensesAPI,
  procurementAPI,
  payrollAPI,
  projectsAPI,
  budgetingAPI,
  auditAPI,
  customFieldsAPI,
} from '../services/api';

const FinanceContext = createContext(null);

// Static reference data (not stored in backend — just config)
const DEPARTMENTS = ['Engineering', 'Product', 'Marketing', 'Sales', 'Operations', 'HR', 'Finance'];
const LOCATIONS   = ['Islamabad', 'Lahore', 'Karachi', 'London', 'New York', 'San Francisco (HQ)'];
const CATEGORIES  = [
  'Software Licenses', 'Hardware & Equipment', 'Travel & Lodging',
  'Office Supplies', 'Client Entertainment', 'Events & Conferences',
  'Professional Services', 'Subscriptions', 'Stationery', 'Extra Expense', 'Other'
];

// ─── Data Normalizers (backend snake_case → frontend camelCase) ──────────────

const normalizeExpense = (e) => ({
  id:              e.ref_id || e.id,
  category:        e.category,
  description:     e.description,
  amount:          Number(e.amount || 0),
  department:      e.department,
  location:        e.location || '',
  project:         e.project || '',
  receipt:         e.receipt || '',
  notes:           e.notes || '',
  status:          e.status,
  managerApproval: e.manager_approval || 'Pending',
  cfoApproval:     e.cfo_approval || 'Pending',
  createdBy:       e.created_by || 'Finance Staff',
  createdAt:       e.created_at ? e.created_at.replace('T', ' ').substring(0, 16) : '',
  expenseDate:     e.expense_date || (e.created_at ? e.created_at.split('T')[0] : ''),
  quantity:        e.quantity != null ? Number(e.quantity) : null,
  unit:            e.unit || '',
  unitPrice:       e.unit_price != null ? Number(e.unit_price) : null,
  paidBy:          e.paid_by || '',
  requestedBy:     e.requested_by || '',
  approvedBy:      e.approved_by || '',
  paymentMode:     e.payment_mode || '',
  nonPaymentMode:  e.non_payment_mode || '',
  extra:           e.extra || {},   // admin-defined custom columns
  _pk:             e.id,  // Django PK for API calls
});

const normalizeReimbursement = (r) => ({
  id:           r.ref_id || r.id,
  employeeName: r.employee_name,
  amount:       Number(r.amount || 0),
  reason:       r.reason,
  receipt:      r.receipt || '',
  department:   r.department || '',
  location:     r.location || '',
  notes:        r.notes || '',
  status:       r.status,
  paidDate:     r.paid_date || null,
  createdAt:    r.created_at ? r.created_at.replace('T', ' ').substring(0, 16) : '',
  _pk:          r.id,
});

const normalizeProcurement = (p) => ({
  id:                p.ref_id || p.id,
  item:              p.item,
  vendor:            p.vendor,
  estimatedCost:     Number(p.estimated_cost || 0),
  department:        p.department || '',
  location:          p.location || '',
  project:           p.project || '',
  notes:             p.notes || '',
  status:            p.status,
  cfoApproval:       p.cfo_approval || 'Pending',
  fulfillmentStatus: p.fulfillment_status || 'Pending',
  createdAt:         p.created_at ? p.created_at.replace('T', ' ').substring(0, 16) : '',
  _pk:               p.id,
});

const normalizeVendorInvoice = (i) => ({
  id:                   i.ref_id || i.id,
  vendorName:           i.vendor_name,
  amount:               Number(i.amount || 0),
  dueDate:              i.due_date || '',
  status:               i.status,
  linkedProcurementId:  i.linked_procurement_ref || '',
  description:          i.description || '',
  createdAt:            i.created_at ? i.created_at.split('T')[0] : '',
  _pk:                  i.id,
});

const normalizePayroll = (p) => {
  const basic = Number(p.gross_salary || 0);
  const allowances = Number(p.allowances || 0);
  return {
    id:             p.ref_id || p.id,
    employeeName:   p.employee_name,
    department:     p.department || '',
    location:       p.location || '',
    basicSalary:    basic,
    allowances,
    // Total earnings as recorded (net + deductions): the company cost used by every total/report.
    grossSalary:    p.net_salary == null
      ? basic + allowances + Number(p.extra_expenses || 0)
      : Number(p.net_salary) + Number(p.tax_deducted || 0) + Number(p.other_deductions || 0),
    taxDeducted:    Number(p.tax_deducted || 0),
    otherDeductions: Number(p.other_deductions || 0),
    netSalary:      Number(p.net_salary ?? basic + allowances + Number(p.extra_expenses || 0)),
    payPeriod:      p.pay_period || '',
    designation:    p.designation || '',
    paymentMode:    p.payment_mode || '',
    paymentStatus:  p.payment_status || 'Unpaid',
    payeeType:      p.payee_type || 'Employee',
    paymentDate:    p.payment_date || '',
    chequeNumber:   p.cheque_number || '',
    chequeDate:     p.cheque_date || '',
    extraExpenses:  Number(p.extra_expenses || 0),
    notes:          p.notes || '',
    extra:          p.extra || {},
    _pk:            p.id,
  };
};

const normalizeProject = (p) => ({
  id:           p.ref_id || p.id,
  name:         p.name,
  department:   p.department || '',
  location:     p.location || '',
  targetBudget: Number(p.target_budget || 0),
  startDate:    p.start_date || '',
  status:       p.status,
  description:  p.description || '',
  _pk:          p.id,
});

const normalizeClientInvoice = (c) => ({
  id:            c.ref_id || c.id,
  clientName:    c.client_name,
  amount:        Number(c.amount || 0),
  paymentDate:   c.payment_date || '',
  linkedProject: c.linked_project || '',
  notes:         c.notes || '',
  _pk:           c.id,
});

const normalizeBudget = (b) => ({
  id:     b.id,
  type:   b.budget_type || b.type || 'department',
  name:   b.name,
  amount: Number(b.amount || 0),
  _pk:    b.id,
});

const normalizeAuditLog = (a) => ({
  id:        a.ref_id || String(a.id),
  role:      a.role || 'System',
  user:      a.user_email || '',
  action:    a.action,
  detail:    a.detail || '',
  timestamp: a.timestamp ? a.timestamp.replace('T', ' ').substring(0, 19) : '',
  _pk:       a.id,
});

// Form data (camelCase) -> API payload. On edit, cleared optional fields are sent as null/'' so they really clear.
const toNumber = (v) => (v === '' || v == null ? null : Number(v));

const expensePayload = (data, forEdit = false) => {
  const payload = {
    category:    data.category,
    description: data.description,
    department:  data.department,
    location:    data.location || '',
    project:     data.project || '',
    notes:       data.notes || '',
    extra:       data.extra || {},
    unit:        data.unit || '',
    paid_by:     data.paidBy || '',
    requested_by: data.requestedBy || '',
    approved_by: data.approvedBy || '',
    payment_mode: data.paymentMode || '',
    non_payment_mode: data.nonPaymentMode || '',
  };
  if (!forEdit) payload.receipt = data.receipt || '';
  if (data.expenseDate) payload.expense_date = data.expenseDate;
  // Optional numbers are omitted on create so the server can derive the total from qty x price.
  const optional = { amount: toNumber(data.amount), quantity: toNumber(data.quantity), unit_price: toNumber(data.unitPrice) };
  Object.entries(optional).forEach(([key, value]) => {
    if (value !== null) payload[key] = value;
    else if (forEdit && key !== 'amount') payload[key] = null;
  });
  return payload;
};

const payrollPayload = (data, forEdit = false) => ({
  employee_name: data.employeeName,
  department:    data.department || '',
  location:      data.location || '',
  gross_salary:  Number(data.basicSalary),
  allowances:    Number(data.allowances) || 0,
  tax_deducted:  Number(data.taxDeducted) || 0,
  other_deductions: Number(data.otherDeductions) || 0,
  pay_period:    data.payPeriod || 'Current Month',
  designation:   data.designation || '',
  payment_mode:  data.paymentMode || '',
  payment_status: data.paymentStatus || 'Unpaid',
  payee_type:    data.payeeType || 'Employee',
  extra_expenses: Number(data.extraExpenses) || 0,
  cheque_number: data.chequeNumber || '',
  ...(data.paymentDate || forEdit ? { payment_date: data.paymentDate || null } : {}),
  ...(data.chequeDate || forEdit ? { cheque_date: data.chequeDate || null } : {}),
  notes:         data.notes || '',
  extra:         data.extra || {},
});

const fmtMoney = (n) => `${formatPKR(Number(n))}`;

export const FinanceProvider = ({ children }) => {
  const { user } = useAuth();
  const userRole = user?.role || 'staff';
  const canViewAudit = ['manager', 'cfo', 'admin'].includes(userRole);

  // ── Toast notifications ───────────────────────────────────────────────────
  const [toasts, setToasts] = useState([]);
  const toastId = useRef(0);
  const dismissToast = useCallback((id) => setToasts(prev => prev.filter(t => t.id !== id)), []);
  const notify = useCallback((type, message) => {
    const id = ++toastId.current;
    setToasts(prev => [...prev, { id, type, message }]);
    setTimeout(() => dismissToast(id), type === 'error' ? 6000 : 3500);
  }, [dismissToast]);

  // ── Loading & Error State ─────────────────────────────────────────────────
  const [isLoading,  setIsLoading]  = useState(true);
  const [loadError,  setLoadError]  = useState(null);

  // ── Data State ────────────────────────────────────────────────────────────
  const [expenses,        setExpenses]        = useState([]);
  const [reimbursements,  setReimbursements]  = useState([]);
  const [procurement,     setProcurement]     = useState([]);
  const [vendorInvoices,  setVendorInvoices]  = useState([]);
  const [payroll,         setPayroll]         = useState([]);
  const [projects,        setProjects]        = useState([]);
  const [clientInvoices,  setClientInvoices]  = useState([]);
  const [budgets,         setBudgets]         = useState([]);
  const [auditLogs,       setAuditLogs]       = useState([]);
  const [customFields,    setCustomFields]    = useState({ expenses: [], payroll: [] });

  const reloadCustomFields = useCallback(async () => {
    try {
      const list = await customFieldsAPI.list();
      setCustomFields({
        expenses: list.filter(f => f.dataset === 'expenses'),
        payroll:  list.filter(f => f.dataset === 'payroll'),
      });
    } catch {
      /* columns are optional; the sheets still work without them */
    }
  }, []);

  useEffect(() => { reloadCustomFields(); }, [reloadCustomFields]);

  // ── Fetch helpers ─────────────────────────────────────────────────────────
  const unwrap = (result) =>
    result.status === 'fulfilled' ? (result.value?.results || result.value || []) : [];

  const refreshAuditLogs = useCallback(async () => {
    if (!canViewAudit) return;
    try {
      const data = await auditAPI.list();
      setAuditLogs((data?.results || data || []).map(normalizeAuditLog));
    } catch {
      /* the audit trail is informational; never block the UI on it */
    }
  }, [canViewAudit]);

  // ── Fetch all data on mount ────────────────────────────────────────────────
  const fetchAll = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    const results = await Promise.allSettled([
      expensesAPI.list(),
      expensesAPI.reimbursements.list(),
      procurementAPI.list(),
      procurementAPI.vendorInvoices.list(),
      payrollAPI.list(),
      projectsAPI.list(),
      projectsAPI.clientInvoices.list(),
      budgetingAPI.list(),
      canViewAudit ? auditAPI.list() : Promise.resolve([]),
    ]);
    const [expRes, reimRes, prcRes, viRes, payRes, projRes, ciRes, budRes, audRes] = results;

    setExpenses(unwrap(expRes).map(normalizeExpense));
    setReimbursements(unwrap(reimRes).map(normalizeReimbursement));
    setProcurement(unwrap(prcRes).map(normalizeProcurement));
    setVendorInvoices(unwrap(viRes).map(normalizeVendorInvoice));
    setPayroll(unwrap(payRes).map(normalizePayroll));
    setProjects(unwrap(projRes).map(normalizeProject));
    setClientInvoices(unwrap(ciRes).map(normalizeClientInvoice));
    setBudgets(unwrap(budRes).map(normalizeBudget));
    setAuditLogs(unwrap(audRes).map(normalizeAuditLog));

    // Surface a banner only when the core ledgers failed, not for optional ones.
    const failed = [expRes, reimRes, prcRes, projRes].filter(r => r.status === 'rejected');
    if (failed.length === 4) {
      setLoadError(failed[0].reason?.message || 'Failed to load data from the server.');
    }
    setIsLoading(false);
  }, [canViewAudit]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  /**
   * Run a mutation: on success refresh the (server-written) audit trail and
   * optionally toast; on failure toast the server's message and return
   * undefined so callers can keep their form open.
   */
  const guard = useCallback(async (fn, successMessage) => {
    try {
      const result = await fn();
      if (successMessage) notify('success', successMessage);
      refreshAuditLogs();
      return result ?? true;
    } catch (err) {
      notify('error', err.message || 'Something went wrong. Please try again.');
      return undefined;
    }
  }, [notify, refreshAuditLogs]);

  // ── Expenses ──────────────────────────────────────────────────────────────
  const addExpense = useCallback((data) => guard(async () => {
    const result = await expensesAPI.create(expensePayload(data));
    setExpenses(prev => [normalizeExpense(result), ...prev]);
    return result;
  }, ['cfo', 'admin'].includes(userRole) ? 'Expense added (approved)' : 'Expense submitted for approval'), [guard, userRole]);

  // Admin only (enforced by the server too).
  const updateExpense = useCallback((id, data) => guard(async () => {
    const exp = expenses.find(e => e.id === id);
    if (!exp) return undefined;
    const result = await expensesAPI.update(exp._pk, expensePayload(data, true));
    setExpenses(prev => prev.map(e => (e.id === id ? normalizeExpense(result) : e)));
    return result;
  }, `Expense ${id} updated`), [expenses, guard]);

  const deleteExpense = useCallback((id) => guard(async () => {
    const exp = expenses.find(e => e.id === id);
    if (!exp) return undefined;
    await expensesAPI.remove(exp._pk);
    setExpenses(prev => prev.filter(e => e.id !== id));
    return true;
  }, `Expense ${id} deleted`), [expenses, guard]);

  const decideExpense = useCallback((id, action, message) => guard(async () => {
    const exp = expenses.find(e => e.id === id);
    if (!exp) return;
    const result = await expensesAPI[action](exp._pk);
    setExpenses(prev => prev.map(e => e.id === id ? normalizeExpense(result) : e));
  }, message), [expenses, guard]);

  const approveExpense = useCallback((id) => decideExpense(id, 'approve', `Expense ${id} approved`), [decideExpense]);
  const rejectExpense  = useCallback((id) => decideExpense(id, 'reject',  `Expense ${id} rejected`), [decideExpense]);

  // ── Reimbursements ────────────────────────────────────────────────────────
  const addReimbursement = useCallback((data) => guard(async () => {
    const result = await expensesAPI.reimbursements.create({
      employee_name: data.employeeName,
      amount:        data.amount,
      reason:        data.reason,
      receipt:       data.receipt || '',
      department:    data.department || '',
      location:      data.location || '',
      notes:         data.notes || '',
    });
    setReimbursements(prev => [normalizeReimbursement(result), ...prev]);
    return result;
  }, 'Reimbursement claim submitted'), [guard]);

  const decideReimbursement = useCallback((id, action, message, ...args) => guard(async () => {
    const rmb = reimbursements.find(r => r.id === id);
    if (!rmb) return;
    const result = await expensesAPI.reimbursements[action](rmb._pk, ...args);
    setReimbursements(prev => prev.map(r => r.id === id ? normalizeReimbursement(result) : r));
  }, message), [reimbursements, guard]);

  const approveReimbursement = useCallback((id) => decideReimbursement(id, 'approve', `Reimbursement ${id} approved`), [decideReimbursement]);
  const rejectReimbursement  = useCallback((id) => decideReimbursement(id, 'reject',  `Reimbursement ${id} rejected`), [decideReimbursement]);
  const markReimbursementPaid = useCallback((id, paidDate) =>
    decideReimbursement(id, 'markPaid', `Reimbursement ${id} marked as paid`,
      paidDate || new Date().toISOString().split('T')[0]), [decideReimbursement]);

  // ── Procurement ───────────────────────────────────────────────────────────
  const addProcurement = useCallback((data) => guard(async () => {
    const result = await procurementAPI.create({
      item:           data.item,
      vendor:         data.vendor,
      estimated_cost: data.estimatedCost,
      department:     data.department || '',
      location:       data.location || '',
      project:        data.project || '',
      notes:          data.notes || '',
    });
    setProcurement(prev => [normalizeProcurement(result), ...prev]);
    return result;
  }, 'Purchase request submitted'), [guard]);

  const updateProcurement = useCallback((id, message, call) => guard(async () => {
    const prc = procurement.find(p => p.id === id);
    if (!prc) return;
    const result = await call(prc._pk);
    setProcurement(prev => prev.map(p => p.id === id ? normalizeProcurement(result) : p));
  }, message), [procurement, guard]);

  const approveProcurement = useCallback((id) =>
    updateProcurement(id, `Purchase request ${id} approved`, procurementAPI.approve), [updateProcurement]);
  const rejectProcurement = useCallback((id) =>
    updateProcurement(id, `Purchase request ${id} rejected`, procurementAPI.reject), [updateProcurement]);
  const updateProcurementFulfillment = useCallback((id, fulfillmentStatus) =>
    updateProcurement(id, `${id} marked ${fulfillmentStatus}`,
      (pk) => procurementAPI.updateFulfillment(pk, fulfillmentStatus)), [updateProcurement]);

  // ── Vendor Invoices ───────────────────────────────────────────────────────
  const addVendorInvoice = useCallback((data) => guard(async () => {
    const result = await procurementAPI.vendorInvoices.create({
      vendor_name:            data.vendorName,
      amount:                 data.amount,
      due_date:               data.dueDate || '',
      linked_procurement_ref: data.linkedProcurementId || '',
      description:            data.description || '',
    });
    setVendorInvoices(prev => [normalizeVendorInvoice(result), ...prev]);
    return result;
  }, 'Vendor invoice recorded'), [guard]);

  const markVendorInvoicePaid = useCallback((id) => guard(async () => {
    const inv = vendorInvoices.find(i => i.id === id);
    if (!inv) return;
    const result = await procurementAPI.vendorInvoices.markPaid(inv._pk);
    setVendorInvoices(prev => prev.map(i => i.id === id ? normalizeVendorInvoice(result) : i));
  }, `Invoice ${id} marked as paid`), [vendorInvoices, guard]);

  // ── Payroll ───────────────────────────────────────────────────────────────
  const addPayrollEntry = useCallback((data) => guard(async () => {
    const result = await payrollAPI.create(payrollPayload(data));
    setPayroll(prev => [normalizePayroll(result), ...prev]);
    return result;
  }, 'Payroll entry added'), [guard]);

  // Admin only (enforced by the server too).
  const updatePayrollEntry = useCallback((id, data) => guard(async () => {
    const entry = payroll.find(p => p.id === id);
    if (!entry) return undefined;
    const result = await payrollAPI.update(entry._pk, payrollPayload(data, true));
    setPayroll(prev => prev.map(p => (p.id === id ? normalizePayroll(result) : p)));
    return result;
  }, `Salary entry ${id} updated`), [payroll, guard]);

  const deletePayrollEntry = useCallback((id) => guard(async () => {
    const entry = payroll.find(p => p.id === id);
    if (!entry) return undefined;
    await payrollAPI.remove(entry._pk);
    setPayroll(prev => prev.filter(p => p.id !== id));
    return true;
  }, `Salary entry ${id} deleted`), [payroll, guard]);

  const markPayrollPaid = useCallback((payload) => guard(async () => {
    const res = await payrollAPI.markPaid(payload);
    const list = await payrollAPI.list();
    setPayroll((list?.results || list || []).map(normalizePayroll));
    return res;
  }, 'Salary marked as paid'), [guard]);

  // ── Projects ──────────────────────────────────────────────────────────────
  const addProject = useCallback((data) => guard(async () => {
    const result = await projectsAPI.create({
      name:          data.name,
      department:    data.department || '',
      location:      data.location || '',
      target_budget: data.targetBudget,
      start_date:    data.startDate || new Date().toISOString().split('T')[0],
      description:   data.description || '',
    });
    setProjects(prev => [...prev, normalizeProject(result)]);
    return result;
  }, 'Project created'), [guard]);

  const updateProjectStatus = useCallback((id, newStatus) => guard(async () => {
    const proj = projects.find(p => p.id === id);
    if (!proj) return;
    const result = await projectsAPI.updateStatus(proj._pk, newStatus);
    setProjects(prev => prev.map(p => p.id === id ? normalizeProject(result) : p));
  }, `Project ${id} set to ${newStatus}`), [projects, guard]);

  // ── Client Invoices ───────────────────────────────────────────────────────
  const addClientInvoice = useCallback((data) => guard(async () => {
    const result = await projectsAPI.clientInvoices.create({
      client_name:    data.clientName,
      amount:         data.amount,
      payment_date:   data.paymentDate || new Date().toISOString().split('T')[0],
      linked_project: data.linkedProject || '',
      notes:          data.notes || '',
    });
    setClientInvoices(prev => [normalizeClientInvoice(result), ...prev]);
    return result;
  }, `Revenue of ${fmtMoney(data.amount)} recorded`), [guard]);

  // ── Budgets ───────────────────────────────────────────────────────────────
  const addBudget = useCallback((data) => guard(async () => {
    const result = await budgetingAPI.create({
      budget_type: data.type,
      name:        data.name,
      amount:      data.amount,
      fiscal_year: data.fiscalYear || String(new Date().getFullYear()),
    });
    setBudgets(prev => [...prev, normalizeBudget(result)]);
    return result;
  }, 'Budget created'), [guard]);

  const setBudgetAmount = useCallback((id, newAmount) => guard(async () => {
    const result = await budgetingAPI.updateAmount(id, newAmount);
    setBudgets(prev => prev.map(b => b.id === id ? normalizeBudget(result) : b));
  }, 'Budget updated'), [guard]);

  // ── Derived KPIs ──────────────────────────────────────────────────────────
  const totalRevenue           = clientInvoices.reduce((acc, c) => acc + c.amount, 0);
  const totalApprovedExpenses  = expenses.filter(e => e.status === 'Approved').reduce((acc, e) => acc + e.amount, 0);
  const totalProcurementSpend  = procurement.filter(p => p.cfoApproval === 'Approved').reduce((acc, p) => acc + p.estimatedCost, 0);
  const totalPayrollSpend      = payroll.reduce((acc, p) => acc + p.grossSalary, 0);
  const totalCosts             = totalApprovedExpenses + totalProcurementSpend + totalPayrollSpend;
  const netGrossProfit         = totalRevenue - totalCosts;
  const grossMarginPercent     = totalRevenue > 0 ? ((netGrossProfit / totalRevenue) * 100).toFixed(1) : 0;

  const pendingApprovalsCount =
    expenses.filter(e => e.status === 'Pending').length +
    reimbursements.filter(r => r.status === 'Pending').length +
    procurement.filter(p => p.cfoApproval === 'Pending').length;

  const overdueVendorInvoicesCount = vendorInvoices.filter(i => i.status === 'Overdue').length;

  // ── Reset (re-fetch from server) ──────────────────────────────────────────
  const resetData = useCallback(() => {
    fetchAll();
  }, [fetchAll]);

  return (
    <FinanceContext.Provider value={{
      // Config
      departments:  DEPARTMENTS,
      locations:    LOCATIONS,
      categories:   CATEGORIES,

      // Loading
      isLoading,
      loadError,
      refreshData: fetchAll,
      customFields,
      reloadCustomFields,
      userRole,
      toasts,
      dismissToast,
      notify,

      // Data
      expenses,
      reimbursements,
      procurement,
      vendorInvoices,
      payroll,
      projects,
      clientInvoices,
      budgets,
      auditLogs,

      // KPIs
      totalRevenue,
      totalCosts,
      totalApprovedExpenses,
      totalProcurementSpend,
      totalPayrollSpend,
      netGrossProfit,
      grossMarginPercent,
      pendingApprovalsCount,
      overdueVendorInvoicesCount,

      // Actions
      addExpense,
      updateExpense,
      deleteExpense,
      approveExpense,
      rejectExpense,
      addReimbursement,
      approveReimbursement,
      rejectReimbursement,
      markReimbursementPaid,
      addProcurement,
      approveProcurement,
      rejectProcurement,
      updateProcurementFulfillment,
      addVendorInvoice,
      markVendorInvoicePaid,
      addPayrollEntry,
      updatePayrollEntry,
      deletePayrollEntry,
      markPayrollPaid,
      addProject,
      updateProjectStatus,
      addClientInvoice,
      setBudgetAmount,
      addBudget,
      resetData,
    }}>
      {children}
    </FinanceContext.Provider>
  );
};

export const useFinance = () => {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance must be used within FinanceProvider');
  return ctx;
};
