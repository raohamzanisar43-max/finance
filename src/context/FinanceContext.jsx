/**
 * Finance Portal — Finance Context (API-Connected)
 * Fetches all data from the real Django DRF microservices backend.
 * Falls back gracefully with error states and loading indicators.
 */
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  expensesAPI,
  procurementAPI,
  payrollAPI,
  projectsAPI,
  budgetingAPI,
  auditAPI,
} from '../services/api';

const FinanceContext = createContext(null);

// Static reference data (not stored in backend — just config)
const DEPARTMENTS = ['Engineering', 'Product', 'Marketing', 'Sales', 'Operations', 'HR', 'Finance'];
const LOCATIONS   = ['San Francisco (HQ)', 'London', 'Tokyo', 'New York', 'Singapore'];
const CATEGORIES  = [
  'Software Licenses', 'Hardware & Equipment', 'Travel & Lodging',
  'Office Supplies', 'Client Entertainment', 'Events & Conferences',
  'Professional Services', 'Subscriptions', 'Other'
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

const normalizePayroll = (p) => ({
  id:             p.ref_id || p.id,
  employeeName:   p.employee_name,
  department:     p.department || '',
  location:       p.location || '',
  grossSalary:    Number(p.gross_salary || 0),
  payPeriod:      p.pay_period || '',
  designation:    p.designation || '',
  _pk:            p.id,
});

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
  id:        a.id || a.log_id,
  role:      a.actor_role || a.role || 'System',
  action:    a.action,
  detail:    a.detail || a.description || '',
  timestamp: a.timestamp || a.created_at || '',
  _pk:       a.id,
});


