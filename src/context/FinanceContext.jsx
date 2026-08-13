import React, { createContext, useContext, useState, useEffect } from 'react';

const FinanceContext = createContext(null);

const STORAGE_KEY = 'finance_portal_v1_data';

// Default Seed Data
const initialDepartments = ['Engineering', 'Product', 'Marketing', 'Sales', 'Operations', 'HR', 'Finance'];
const initialLocations = ['San Francisco (HQ)', 'London', 'Tokyo', 'New York', 'Singapore'];
const initialExpenseCategories = ['Software Licenses', 'Hardware & Equipment', 'Travel & Lodging', 'Office Supplies', 'Client Entertainment', 'Events & Conferences', 'Professional Services', 'Subscriptions', 'Other'];

const initialProjects = [
  { id: 'PRJ-101', name: 'GRC Platform (Governance, Risk & Compliance)', department: 'Finance', location: 'San Francisco (HQ)', targetBudget: 150000, startDate: '2026-02-15', status: 'Ongoing', description: 'Enterprise Governance, Risk Management & Financial Audit Compliance System' },
  { id: 'PRJ-102', name: 'LMS Enterprise (Learning Management System)', department: 'HR', location: 'London', targetBudget: 75000, startDate: '2026-03-01', status: 'Ongoing', description: 'Internal Corporate Employee Training, Skills Certification & Onboarding Platform' },
  { id: 'PRJ-103', name: 'EMS Core Suite (Enterprise Management System)', department: 'Operations', location: 'New York', targetBudget: 220000, startDate: '2026-01-10', status: 'Ongoing', description: 'Centralized ERP Enterprise Management & Resource Planning System' },
  { id: 'PRJ-104', name: 'Cloud Infrastructure Upgrade', department: 'Engineering', location: 'San Francisco (HQ)', targetBudget: 120000, startDate: '2026-01-15', status: 'Ongoing', description: 'AWS Multi-Region Server Expansion & Kubernetes Migration' },
  { id: 'PRJ-105', name: 'AI Platform Assistant v2', department: 'Product', location: 'San Francisco (HQ)', targetBudget: 85000, startDate: '2026-02-01', status: 'Ongoing', description: 'LLM AI Automated Workflow & Copilot Integration' },
  { id: 'PRJ-106', name: 'Enterprise CRM Migration', department: 'Sales', location: 'New York', targetBudget: 45000, startDate: '2026-04-01', status: 'Completed', description: 'Legacy Sales Database Migration to Salesforce Enterprise' }
];

const initialBudgets = [
  { id: 'BGD-01', type: 'department', name: 'Engineering', amount: 350000 },
  { id: 'BGD-02', type: 'department', name: 'Product', amount: 180000 },
  { id: 'BGD-03', type: 'department', name: 'Marketing', amount: 150000 },
  { id: 'BGD-04', type: 'department', name: 'Sales', amount: 140000 },
  { id: 'BGD-05', type: 'department', name: 'Operations', amount: 250000 },
  { id: 'BGD-06', type: 'department', name: 'Finance', amount: 180000 },
  { id: 'BGD-07', type: 'department', name: 'HR', amount: 120000 },
  { id: 'BGD-08', type: 'location', name: 'San Francisco (HQ)', amount: 500000 },
  { id: 'BGD-09', type: 'location', name: 'London', amount: 200000 },
  { id: 'BGD-10', type: 'location', name: 'Tokyo', amount: 150000 },
  { id: 'BGD-11', type: 'location', name: 'New York', amount: 280000 },
  { id: 'BGD-12', type: 'location', name: 'Singapore', amount: 120000 }
];

