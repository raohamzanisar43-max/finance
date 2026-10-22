import React, { useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import { History, Shield, Search, Filter, Clock } from 'lucide-react';

export const AuditTrailView = () => {
  const { auditLogs } = useFinance();
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');

  const filteredLogs = auditLogs.filter(log => {
    const matchesSearch = log.detail.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          log.action.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          log.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          log.user.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = roleFilter === 'All' || log.role.toLowerCase() === roleFilter.toLowerCase();
    return matchesSearch && matchesRole;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            System Audit Trail Logs
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-mono font-bold border border-emerald-300">
              Immutable History
            </span>
          </h2>
          <p className="text-xs text-slate-600 font-medium mt-1">
            Section 5 Compliance: Audit history tracking approvals, rejections, budget modifications, and payments.
          </p>
        </div>
      </div>

      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <input
            type="text"
            placeholder="Search audit trail by description or action..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input-field max-w-sm"
          />

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="input-field w-auto font-medium"
          >
            <option value="All">All User Roles</option>
            <option value="CFO">CFO</option>
            <option value="Manager">Manager</option>
            <option value="Finance Staff">Finance Staff</option>
            <option value="Admin">Admin</option>
          </select>
        </div>
      </div>

      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Audit ID</th>
                <th>Timestamp</th>
                <th>User Role</th>
                <th>Action Type</th>
                <th>Activity Detail</th>
              </tr>
            </thead>
            <tbody>
              {filteredLogs.map(log => (
                <tr key={log.id}>
                  <td className="font-mono text-xs font-bold text-slate-600">{log.id}</td>
                  <td className="font-mono text-xs text-slate-600 font-medium flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    {log.timestamp}
                  </td>
                  <td>
                    <span className={`badge ${
                      log.role === 'CFO' ? 'badge-cfo' :
                      log.role === 'Manager' ? 'badge-manager' :
                      log.role === 'Admin' ? 'badge-admin' : 'badge-staff'
                    }`}>
                      {log.role}
                    </span>
                  </td>
                  <td className="font-bold text-slate-900 text-xs">{log.action}</td>
                  <td className="text-xs text-slate-700 font-mono font-medium">{log.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
