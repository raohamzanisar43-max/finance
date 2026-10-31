import React, { useState } from 'react';
import { ImportButton } from './ImportButton';
import { formatPKR } from '../utils/currency';
import { useFinance } from '../context/FinanceContext';
import {
  FolderGit2,
  Plus,
  DollarSign,
  Building,
  MapPin,
  Calendar,
  CheckCircle2,
  Clock,
  ShieldCheck,
  BookOpen,
  Cpu,
  Search,
  Filter,
  FileText,
  X,
  TrendingUp,
  ArrowUpRight
} from 'lucide-react';

export const ProjectsView = () => {
  const {
    projects,
    expenses,
    procurement,
    payroll,
    clientInvoices,
    departments,
    locations,
    addProject,
    updateProjectStatus,
    userRole
  } = useFinance();

  const [filterStatus, setFilterStatus] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedDetailProject, setSelectedDetailProject] = useState(null);

  const [formData, setFormData] = useState({
    name: '',
    department: departments[0] || 'Operations',
    location: locations[0] || 'Islamabad',
    targetBudget: '',
    startDate: new Date().toISOString().split('T')[0],
    description: ''
  });

  const calculateProjectFinancials = (projectName) => {
    const projExpensesList = expenses.filter(e => e.project === projectName && e.status === 'Approved');
    const projProcurementList = procurement.filter(p => p.project === projectName && p.cfoApproval === 'Approved');
    const projRevenuesList = clientInvoices.filter(c => c.linkedProject === projectName);

    const projExp = projExpensesList.reduce((a, b) => a + Number(b.amount || 0), 0);
    const projPrc = projProcurementList.reduce((a, b) => a + Number(b.estimatedCost || 0), 0);
    const projRev = projRevenuesList.reduce((a, b) => a + Number(b.amount || 0), 0);

    const totalCost = projExp + projPrc;
    const netProfit = projRev - totalCost;

    return {
      projExp,
      projPrc,
      totalCost,
      projRev,
      netProfit,
      projExpensesList,
      projProcurementList,
      projRevenuesList
    };
  };

  const filteredProjects = projects.filter(p => {
    const matchesStatus = filterStatus === 'All' || p.status === filterStatus;
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          p.department.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          p.id.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.targetBudget) {
      alert('Please fill in project name and target budget.');
      return;
    }
    // Keep the form open (and the data typed in) if the server rejects it.
    const saved = await addProject({
      ...formData,
      targetBudget: Number(formData.targetBudget)
    });
    if (!saved) return;
    setIsModalOpen(false);
    setFormData({
      name: '',
      department: departments[0],
      location: locations[0],
      targetBudget: '',
      startDate: new Date().toISOString().split('T')[0],
      description: ''
    });
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            Ongoing Projects Cost Accounting
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-mono font-bold">
              GRC • LMS • EMS Active
            </span>
          </h2>
          <p className="text-xs text-slate-600 font-medium mt-1">
            Track internal enterprise project costs (GRC Platform, LMS Training, EMS ERP Suite). Aggregates expenses, procurement, and revenues.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ImportButton dataset="projects" label="Projects" />
          <button
          onClick={() => setIsModalOpen(true)}
          className="btn btn-primary text-xs shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Create Internal Project
        </button>
        </div>
      </div>

      {/* Enterprise Key Projects Highlight Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* GRC Spotlight */}
        <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-50 via-teal-50 to-white border border-emerald-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono font-bold text-emerald-800 uppercase tracking-wider">Governance & Compliance</span>
            <span className="badge badge-ongoing">Ongoing</span>
          </div>
          <h3 className="text-sm font-extrabold text-slate-900 mt-2 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
            GRC Platform Suite
          </h3>
          <p className="text-[11px] text-slate-600 font-medium mt-1">
            Governance, Risk Management & Regulatory Audit Compliance.
          </p>
          <div className="mt-3 pt-2 border-t border-emerald-100 flex items-center justify-between text-xs">
            <span className="text-slate-500 font-medium">Budget: {formatPKR(42000000)}</span>
            <span className="amount-mono text-emerald-700 font-bold">Rev: +{formatPKR(58800000)}</span>
          </div>
        </div>

        {/* LMS Spotlight */}
        <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-50 via-teal-50 to-white border border-emerald-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono font-bold text-emerald-800 uppercase tracking-wider">Learning & Development</span>
            <span className="badge badge-ongoing">Ongoing</span>
          </div>
          <h3 className="text-sm font-extrabold text-slate-900 mt-2 flex items-center gap-1.5">
            <BookOpen className="w-4 h-4 text-emerald-700 shrink-0" />
            LMS Enterprise Portal
          </h3>
          <p className="text-[11px] text-slate-600 font-medium mt-1">
            Employee Training, Skills Certification & Onboarding Platform.
          </p>
          <div className="mt-3 pt-2 border-t border-emerald-100 flex items-center justify-between text-xs">
            <span className="text-slate-500 font-medium">Budget: {formatPKR(21000000)}</span>
            <span className="amount-mono text-emerald-700 font-bold">Rev: +{formatPKR(32200000)}</span>
          </div>
        </div>

        {/* EMS Spotlight */}
        <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-50 via-teal-50 to-white border border-emerald-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono font-bold text-emerald-800 uppercase tracking-wider">Enterprise Management</span>
            <span className="badge badge-ongoing">Ongoing</span>
          </div>
          <h3 className="text-sm font-extrabold text-slate-900 mt-2 flex items-center gap-1.5">
            <Cpu className="w-4 h-4 text-emerald-700 shrink-0" />
            EMS Core ERP Suite
          </h3>
          <p className="text-[11px] text-slate-600 font-medium mt-1">
            Centralized ERP Enterprise Resource System & Operations Integration.
          </p>
          <div className="mt-3 pt-2 border-t border-emerald-100 flex items-center justify-between text-xs">
            <span className="text-slate-500 font-medium">Budget: {formatPKR(61600000)}</span>
            <span className="amount-mono text-emerald-700 font-bold">Rev: +{formatPKR(78400000)}</span>
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[280px]">
          <input
            type="text"
            placeholder="Search projects (GRC, LMS, EMS, Cloud)..."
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
            <option value="Ongoing">Ongoing (In Progress)</option>
            <option value="Completed">Completed</option>
            <option value="On Hold">On Hold</option>
          </select>
        </div>
      </div>

      {/* Projects Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {filteredProjects.map(p => {
          const fin = calculateProjectFinancials(p.name);
          const percentUsed = p.targetBudget > 0 ? (fin.totalCost / p.targetBudget) * 100 : 0;

          return (
            <div key={p.id} className="glass-card p-6 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono font-bold text-emerald-700">{p.id}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">
                      {p.department}
                    </span>
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900 mt-1">{p.name}</h3>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">{p.description || `Internal ${p.department} Project`}</p>
                </div>

                <div className="flex flex-col items-end gap-1.5">
                  <span className={`badge ${
                    p.status === 'Completed' ? 'badge-approved' :
                    p.status === 'On Hold' ? 'badge-pending' : 'badge-ongoing'
                  }`}>
                    {p.status}
                  </span>

                  {['cfo', 'admin'].includes(userRole) && (
                    <select
                      value={p.status}
                      onChange={(e) => updateProjectStatus(p.id, e.target.value)}
                      className="text-[10px] font-bold px-2 py-1 rounded bg-slate-100 border border-slate-300 text-slate-800 cursor-pointer"
                    >
                      <option value="Planning">Planning</option>
                      <option value="Ongoing">Ongoing</option>
                      <option value="Completed">Completed</option>
                      <option value="On Hold">On Hold</option>
                      <option value="Cancelled">Cancelled</option>
                    </select>
                  )}
                </div>
              </div>

              {/* Financial Progress Meter */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-slate-600">Total Costs vs Target Budget</span>
                  <span className="amount-mono text-slate-900">
                    {formatPKR(fin.totalCost)} / {formatPKR(p.targetBudget)} ({percentUsed.toFixed(1)}%)
                  </span>
                </div>
                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${percentUsed > 100 ? 'bg-amber-500' : 'bg-emerald-600'}`}
                    style={{ width: `${Math.min(percentUsed, 100)}%` }}
                  />
                </div>
              </div>

              {/* Financial Summary Box */}
              <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-center">
                <div>
                  <p className="text-[10px] text-slate-500 font-bold">Linked Client Rev</p>
                  <p className="text-xs font-mono font-bold text-emerald-700">+{formatPKR(fin.projRev)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 font-bold">Total Costs</p>
                  <p className="text-xs font-mono font-bold text-rose-700">-{formatPKR(fin.totalCost)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 font-bold">Project Net P&L</p>
                  <p className={`text-xs font-mono font-bold ${fin.netProfit >= 0 ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {formatPKR(fin.netProfit)}
                  </p>
                </div>
              </div>

              {/* Action Button for Details */}
              <div className="pt-2 border-t border-slate-100 flex justify-between items-center">
                <span className="text-[10px] text-slate-500 font-medium">Location: {p.location}</span>
                <button
                  onClick={() => setSelectedDetailProject(p)}
                  className="text-xs font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
                >
                  <FileText className="w-3.5 h-3.5" />
                  View Itemized Audit & Invoices →
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create Project Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <FolderGit2 className="w-5 h-5 text-emerald-700" />
                Create Internal Cost Project
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-700 uppercase">Project Name<span className="text-rose-500"> *</span></label>
                <input
                  type="text"
                  placeholder="e.g. GRC Platform Module Expansion"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="input-field mt-1"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 uppercase">Description / Scope<span className="text-rose-500"> *</span></label>
                <input
                  required
                  type="text"
                  placeholder="e.g. Corporate Governance, Risk & Compliance Platform Integration"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="input-field mt-1"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                  <label className="text-xs font-bold text-slate-700 uppercase">Location Branch<span className="text-rose-500"> *</span></label>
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Target Cost Budget (PKR)<span className="text-rose-500"> *</span></label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="e.g. 5000000"
                    value={formData.targetBudget}
                    onChange={(e) => setFormData({ ...formData, targetBudget: e.target.value })}
                    className="input-field mt-1 amount-mono"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 uppercase">Start Date<span className="text-rose-500"> *</span></label>
                  <input
                    required
                    type="date"
                    value={formData.startDate}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                    className="input-field mt-1 font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
                <button type="button" onClick={() => setIsModalOpen(false)} className="btn btn-secondary text-xs">
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary text-xs">
                  Create Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Itemized Project Breakdown Modal */}
      {selectedDetailProject && (
        <div className="modal-overlay" onClick={() => setSelectedDetailProject(null)}>
          <div className="modal-content p-6 space-y-4 max-w-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <span className="text-[10px] font-mono font-bold text-emerald-700">{selectedDetailProject.id}</span>
                <h3 className="text-base font-extrabold text-slate-900">{selectedDetailProject.name}</h3>
              </div>
              <button onClick={() => setSelectedDetailProject(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            {(() => {
              const fin = calculateProjectFinancials(selectedDetailProject.name);
              return (
                <div className="space-y-4 text-xs">
                  {/* Revenue Items */}
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <h4 className="font-extrabold text-emerald-800 uppercase tracking-wider text-[11px] flex justify-between">
                      <span>Linked Client Payments Received</span>
                      <span>Total: +{formatPKR(fin.projRev)}</span>
                    </h4>
                    {fin.projRevenuesList.length === 0 ? (
                      <p className="text-slate-500 italic text-[11px]">No client revenue payments logged for this project yet.</p>
                    ) : (
                      <div className="space-y-1">
                        {fin.projRevenuesList.map(r => (
                          <div key={r.id} className="flex justify-between items-center py-1 border-b border-slate-200/60 font-medium">
                            <span>{r.clientName} ({r.paymentDate})</span>
                            <span className="amount-mono text-emerald-700 font-bold">+{formatPKR(r.amount)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Procurement Items */}
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <h4 className="font-extrabold text-slate-800 uppercase tracking-wider text-[11px] flex justify-between">
                      <span>Linked Approved Procurement Orders</span>
                      <span>Total: -{formatPKR(fin.projPrc)}</span>
                    </h4>
                    {fin.projProcurementList.length === 0 ? (
                      <p className="text-slate-500 italic text-[11px]">No procurement orders linked to this project.</p>
                    ) : (
                      <div className="space-y-1">
                        {fin.projProcurementList.map(p => (
                          <div key={p.id} className="flex justify-between items-center py-1 border-b border-slate-200/60 font-medium">
                            <span>{p.item} ({p.vendor})</span>
                            <span className="amount-mono text-rose-700 font-bold">-{formatPKR(p.estimatedCost)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Expense Items */}
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <h4 className="font-extrabold text-slate-800 uppercase tracking-wider text-[11px] flex justify-between">
                      <span>Linked Approved Operational Expenses</span>
                      <span>Total: -{formatPKR(fin.projExp)}</span>
                    </h4>
                    {fin.projExpensesList.length === 0 ? (
                      <p className="text-slate-500 italic text-[11px]">No operational expenses linked to this project.</p>
                    ) : (
                      <div className="space-y-1">
                        {fin.projExpensesList.map(e => (
                          <div key={e.id} className="flex justify-between items-center py-1 border-b border-slate-200/60 font-medium">
                            <span>{e.description} ({e.category})</span>
                            <span className="amount-mono text-rose-700 font-bold">-{formatPKR(e.amount)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            <div className="flex justify-end pt-2 border-t border-slate-200">
              <button onClick={() => setSelectedDetailProject(null)} className="btn btn-secondary text-xs">
                Close Project Breakdown
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
