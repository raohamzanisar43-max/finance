import React from 'react';
import { createPortal } from 'react-dom';
import { Printer, X, FileText } from 'lucide-react';
import logoIcon from '../assets/logo-icon.png';
import { formatPKR } from '../utils/currency';
import { EARNINGS, DEDUCTIONS, extraInNet } from '../utils/payroll';

const money = (value) => (Number(value) ? formatPKR(value) : '-');

const cell = 'border border-slate-300 px-2 py-1.5';
const head = 'border border-slate-300 px-2 py-2 bg-[#0b2559] text-white font-bold uppercase';
const band = 'border border-slate-300 px-2 py-1.5 bg-[#1f4e9a] text-white font-bold uppercase';

export const SalarySlip = ({ pay, onClose }) => {
  const legacyExtra = !extraInNet(pay);   // extra expenses that were never part of this paid salary
  const earnings = EARNINGS.map(([key, , label]) => {
    if (key === 'otherAllowance' && pay.otherAllowanceLabel) label = `${label} (${pay.otherAllowanceLabel})`;
    const excluded = key === 'extraExpenses' && legacyExtra;
    return [excluded ? `${label} *` : label, excluded ? 0 : pay[key]];
  });
  const deductions = DEDUCTIONS.map(([key, , label]) => [
    key === 'otherDeductions' && pay.otherDeductionLabel ? `${label} (${pay.otherDeductionLabel})` : label,
    pay[key],
  ]);
  const totalDeductions = pay.totalDeductions;
  const info = [
    ['Employee Name', pay.employeeName, 'Employee ID', pay.employeeCode || pay.id],
    ['Designation', pay.designation, 'Salary Month', pay.payPeriod],
    ['Department', [pay.department, pay.location].filter(Boolean).join(', '), 'Grade', pay.grade],
    ['Bank / Payment Reference', pay.bankReference || [pay.paymentMode, pay.chequeNumber].filter(Boolean).join(' - '),
      'Working Days / Days Paid', pay.workingDays],
  ];

  // Rendered outside the app root so that printing outputs the slip alone.
  return createPortal(
    <div className="modal-overlay slip-overlay" onClick={onClose}>
      <div className="modal-content slip-modal p-5 space-y-3" style={{ maxWidth: 820 }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-200 pb-3 no-print">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <FileText className="w-4 h-4 text-emerald-700" /> Monthly Salary Slip
          </h3>
          <button onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <div className="space-y-4 text-[11px] text-slate-800 bg-white min-w-[560px]">
            <div className="flex items-center justify-between border-b-2 border-[#0b2559] pb-2">
              <div className="flex items-center gap-2">
                <img src={logoIcon} alt="" className="w-9 h-9 object-contain" />
                <div>
                  <h4 className="text-lg font-extrabold text-[#0b2559] leading-tight">NOVU LABS</h4>
                  <p className="text-[10px] text-slate-500 font-semibold">Monthly Salary Slip{pay.grade ? ` - Grade ${pay.grade}` : ''}</p>
                </div>
              </div>
              <div className="text-right">
                <p className="font-extrabold text-[#0b2559]">{pay.payPeriod}</p>
                <p className="text-[10px] text-slate-500">Ref: {pay.id} | {pay.paymentStatus}</p>
              </div>
            </div>

            <table className="w-full border-collapse table-fixed">
              <tbody>
                {info.map(([a, b, c, d]) => (
                  <tr key={a}>
                    <td className={`${cell} font-bold bg-slate-50 w-1/5`}>{a}</td>
                    <td className={`${cell} w-[30%]`}>{b || ''}</td>
                    <td className={`${cell} font-bold bg-slate-50 w-1/5`}>{c}</td>
                    <td className={`${cell} w-[30%]`}>{d || ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <table className="w-full border-collapse table-fixed">
              <thead>
                <tr>
                  <th className={`${head} text-left w-[32%]`}>Earnings</th>
                  <th className={`${head} text-right w-[18%]`}>Amount (PKR)</th>
                  <th className={`${head} text-left w-[32%]`}>Deductions</th>
                  <th className={`${head} text-right w-[18%]`}>Amount (PKR)</th>
                </tr>
              </thead>
              <tbody>
                {earnings.map(([label, value], i) => (
                  <tr key={label}>
                    <td className={cell}>{label}</td>
                    <td className={`${cell} text-right amount-mono`}>{money(value)}</td>
                    <td className={cell}>{deductions[i]?.[0] || ''}</td>
                    <td className={`${cell} text-right amount-mono`}>{deductions[i] ? money(deductions[i][1]) : ''}</td>
                  </tr>
                ))}
                <tr className="font-extrabold bg-slate-100">
                  <td className={cell}>GROSS SALARY</td>
                  <td className={`${cell} text-right amount-mono`}>{formatPKR(pay.grossSalary)}</td>
                  <td className={cell}>TOTAL DEDUCTIONS</td>
                  <td className={`${cell} text-right amount-mono`}>{money(totalDeductions)}</td>
                </tr>
              </tbody>
            </table>

            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={`${band} text-left`}>Salary Summary</th>
                  <th className={`${band} text-right w-1/3`}>Amount (PKR)</th>
                </tr>
              </thead>
              <tbody>
                <tr><td className={cell}>Gross Salary</td><td className={`${cell} text-right amount-mono`}>{formatPKR(pay.grossSalary)}</td></tr>
                <tr><td className={cell}>Total Deductions</td><td className={`${cell} text-right amount-mono`}>{formatPKR(totalDeductions)}</td></tr>
                <tr className="font-extrabold text-sm bg-slate-100">
                  <td className={cell}>NET SALARY PAYABLE</td>
                  <td className={`${cell} text-right amount-mono`}>{formatPKR(pay.netSalary)}</td>
                </tr>
              </tbody>
            </table>

            {legacyExtra && (
              <p className="text-[10px] text-slate-500">* Extra expenses of {formatPKR(pay.extraExpenses)} are recorded on this entry but were not part of this salary payment.</p>
            )}
            {pay.notes && <p className="text-[10px] text-slate-600"><strong>Remarks:</strong> {pay.notes}</p>}

            <table className="w-full border-collapse table-fixed">
              <thead>
                <tr>
                  {['Prepared By - HR / Payroll', 'Reviewed By - Finance', 'Authorized By'].map(t => (
                    <th key={t} className={`${band} text-left`}>{t}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  {[0, 1, 2].map(i => (
                    <td key={i} className={`${cell} pt-5 pb-3 space-y-4`}>
                      <p>Name / Signature: ______________</p>
                      <p>Date: ______________</p>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex justify-between items-center border-t border-slate-200 pt-3 no-print">
          <button onClick={() => window.print()} className="btn btn-secondary text-xs flex items-center gap-1.5">
            <Printer className="w-3.5 h-3.5" /> Print / Save PDF
          </button>
          <button onClick={onClose} className="btn btn-primary text-xs">Close</button>
        </div>
      </div>
    </div>,
    document.body,
  );
};