const mockReceiptSvg = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400" viewBox="0 0 300 400"><rect width="300" height="400" fill="%23ecfdf5" rx="10"/><text x="20" y="40" fill="%23047857" font-size="20" font-weight="bold">OFFICIAL RECEIPT</text><line x1="20" y1="55" x2="280" y2="55" stroke="%23a7f3d0" stroke-width="2"/><text x="20" y="90" fill="%23475569" font-size="12">Merchant: Enterprise Systems Corp</text><text x="20" y="110" fill="%23475569" font-size="12">Date: 2026-08-10</text><text x="20" y="130" fill="%23475569" font-size="12">Auth Code: TXN-998231</text><rect x="20" y="160" width="260" height="150" fill="%23ffffff" rx="5" stroke="%23cbd5e1"/><text x="35" y="190" fill="%230f172a" font-size="12">• GRC Audit License Suite</text><text x="230" y="190" fill="%230f172a" font-size="12">$14,500</text><text x="35" y="220" fill="%230f172a" font-size="12">• EMS Data Connectors</text><text x="230" y="220" fill="%230f172a" font-size="12">$8,200</text><line x1="35" y1="260" x2="265" y2="260" stroke="%23e2e8f0" stroke-dasharray="4"/><text x="35" y="290" fill="%230f172a" font-size="16" font-weight="bold">TOTAL PAID:</text><text x="200" y="290" fill="%23047857" font-size="16" font-weight="bold">$22,700</text><text x="20" y="360" fill="%2364748b" font-size="10">Verified by Finance Department Portal</text></svg>';

const initialExpenses = [
  { id: 'EXP-1001', category: 'Software Licenses', description: 'GRC Risk Assessment & Regulatory Compliance Engine', amount: 28500, department: 'Finance', location: 'San Francisco (HQ)', project: 'GRC Platform (Governance, Risk & Compliance)', status: 'Approved', managerApproval: 'Approved', cfoApproval: 'Approved', receipt: mockReceiptSvg, createdBy: 'Finance Staff', createdAt: '2026-08-01 10:15' },
  { id: 'EXP-1002', category: 'Subscriptions', description: 'LMS Enterprise Cloud Platform & SCORM Courseware Licenses', amount: 16200, department: 'HR', location: 'London', project: 'LMS Enterprise (Learning Management System)', status: 'Approved', managerApproval: 'Approved', cfoApproval: 'Approved', receipt: mockReceiptSvg, createdBy: 'Finance Staff', createdAt: '2026-08-02 11:30' },
  { id: 'EXP-1003', category: 'Professional Services', description: 'EMS Core Suite Integration & ERP Consulting', amount: 42000, department: 'Operations', location: 'New York', project: 'EMS Core Suite (Enterprise Management System)', status: 'Approved', managerApproval: 'Approved', cfoApproval: 'Approved', receipt: mockReceiptSvg, createdBy: 'Finance Staff', createdAt: '2026-08-04 14:10' },
  { id: 'EXP-1004', category: 'Software Licenses', description: 'GitHub Enterprise Annual Seat Licensing', amount: 14500, department: 'Engineering', location: 'San Francisco (HQ)', project: 'Cloud Infrastructure Upgrade', status: 'Approved', managerApproval: 'Approved', cfoApproval: 'Approved', receipt: mockReceiptSvg, createdBy: 'Finance Staff', createdAt: '2026-08-05 09:20' },
  { id: 'EXP-1005', category: 'Hardware & Equipment', description: 'Apple M3 Max Workstations for LMS Content Creators', amount: 12800, department: 'HR', location: 'London', project: 'LMS Enterprise (Learning Management System)', status: 'Pending', managerApproval: 'Approved', cfoApproval: 'Pending', receipt: mockReceiptSvg, createdBy: 'Finance Staff', createdAt: '2026-08-11 16:45' }
];

const initialReimbursements = [
  { id: 'RMB-2001', employeeName: 'Sarah Jenkins', amount: 1250, reason: 'EMS Implementation Onsite Workshop Expenses', receipt: mockReceiptSvg, department: 'Operations', location: 'New York', status: 'Paid', paidDate: '2026-08-05', createdAt: '2026-08-02 11:00' },
  { id: 'RMB-2002', employeeName: 'Alex Rivera', amount: 850, reason: 'GRC Regulatory Auditor Conference Registration', receipt: mockReceiptSvg, department: 'Finance', location: 'San Francisco (HQ)', status: 'Approved', paidDate: null, createdAt: '2026-08-09 15:10' },
  { id: 'RMB-2003', employeeName: 'David Chen', amount: 620, reason: 'LMS Video Production Equipment', receipt: mockReceiptSvg, department: 'HR', location: 'London', status: 'Pending', paidDate: null, createdAt: '2026-08-13 10:05' }
];