export const FinanceProvider = ({ children }) => {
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

  // ── Fetch all data on mount ────────────────────────────────────────────────
  const fetchAll = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [
        expRes, reimRes, prcRes, viRes,
        payRes, projRes, ciRes, budRes, audRes
      ] = await Promise.allSettled([
        expensesAPI.list(),
        expensesAPI.reimbursements.list(),
        procurementAPI.list(),
        procurementAPI.vendorInvoices.list(),
        payrollAPI.list(),
        projectsAPI.list(),
        projectsAPI.clientInvoices.list(),
        budgetingAPI.list(),
        auditAPI.list(),
      ]);

      const getValue = (result) => result.status === 'fulfilled' ? (result.value?.results || result.value || []) : [];

      setExpenses(getValue(expRes).map(normalizeExpense));
      setReimbursements(getValue(reimRes).map(normalizeReimbursement));
      setProcurement(getValue(prcRes).map(normalizeProcurement));
      setVendorInvoices(getValue(viRes).map(normalizeVendorInvoice));
      setPayroll(getValue(payRes).map(normalizePayroll));
      setProjects(getValue(projRes).map(normalizeProject));
      setClientInvoices(getValue(ciRes).map(normalizeClientInvoice));
      setBudgets(getValue(budRes).map(normalizeBudget));
      setAuditLogs(getValue(audRes).map(normalizeAuditLog));

    } catch (err) {
      setLoadError(err.message || 'Failed to load data from server.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // ── Log Audit Entry ────────────────────────────────────────────────────────
  const logAudit = useCallback(async (action, detail, role = 'Finance Staff') => {
    try {
      const result = await auditAPI.create({ action, detail, actor_role: role });
      if (result) {
        setAuditLogs(prev => [normalizeAuditLog(result), ...prev]);
      }
    } catch {
      // Non-critical — don't fail on audit errors
      const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
      setAuditLogs(prev => [{
        id: `AUD-${Date.now()}`, role, action, detail, timestamp: now
      }, ...prev]);
    }
  }, []);

  // ── Expenses ──────────────────────────────────────────────────────────────
  const addExpense = useCallback(async (data) => {
    const payload = {
      category:    data.category,
      description: data.description,
      amount:      data.amount,
      department:  data.department,
      location:    data.location || '',
      project:     data.project || '',
      receipt:     data.receipt || '',
      notes:       data.notes || '',
    };
    const result = await expensesAPI.create(payload);
    setExpenses(prev => [normalizeExpense(result), ...prev]);
    logAudit('Created Expense', `Logged expense ${result.ref_id} for ${data.category} ($${Number(data.amount).toLocaleString()})`);
    return result;
  }, [logAudit]);

  const approveExpense = useCallback(async (id) => {
    const exp = expenses.find(e => e.id === id);
    if (!exp) return;
    const result = await expensesAPI.approve(exp._pk);
    setExpenses(prev => prev.map(e => e.id === id ? normalizeExpense(result) : e));
    logAudit('Approved Expense', `Approved expense ${id}`);
  }, [expenses, logAudit]);

  const rejectExpense = useCallback(async (id) => {
    const exp = expenses.find(e => e.id === id);
    if (!exp) return;
    const result = await expensesAPI.reject(exp._pk);
    setExpenses(prev => prev.map(e => e.id === id ? normalizeExpense(result) : e));
    logAudit('Rejected Expense', `Rejected expense ${id}`);
  }, [expenses, logAudit]);

  // ── Reimbursements ────────────────────────────────────────────────────────
  const addReimbursement = useCallback(async (data) => {
    const payload = {
      employee_name: data.employeeName,
      amount:        data.amount,
      reason:        data.reason,
      receipt:       data.receipt || '',
      department:    data.department || '',
      location:      data.location || '',
      notes:         data.notes || '',
    };
    const result = await expensesAPI.reimbursements.create(payload);
    setReimbursements(prev => [normalizeReimbursement(result), ...prev]);
    logAudit('Created Reimbursement Claim', `Logged reimbursement ${result.ref_id} for ${data.employeeName} ($${Number(data.amount).toLocaleString()})`);
    return result;
  }, [logAudit]);

  const approveReimbursement = useCallback(async (id) => {
    const rmb = reimbursements.find(r => r.id === id);
    if (!rmb) return;
    const result = await expensesAPI.reimbursements.approve(rmb._pk);
    setReimbursements(prev => prev.map(r => r.id === id ? normalizeReimbursement(result) : r));
    logAudit('Approved Reimbursement', `CFO approved reimbursement claim ${id}`);
  }, [reimbursements, logAudit]);

  const markReimbursementPaid = useCallback(async (id, paidDate) => {
    const rmb = reimbursements.find(r => r.id === id);
    if (!rmb) return;
    const result = await expensesAPI.reimbursements.markPaid(rmb._pk, paidDate || new Date().toISOString().split('T')[0]);
    setReimbursements(prev => prev.map(r => r.id === id ? normalizeReimbursement(result) : r));
    logAudit('Paid Reimbursement', `Finance staff marked reimbursement ${id} as Paid`);
  }, [reimbursements, logAudit]);

  // ── Procurement ───────────────────────────────────────────────────────────
  const addProcurement = useCallback(async (data) => {
    const payload = {
      item:           data.item,
      vendor:         data.vendor,
      estimated_cost: data.estimatedCost,
      department:     data.department || '',
      location:       data.location || '',
      project:        data.project || '',
      notes:          data.notes || '',
    };
    const result = await procurementAPI.create(payload);
    setProcurement(prev => [normalizeProcurement(result), ...prev]);
    logAudit('Created Purchase Request', `Raised procurement request ${result.ref_id} for ${data.item} ($${Number(data.estimatedCost).toLocaleString()})`);
    return result;
  }, [logAudit]);

  const approveProcurement = useCallback(async (id) => {
    const prc = procurement.find(p => p.id === id);
    if (!prc) return;
    const result = await procurementAPI.approve(prc._pk);
    setProcurement(prev => prev.map(p => p.id === id ? normalizeProcurement(result) : p));
    logAudit('Approved Procurement', `CFO approved purchase request ${id}`);
  }, [procurement, logAudit]);

  const updateProcurementFulfillment = useCallback(async (id, fulfillmentStatus) => {
    const prc = procurement.find(p => p.id === id);
    if (!prc) return;
    const result = await procurementAPI.updateFulfillment(prc._pk, fulfillmentStatus);
    setProcurement(prev => prev.map(p => p.id === id ? normalizeProcurement(result) : p));
    logAudit('Updated Procurement Status', `Fulfillment for ${id} set to ${fulfillmentStatus}`);
  }, [procurement, logAudit]);

  // ── Vendor Invoices ───────────────────────────────────────────────────────
  const addVendorInvoice = useCallback(async (data) => {
    const payload = {
      vendor_name:             data.vendorName,
      amount:                  data.amount,
      due_date:                data.dueDate || '',
      linked_procurement_ref:  data.linkedProcurementId || '',
      description:             data.description || '',
    };
    const result = await procurementAPI.vendorInvoices.create(payload);
    setVendorInvoices(prev => [normalizeVendorInvoice(result), ...prev]);
    logAudit('Logged Vendor Invoice', `Recorded invoice ${result.ref_id} from ${data.vendorName} ($${Number(data.amount).toLocaleString()})`);
    return result;
  }, [logAudit]);

  const markVendorInvoicePaid = useCallback(async (id) => {
    const inv = vendorInvoices.find(i => i.id === id);
    if (!inv) return;
    const result = await procurementAPI.vendorInvoices.markPaid(inv._pk);
    setVendorInvoices(prev => prev.map(i => i.id === id ? normalizeVendorInvoice(result) : i));
    logAudit('Paid Vendor Invoice', `Marked vendor invoice ${id} as Paid`);
  }, [vendorInvoices, logAudit]);

  // ── Payroll ───────────────────────────────────────────────────────────────
  const addPayrollEntry = useCallback(async (data) => {
    const payload = {
      employee_name: data.employeeName,
      department:    data.department || '',
      location:      data.location || '',
      gross_salary:  data.grossSalary,
      pay_period:    data.payPeriod || 'Current Month',
      designation:   data.designation || '',
    };
    const result = await payrollAPI.create(payload);
    setPayroll(prev => [normalizePayroll(result), ...prev]);
    logAudit('Added Payroll Entry', `Added payroll entry for ${data.employeeName} ($${Number(data.grossSalary).toLocaleString()})`);
    return result;
  }, [logAudit]);

  // ── Projects ──────────────────────────────────────────────────────────────
  const addProject = useCallback(async (data) => {
    const payload = {
      name:          data.name,
      department:    data.department || '',
      location:      data.location || '',
      target_budget: data.targetBudget,
      start_date:    data.startDate || new Date().toISOString().split('T')[0],
      description:   data.description || '',
    };
    const result = await projectsAPI.create(payload);
    setProjects(prev => [...prev, normalizeProject(result)]);
    logAudit('Created Project', `Started new internal project ${data.name}`);
    return result;
  }, [logAudit]);

  const updateProjectStatus = useCallback(async (id, newStatus) => {
    const proj = projects.find(p => p.id === id);
    if (!proj) return;
    const result = await projectsAPI.updateStatus(proj._pk, newStatus);
    setProjects(prev => prev.map(p => p.id === id ? normalizeProject(result) : p));
    logAudit('Updated Project Status', `Set project ${id} status to ${newStatus}`);
  }, [projects, logAudit]);

  // ── Client Invoices ───────────────────────────────────────────────────────
  const addClientInvoice = useCallback(async (data) => {
    const payload = {
      client_name:    data.clientName,
      amount:         data.amount,
      payment_date:   data.paymentDate || new Date().toISOString().split('T')[0],
      linked_project: data.linkedProject || '',
      notes:          data.notes || '',
    };
    const result = await projectsAPI.clientInvoices.create(payload);
    setClientInvoices(prev => [normalizeClientInvoice(result), ...prev]);
    logAudit('Logged Client Revenue', `Recorded payment of $${Number(data.amount).toLocaleString()} received from ${data.clientName}`);
    return result;
  }, [logAudit]);

  // ── Budgets ───────────────────────────────────────────────────────────────
  const setBudgetAmount = useCallback(async (id, newAmount) => {
    const result = await budgetingAPI.updateAmount(id, newAmount);
    setBudgets(prev => prev.map(b => b.id === id ? normalizeBudget(result) : b));
    logAudit('Updated Budget', `Adjusted budget ${id} limit to $${Number(newAmount).toLocaleString()}`);
  }, [logAudit]);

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
      approveExpense,
      rejectExpense,
      addReimbursement,
      approveReimbursement,
      markReimbursementPaid,
      addProcurement,
      approveProcurement,
      updateProcurementFulfillment,
      addVendorInvoice,
      markVendorInvoicePaid,
      addPayrollEntry,
      addProject,
      updateProjectStatus,
      addClientInvoice,
      setBudgetAmount,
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
