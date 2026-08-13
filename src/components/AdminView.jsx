import React from 'react';
import { useFinance } from '../context/FinanceContext';
import { Settings, Shield, Building2, MapPin, Tag, RefreshCw } from 'lucide-react';

export const AdminView = () => {
  const {
    departments,
    locations,
    categories,
    resetData,
    userRole
  } = useFinance();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            System Administration & Master Data
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-pink-100 text-pink-800 border border-pink-300 font-mono font-bold">
              Admin Role Only
            </span>
          </h2>
          <p className="text-xs text-slate-600 font-medium mt-1">
            Section 2 Admin Responsibilities: Master configurations, location branch tags, and portal demo reset.
          </p>
        </div>

        <button
          onClick={() => {
            if (confirm('Are you sure you want to reset all portal data to initial factory defaults?')) {
              resetData();
            }
          }}
          className="btn btn-danger text-xs shadow-sm"
        >
          <RefreshCw className="w-4 h-4" />
          Reset All System Data
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Departments List */}
        <div className="glass-card p-5 space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2 border-b border-slate-200 pb-2">
            <Building2 className="w-4 h-4 text-emerald-700" />
            Configured Departments ({departments.length})
          </h3>
          <ul className="space-y-2 text-xs">
            {departments.map(d => (
              <li key={d} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold flex justify-between">
                <span>{d}</span>
                <span className="text-[10px] text-emerald-700 font-mono font-bold">Active</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Locations List */}
        <div className="glass-card p-5 space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2 border-b border-slate-200 pb-2">
            <MapPin className="w-4 h-4 text-emerald-700" />
            Location Branches ({locations.length})
          </h3>
          <ul className="space-y-2 text-xs">
            {locations.map(l => (
              <li key={l} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold flex justify-between">
                <span>{l}</span>
                <span className="text-[10px] text-emerald-700 font-mono font-bold">Active Branch</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Categories List */}
        <div className="glass-card p-5 space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2 border-b border-slate-200 pb-2">
            <Tag className="w-4 h-4 text-emerald-700" />
            Expense Categories ({categories.length})
          </h3>
          <ul className="space-y-2 text-xs">
            {categories.map(c => (
              <li key={c} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold flex justify-between">
                <span>{c}</span>
                <span className="text-[10px] text-slate-500 font-mono font-bold">Extensible</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
