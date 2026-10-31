import React, { useState } from 'react';
import { ImportButton } from './ImportButton';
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
  X
} from 'lucide-react';

export const PayrollView = () => {
  const {
    payroll,
    departments,
    locations,
    addPayrollEntry,
    userRole,
    totalPayrollSpend
  } = useFinance();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedPayslip, setSelectedPayslip] = useState(null);

  const [formData, setFormData] = useState({
    employeeName: '',
    designation: '',
    department: departments[0] || 'Engineering',
    location: locations[0] || 'Islamabad',
    grossSalary: ''
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.employeeName || !formData.grossSalary) {
      alert('Please fill in employee name and gross salary.');
      return;
    }
    // Keep the form open (and the data typed in) if the server rejects it.
    const saved = await addPayrollEntry({
      ...formData,
      grossSalary: Number(formData.grossSalary)
    });
    if (!saved) return;
    setIsModalOpen(false);
    setFormData({
      employeeName: '',
      designation: '',
      department: departments[0],
      location: locations[0],
      grossSalary: ''
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            Monthly Salaried Payroll
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-mono font-bold">
              August 2026 Cycle
            </span>
          </h2>
          <p className="text-xs text-slate-600 font-medium mt-1">
            Salaried employee payroll processing. Automatic payslip generation & total monthly payroll cost summary.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs shadow-xs">
            <span className="text-slate-500 font-medium">Total Monthly Cost: </span>
            <span className="amount-mono text-emerald-700 font-extrabold">{formatPKR(totalPayrollSpend)}</span>
          </div>

          {['manager', 'cfo', 'admin'].includes(userRole) && (
            <div className="flex flex-wrap items-center gap-2">
              <ImportButton dataset="payroll" label="Payroll Entries" />
              <button
              onClick={() => setIsModalOpen(true)}
              className="btn btn-primary text-xs shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Add Salaried Employee
            </button>
            </div>
          )}
        </div>
      </div>

      {/* Payroll Table */}
      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Payroll Ref</th>
                <th>Employee Name & Role</th>
                <th>Monthly Gross Salary</th>
                <th>Department</th>
                <th>Location Branch</th>
                <th>Pay Period</th>
                <th>Payslip Record</th>
              </tr>
            </thead>
            <tbody>
              {payroll.map(pay => (
                <tr key={pay.id}>
                  <td className="font-mono text-xs font-bold text-emerald-700">{pay.id}</td>
                  <td>
                    <div>
                      <p className="font-bold text-slate-900">{pay.employeeName}</p>
                      <p className="text-xs text-slate-500 font-medium">{pay.designation || 'Salaried Employee'}</p>
                    </div>
                  </td>
                  <td className="amount-mono text-emerald-700 font-extrabold text-base">
                    {formatPKR(pay.grossSalary)}
                  </td>
                  <td className="text-xs text-slate-700 font-bold">{pay.department}</td>
                  <td className="text-xs text-slate-600 font-medium">{pay.location}</td>
                  <td className="font-mono text-xs text-slate-800 font-bold">{pay.payPeriod}</td>
                  <td>
                    <button
                      onClick={() => setSelectedPayslip(pay)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 hover:bg-emerald-600 hover:text-white text-xs font-bold border border-emerald-300 flex items-center gap-1.5 transition-colors shadow-xs"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      View Payslip
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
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
                Add Salaried Employee to Payroll Run
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-700">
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
                  <label className="text-xs font-bold text-slate-700 uppercase">Monthly Gross Salary (PKR)<span className="text-rose-500"> *</span></label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="e.g. 150000"
                    value={formData.grossSalary}
                    onChange={(e) => setFormData({ ...formData, grossSalary: e.target.value })}
                    className="input-field mt-1 amount-mono"
                    required
                  />
                </div>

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
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
                <button type="button" onClick={() => setIsModalOpen(false)} className="btn btn-secondary text-xs">
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary text-xs">
                  Add Employee Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
                  <h4 className="text-base font-extrabold text-slate-900">GLOBAL TECH ENTERPRISE INC.</h4>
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
                  <span>Gross Salary Payment:</span>
                  <span className="amount-mono text-slate-900">{formatPKR(selectedPayslip.grossSalary)}</span>
                </div>
                <div className="flex justify-between text-[11px] text-slate-500 font-medium">
                  <span>Tax & Deductions (v1 Excluded):</span>
                  <span className="font-mono">Rs 0</span>
                </div>
              </div>

              <div className="flex justify-between items-center pt-2">
                <span className="font-extrabold text-slate-900">NET PAYOUT:</span>
                <span className="text-xl font-extrabold text-emerald-700 amount-mono">
                  {formatPKR(selectedPayslip.grossSalary)}
                </span>
              </div>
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