const initialProcurement = [
  { id: 'PRC-3001', item: 'GRC Automated Security & ISO Audit Software Suite', vendor: 'MetricStream Inc', estimatedCost: 48000, department: 'Finance', location: 'San Francisco (HQ)', project: 'GRC Platform (Governance, Risk & Compliance)', status: 'Delivered', cfoApproval: 'Approved', fulfillmentStatus: 'Delivered', createdAt: '2026-07-15 09:00' },
  { id: 'PRC-3002', item: 'LMS Enterprise Video Streaming Infrastructure', vendor: 'Vimeo Enterprise', estimatedCost: 18500, department: 'HR', location: 'London', project: 'LMS Enterprise (Learning Management System)', status: 'Ordered', cfoApproval: 'Approved', fulfillmentStatus: 'Ordered', createdAt: '2026-08-04 13:30' },
  { id: 'PRC-3003', item: 'EMS Core SAP & Oracle Database Integration Modules', vendor: 'SAP America', estimatedCost: 68000, department: 'Operations', location: 'New York', project: 'EMS Core Suite (Enterprise Management System)', status: 'Approved', cfoApproval: 'Approved', fulfillmentStatus: 'Ordered', createdAt: '2026-08-08 11:45' }
];

const initialPayroll = [
  { id: 'PAY-4001', employeeName: 'Marcus Vance', department: 'Finance', location: 'San Francisco (HQ)', grossSalary: 14500, payPeriod: 'August 2026', designation: 'Lead GRC Compliance Officer' },
  { id: 'PAY-4002', employeeName: 'Elena Rostova', department: 'HR', location: 'London', grossSalary: 12500, payPeriod: 'August 2026', designation: 'Head of LMS Employee Development' },
  { id: 'PAY-4003', employeeName: 'James Montgomery', department: 'Operations', location: 'New York', grossSalary: 13500, payPeriod: 'August 2026', designation: 'EMS Solutions Architect' },
  { id: 'PAY-4004', employeeName: 'Aisha Patel', department: 'Sales', location: 'New York', grossSalary: 11000, payPeriod: 'August 2026', designation: 'Head of Enterprise Sales' },
  { id: 'PAY-4005', employeeName: 'Kenji Takahashi', department: 'Engineering', location: 'San Francisco (HQ)', grossSalary: 12000, payPeriod: 'August 2026', designation: 'Senior Cloud Engineer' }
];

const initialVendorInvoices = [
  { id: 'INV-5001', vendorName: 'MetricStream Inc', amount: 48000, dueDate: '2026-08-25', status: 'Unpaid', linkedProcurementId: 'PRC-3001', description: 'GRC Software Suite License Invoice', createdAt: '2026-08-01' },
  { id: 'INV-5002', vendorName: 'SAP America', amount: 68000, dueDate: '2026-08-30', status: 'Unpaid', linkedProcurementId: 'PRC-3003', description: 'EMS Integration License Invoice', createdAt: '2026-08-05' },
  { id: 'INV-5003', vendorName: 'Vimeo Enterprise', amount: 18500, dueDate: '2026-08-10', status: 'Paid', linkedProcurementId: 'PRC-3002', description: 'LMS Video Hosting Annual Renewal', createdAt: '2026-08-02' }
];

const initialClientInvoices = [
  { id: 'CLI-6001', clientName: 'Apex Financial Holdings', amount: 210000, paymentDate: '2026-08-02', linkedProject: 'GRC Platform (Governance, Risk & Compliance)', notes: 'GRC Compliance Deployment Milestone 1 Payment Received' },
  { id: 'CLI-6002', clientName: 'Global Learning Partners', amount: 115000, paymentDate: '2026-08-08', linkedProject: 'LMS Enterprise (Learning Management System)', notes: 'LMS Portal Integration & Training Content Payment Received' },
  { id: 'CLI-6003', clientName: 'Nexus Operations Corp', amount: 280000, paymentDate: '2026-08-10', linkedProject: 'EMS Core Suite (Enterprise Management System)', notes: 'EMS Enterprise Resource System Phase 1 Payment Received' }
];

