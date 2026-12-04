/**
 * Salary slip structure, in the order of the Novu Labs "Grade Wise Monthly Salary Slip".
 * Net salary = sum(EARNINGS) - sum(DEDUCTIONS). Keep in step with backend/apps/payroll/models.py.
 * [form/record key, API field, label]
 */
export const EARNINGS = [
  ['basicSalary', 'gross_salary', 'Basic Salary'],
  ['houseRent', 'house_rent', 'House Rent Allowance'],
  ['medicalAllowance', 'medical_allowance', 'Medical Allowance'],
  ['allowances', 'allowances', 'Transport / Fuel Allowance'],
  ['otherAllowance', 'other_allowance', 'Other Allowance'],
  ['overtime', 'overtime', 'Overtime / Incentive'],
  ['extraExpenses', 'extra_expenses', 'Extra Expenses / Reimbursement'],
];

export const DEDUCTIONS = [
  ['taxDeducted', 'tax_deducted', 'Income Tax / Withholding Tax'],
  ['eobi', 'eobi_deduction', 'EOBI / Statutory Deduction'],
  ['loanRecovery', 'loan_recovery', 'Loan / Salary Advance Recovery'],
  ['leaveDeduction', 'leave_deduction', 'Leave Without Pay / Absence'],
  ['otherDeductions', 'other_deductions', 'Other Deduction'],
];

/** Text fields on the slip: [form/record key, API field] */
export const SLIP_TEXT = [
  ['employeeCode', 'employee_code'],
  ['grade', 'grade'],
  ['bankReference', 'bank_reference'],
  ['workingDays', 'working_days'],
  ['otherAllowanceLabel', 'other_allowance_label'],
  ['otherDeductionLabel', 'other_deduction_label'],
];

export const sumOf = (record, list) => list.reduce((total, [key]) => total + (Number(record[key]) || 0), 0);

/** Salaries paid before extra expenses became part of net pay keep their original amount. */
export const extraInNet = (p) => p.grossSalary >= sumOf(p, EARNINGS) - 0.005;
