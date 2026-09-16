import React, { useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import {
  ShoppingCart,
  Plus,
  AlertTriangle,
  CheckCircle2,
  PackageCheck,
  Truck,
  Building,
  DollarSign,
  X
} from 'lucide-react';

export const ProcurementView = () => {
  const {
    procurement,
    departments,
    locations,
    projects,
    budgets,
    userRole,
    addProcurement,
    approveProcurement,
    updateProcurementFulfillment
  } = useFinance();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    item: '',
    vendor: '',
    estimatedCost: '',
    department: departments[0] || 'Engineering',
    location: locations[0] || 'San Francisco (HQ)',
    project: projects[0]?.name || ''
  });

  const deptBudgetObj = budgets.find(b => b.type === 'department' && b.name === formData.department);
  const deptBudgetLimit = deptBudgetObj ? deptBudgetObj.amount : 0;
  const currentCost = Number(formData.estimatedCost || 0);
  const isOverBudgetNotice = currentCost > 0 && deptBudgetLimit > 0 && currentCost > (deptBudgetLimit * 0.3);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.item || !formData.vendor || !formData.estimatedCost) {
      alert('Please fill in item name, vendor, and estimated cost.');
      return;
    }
    addProcurement({
      ...formData,
      estimatedCost: Number(formData.estimatedCost)
    });
    setIsModalOpen(false);
    setFormData({
      item: '',
      vendor: '',
      estimatedCost: '',
      department: departments[0],
      location: locations[0],
      project: projects[0]?.name || ''
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            Procurement & Purchase Requests
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-mono font-bold">
              Software & Equipment
            </span>
          </h2>
          <p className="text-xs text-slate-600 font-medium mt-1">
            Manage software licenses, subscriptions, tools, and hardware orders. CFO approval & fulfillment tracking.
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="btn btn-primary text-xs shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Raise Purchase Request
        </button>
      </div>

      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Request ID</th>
                <th>Item & Vendor</th>
                <th>Estimated Cost</th>
                <th>Dept & Location</th>
                <th>Linked Project</th>
                <th>CFO Approval</th>
                <th>Fulfillment State</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {procurement.map(prc => (
                <tr key={prc.id}>
                  <td className="font-mono text-xs font-bold text-emerald-700">{prc.id}</td>
                  <td>
                    <div>
                      <p className="font-bold text-slate-900">{prc.item}</p>
                      <p className="text-xs text-emerald-700 font-mono font-semibold">{prc.vendor}</p>
                    </div>
                  </td>
                  <td className="amount-mono text-slate-900 text-base font-extrabold">
                    ${prc.estimatedCost.toLocaleString()}
                  </td>
                  <td>
                    <div className="text-xs text-slate-700 font-medium">
                      <p className="font-bold">{prc.department}</p>
                      <p className="text-[10px] text-slate-500">{prc.location}</p>
                    </div>
                  </td>
                  <td className="text-xs text-emerald-800 font-bold">
                    {prc.project || 'General'}
                  </td>
                  <td>
                    <span className={`badge ${
                      prc.cfoApproval === 'Approved' ? 'badge-approved' : 'badge-pending'
                    }`}>
                      {prc.cfoApproval}
                    </span>
                  </td>
                  <td>
                    <span className={`badge ${
                      prc.fulfillmentStatus === 'Delivered' ? 'badge-delivered' :
                      prc.fulfillmentStatus === 'Ordered' ? 'badge-ordered' : 'badge-pending'
                    }`}>
                      {prc.fulfillmentStatus}
                    </span>
                  </td>
                  <td>
                    <div className="flex items-center gap-2">
                      {prc.cfoApproval === 'Pending' && userRole === 'cfo' && (
                        <button
                          onClick={() => approveProcurement(prc.id)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 hover:bg-emerald-600 hover:text-white text-xs font-bold border border-emerald-300 shadow-xs"
                        >
                          Approve Request
                        </button>
                      )}

                      {prc.cfoApproval === 'Approved' && prc.fulfillmentStatus === 'Pending' && (
                        <button
                          onClick={() => updateProcurementFulfillment(prc.id, 'Ordered')}
                          className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 text-xs font-bold shadow-xs"
                        >
                          Mark Ordered
                        </button>
                      )}

                      {prc.fulfillmentStatus === 'Ordered' && (
                        <button
                          onClick={() => updateProcurementFulfillment(prc.id, 'Delivered')}
                          className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 hover:bg-emerald-600 hover:text-white text-xs font-bold border border-emerald-300 shadow-xs"
                        >
                          Confirm Delivered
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

      {/* New Purchase Request Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-emerald-700" />
                Raise Purchase Request (Software / Equipment)
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Item / Tool Name</label>
                  <input
                    type="text"
                    placeholder="e.g. AWS Enterprise Support Tier 1-Year"
                    value={formData.item}
                    onChange={(e) => setFormData({ ...formData, item: e.target.value })}
                    className="input-field mt-1"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Vendor Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Amazon Web Services Inc."
                    value={formData.vendor}
                    onChange={(e) => setFormData({ ...formData, vendor: e.target.value })}
                    className="input-field mt-1"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Estimated Cost ($ USD)</label>
                  <input
                    type="number"
                    placeholder="e.g. 24000"
                    value={formData.estimatedCost}
                    onChange={(e) => setFormData({ ...formData, estimatedCost: e.target.value })}
                    className="input-field mt-1 amount-mono"
                    required
                  />
                </div>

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
              </div>

              {isOverBudgetNotice && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2 font-medium">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    Notice: Real-time budget check indicates this request represents a substantial budget allocation for {formData.department}.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                    <option value="">General Procurement</option>
                    {projects.map(p => <option key={p.id} value={p.name}>{p.name}</option>)}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
                <button type="button" onClick={() => setIsModalOpen(false)} className="btn btn-secondary text-xs">
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary text-xs">
                  Submit Purchase Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