const initialAuditTrail = [
  { id: 'AUD-001', role: 'CFO', action: 'Approved Expense', detail: 'Approved Expense EXP-1001 for GRC Risk Engine ($28,500)', timestamp: '2026-08-01 11:20:04' },
  { id: 'AUD-002', role: 'Finance Staff', action: 'Logged Client Payment', detail: 'Recorded $210,000 received from Apex Financial for GRC Platform', timestamp: '2026-08-02 09:15:33' },
  { id: 'AUD-003', role: 'CFO', action: 'Approved Procurement', detail: 'Approved purchase request PRC-3001 MetricStream GRC ($48,000)', timestamp: '2026-08-04 14:02:19' },
  { id: 'AUD-004', role: 'Finance Staff', action: 'Paid Reimbursement', detail: 'Marked reimbursement RMB-2001 ($1,250) for Sarah Jenkins as Paid', timestamp: '2026-08-05 16:45:10' }
];

export const FinanceProvider = ({ children }) => {
  const [userRole, setUserRole] = useState(() => {
    return localStorage.getItem('finance_user_role') || 'cfo';
  });

  const [departments, setDepartments] = useState(initialDepartments);
  const [locations, setLocations] = useState(initialLocations);
  const [categories, setCategories] = useState(initialExpenseCategories);
  const [projects, setProjects] = useState(initialProjects);
  const [budgets, setBudgets] = useState(initialBudgets);
  const [expenses, setExpenses] = useState(initialExpenses);
  const [reimbursements, setReimbursements] = useState(initialReimbursements);
  const [procurement, setProcurement] = useState(initialProcurement);
  const [payroll, setPayroll] = useState(initialPayroll);
  const [vendorInvoices, setVendorInvoices] = useState(initialVendorInvoices);
  const [clientInvoices, setClientInvoices] = useState(initialClientInvoices);
  const [auditLogs, setAuditLogs] = useState(initialAuditTrail);

  useEffect(() => {
    localStorage.setItem('finance_user_role', userRole);
  }, [userRole]);

  const logAudit = (action, detail) => {
    const roleName = userRole === 'cfo' ? 'CFO' : userRole === 'manager' ? 'Manager' : userRole === 'staff' ? 'Finance Staff' : 'Admin';
    const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const newLog = {
      id: `AUD-${Date.now().toString().slice(-4)}`,
      role: roleName,
      action,
      detail,
      timestamp: now
    };
    setAuditLogs(prev => [newLog, ...prev]);
  };

  const addExpense = (data) => {
    const newExp = {
      id: `EXP-${1000 + expenses.length + 1}`,
      ...data,
      status: 'Pending',
      managerApproval: 'Pending',
      cfoApproval: 'Pending',
      createdBy: 'Finance Staff',
      createdAt: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };
    setExpenses(prev => [newExp, ...prev]);
    logAudit('Created Expense', `Logged expense ${newExp.id} for ${data.category} ($${data.amount.toLocaleString()})`);
  };

  const approveExpense = (id, approverRole) => {
    setExpenses(prev => prev.map(exp => {
      if (exp.id === id) {
        let mgrApp = exp.managerApproval;
        let cfoApp = exp.cfoApproval;
        if (approverRole === 'manager') mgrApp = 'Approved';
        if (approverRole === 'cfo') {
          cfoApp = 'Approved';
          mgrApp = 'Approved';
        }
        const isFullyApproved = cfoApp === 'Approved';
        return {
          ...exp,
          managerApproval: mgrApp,
          cfoApproval: cfoApp,
          status: isFullyApproved ? 'Approved' : 'Pending'
        };
      }
      return exp;
    }));
    logAudit('Approved Expense', `${approverRole.toUpperCase()} approved expense ${id}`);
  };

  const rejectExpense = (id, approverRole) => {
    setExpenses(prev => prev.map(exp => {
      if (exp.id === id) {
        return {
          ...exp,
          status: 'Rejected',
          managerApproval: approverRole === 'manager' ? 'Rejected' : exp.managerApproval,
          cfoApproval: approverRole === 'cfo' ? 'Rejected' : exp.cfoApproval
        };
      }
      return exp;
    }));
    logAudit('Rejected Expense', `${approverRole.toUpperCase()} rejected expense ${id}`);
  };

  const addReimbursement = (data) => {
    const newRmb = {
      id: `RMB-${2000 + reimbursements.length + 1}`,
      ...data,
      status: 'Pending',
      paidDate: null,
      createdAt: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };
    setReimbursements(prev => [newRmb, ...prev]);
    logAudit('Created Reimbursement Claim', `Logged reimbursement ${newRmb.id} for ${data.employeeName} ($${data.amount.toLocaleString()})`);
  };

  const approveReimbursement = (id) => {
    setReimbursements(prev => prev.map(r => r.id === id ? { ...r, status: 'Approved' } : r));
    logAudit('Approved Reimbursement', `CFO approved reimbursement claim ${id}`);
  };

  const markReimbursementPaid = (id, paidDate) => {
    setReimbursements(prev => prev.map(r => r.id === id ? { ...r, status: 'Paid', paidDate: paidDate || new Date().toISOString().split('T')[0] } : r));
    logAudit('Paid Reimbursement', `Finance staff marked reimbursement ${id} as Paid`);
  };

  const addProcurement = (data) => {
    const newPrc = {
      id: `PRC-${3000 + procurement.length + 1}`,
      ...data,
      status: 'Pending Approval',
      cfoApproval: 'Pending',
      fulfillmentStatus: 'Pending',
      createdAt: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };
    setProcurement(prev => [newPrc, ...prev]);
    logAudit('Created Purchase Request', `Raised procurement request ${newPrc.id} for ${data.item} ($${data.estimatedCost.toLocaleString()})`);
  };

  const approveProcurement = (id) => {
    setProcurement(prev => prev.map(p => p.id === id ? { ...p, cfoApproval: 'Approved', status: 'Approved' } : p));
    logAudit('Approved Procurement', `CFO approved purchase request ${id}`);
  };

  const updateProcurementFulfillment = (id, fulfillmentStatus) => {
    setProcurement(prev => prev.map(p => p.id === id ? { ...p, fulfillmentStatus, status: fulfillmentStatus } : p));
    logAudit('Updated Procurement Status', `Fulfillment for ${id} set to ${fulfillmentStatus}`);
  };

  const setBudgetAmount = (id, newAmount) => {
    setBudgets(prev => prev.map(b => b.id === id ? { ...b, amount: Number(newAmount) } : b));
    logAudit('Updated Budget', `Adjusted budget ${id} limit to $${Number(newAmount).toLocaleString()}`);
  };

  const addPayrollEntry = (data) => {
    const newPay = {
      id: `PAY-${4000 + payroll.length + 1}`,
      ...data,
      payPeriod: 'August 2026'
    };
    setPayroll(prev => [newPay, ...prev]);
    logAudit('Added Payroll Entry', `Added payroll entry for ${data.employeeName} ($${data.grossSalary.toLocaleString()})`);
  };

  const addVendorInvoice = (data) => {
    const newInv = {
      id: `INV-${5000 + vendorInvoices.length + 1}`,
      ...data,
      status: 'Unpaid',
      createdAt: new Date().toISOString().split('T')[0]
    };
    setVendorInvoices(prev => [newInv, ...prev]);
    logAudit('Logged Vendor Invoice', `Recorded invoice ${newInv.id} from ${data.vendorName} ($${data.amount.toLocaleString()})`);
  };

  const markVendorInvoicePaid = (id) => {
    setVendorInvoices(prev => prev.map(inv => inv.id === id ? { ...inv, status: 'Paid' } : inv));
    logAudit('Paid Vendor Invoice', `Marked vendor invoice ${id} as Paid`);
  };

  const addClientInvoice = (data) => {
    const newCli = {
      id: `CLI-${6000 + clientInvoices.length + 1}`,
      ...data
    };
    setClientInvoices(prev => [newCli, ...prev]);
    logAudit('Logged Client Revenue', `Recorded payment of $${data.amount.toLocaleString()} received from ${data.clientName}`);
  };

  const addProject = (data) => {
    const newProj = {
      id: `PRJ-${100 + projects.length + 1}`,
      ...data,
      status: 'Ongoing'
    };
    setProjects(prev => [...prev, newProj]);
    logAudit('Created Project', `Started new internal project ${newProj.name}`);
  };

  const updateProjectStatus = (id, newStatus) => {
    setProjects(prev => prev.map(p => p.id === id ? { ...p, status: newStatus } : p));
    logAudit('Updated Project Status', `Set project ${id} status to ${newStatus}`);
  };

  const resetData = () => {
    setDepartments(initialDepartments);
    setLocations(initialLocations);
    setCategories(initialExpenseCategories);
    setProjects(initialProjects);
    setBudgets(initialBudgets);
    setExpenses(initialExpenses);
    setReimbursements(initialReimbursements);
    setProcurement(initialProcurement);
    setPayroll(initialPayroll);
    setVendorInvoices(initialVendorInvoices);
    setClientInvoices(initialClientInvoices);
    setAuditLogs(initialAuditTrail);
    localStorage.removeItem(STORAGE_KEY);
    logAudit('System Reset', 'Reset all portal data back to factory defaults');
  };

  const totalRevenue = clientInvoices.reduce((acc, c) => acc + Number(c.amount || 0), 0);
  const totalApprovedExpenses = expenses.filter(e => e.status === 'Approved').reduce((acc, e) => acc + Number(e.amount || 0), 0);
  const totalProcurementSpend = procurement.filter(p => p.cfoApproval === 'Approved').reduce((acc, p) => acc + Number(p.estimatedCost || 0), 0);
  const totalPayrollSpend = payroll.reduce((acc, p) => acc + Number(p.grossSalary || 0), 0);
  const totalCosts = totalApprovedExpenses + totalProcurementSpend + totalPayrollSpend;
  const netGrossProfit = totalRevenue - totalCosts;
  const grossMarginPercent = totalRevenue > 0 ? ((netGrossProfit / totalRevenue) * 100).toFixed(1) : 0;

  const pendingApprovalsCount = expenses.filter(e => e.status === 'Pending').length + 
                                reimbursements.filter(r => r.status === 'Pending').length + 
                                procurement.filter(p => p.cfoApproval === 'Pending').length;

  const overdueVendorInvoicesCount = vendorInvoices.filter(i => i.status === 'Overdue').length;

  return (
    <FinanceContext.Provider value={{
      userRole,
      setUserRole,
      departments,
      locations,
      categories,
      projects,
      budgets,
      expenses,
      reimbursements,
      procurement,
      payroll,
      vendorInvoices,
      clientInvoices,
      auditLogs,
      totalRevenue,
      totalCosts,
      totalApprovedExpenses,
      totalProcurementSpend,
      totalPayrollSpend,
      netGrossProfit,
      grossMarginPercent,
      pendingApprovalsCount,
      overdueVendorInvoicesCount,
      addExpense,
      approveExpense,
      rejectExpense,
      addReimbursement,
      approveReimbursement,
      markReimbursementPaid,
      addProcurement,
      approveProcurement,
      updateProcurementFulfillment,
      setBudgetAmount,
      addPayrollEntry,
      addVendorInvoice,
      markVendorInvoicePaid,
      addClientInvoice,
      addProject,
      updateProjectStatus,
      resetData
    }}>
      {children}
    </FinanceContext.Provider>
  );
};

export const useFinance = () => useContext(FinanceContext);
