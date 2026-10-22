import React, { useState, useEffect, useCallback } from 'react';
import { useFinance } from '../context/FinanceContext';
import { useAuth } from '../context/AuthContext';
import { authAPI } from '../services/api';
import { Shield, Building2, MapPin, Tag, RefreshCw, UserPlus, Trash2 } from 'lucide-react';
import { Button, Modal, Input } from './ui';

const ROLES = [
  { value: 'admin', label: 'Administrator' },
  { value: 'cfo', label: 'CFO' },
  { value: 'manager', label: 'Manager' },
  { value: 'staff', label: 'Finance Staff' },
];

const EMPTY_FORM = {
  email: '', first_name: '', last_name: '', role: 'staff',
  department: 'Finance', password: '', password2: '',
};

export const AdminView = () => {
  const { departments, locations, categories, resetData, notify } = useFinance();
  const { user: me } = useAuth();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await authAPI.getUsers();
      setUsers(data?.results || data || []);
    } catch (err) {
      notify('error', err.message);
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => { loadUsers(); }, [loadUsers]);

  const updateUser = async (u, changes, message) => {
    try {
      const updated = await authAPI.updateUser(u.id, changes);
      setUsers(prev => prev.map(x => (x.id === u.id ? updated : x)));
      notify('success', message);
    } catch (err) {
      notify('error', err.message);
    }
  };

  const removeUser = async (u) => {
    if (!window.confirm(`Permanently delete ${u.email}? Consider deactivating instead.`)) return;
    try {
      await authAPI.deleteUser(u.id);
      setUsers(prev => prev.filter(x => x.id !== u.id));
      notify('success', `Deleted ${u.email}`);
    } catch (err) {
      notify('error', err.message);
    }
  };

  const createUser = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const created = await authAPI.createUser(form);
      setUsers(prev => [...prev, created]);
      notify('success', `Account created for ${created.email}`);
      setIsModalOpen(false);
      setForm(EMPTY_FORM);
    } catch (err) {
      notify('error', err.message);
    } finally {
      setSaving(false);
    }
  };

  const set = (field) => (e) => setForm(prev => ({ ...prev, [field]: e.target.value }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            System Administration
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-pink-100 text-pink-800 border border-pink-300 font-mono font-bold">
              Admin Role Only
            </span>
          </h2>
          <p className="text-xs text-slate-600 font-medium mt-1">
            Manage who can access the portal and at what level, and review master configuration.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={resetData}>
            <RefreshCw className="w-4 h-4" /> Refresh Data
          </Button>
          <Button variant="primary" size="sm" onClick={() => setIsModalOpen(true)}>
            <UserPlus className="w-4 h-4" /> Add User
          </Button>
        </div>
      </div>

      {/* User management */}
      <div className="glass-card overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center gap-2">
          <Shield className="w-4 h-4 text-emerald-700" />
          <h3 className="text-sm font-extrabold text-slate-900">User Accounts & Access ({users.length})</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="custom-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Department</th>
                <th>Role</th>
                <th>Status</th>
                <th>Last Login</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="text-center text-xs text-slate-500 py-6">Loading users…</td></tr>
              ) : users.map(u => {
                const isSelf = u.id === me?.id;
                return (
                  <tr key={u.id}>
                    <td>
                      <p className="font-bold text-slate-900 text-sm">{u.full_name}{isSelf && ' (you)'}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="text-xs font-medium">{u.department || '—'}</td>
                    <td>
                      <select
                        value={u.role}
                        disabled={isSelf}
                        onChange={(e) => updateUser(u, { role: e.target.value }, `${u.email} is now ${e.target.value}`)}
                        className="input-field w-auto text-xs font-semibold"
                        aria-label={`Role for ${u.email}`}
                      >
                        {ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                      </select>
                    </td>
                    <td>
                      <span className={`text-xs font-bold ${u.is_active ? 'text-emerald-700' : 'text-rose-600'}`}>
                        {u.is_active ? 'Active' : 'Deactivated'}
                      </span>
                    </td>
                    <td className="text-xs text-slate-500">
                      {u.last_login ? u.last_login.replace('T', ' ').substring(0, 16) : 'Never'}
                    </td>
                    <td>
                      {!isSelf && (
                        <div className="flex items-center gap-2">
                          <Button
                            size="xs"
                            variant={u.is_active ? 'secondary' : 'primary'}
                            onClick={() => updateUser(
                              u,
                              { is_active: !u.is_active },
                              `${u.email} ${u.is_active ? 'deactivated' : 'reactivated'}`,
                            )}
                          >
                            {u.is_active ? 'Deactivate' : 'Activate'}
                          </Button>
                          <Button size="xs" variant="danger" onClick={() => removeUser(u)} title="Delete user">
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Master data */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          { title: 'Departments', icon: Building2, items: departments, tag: 'Active' },
          { title: 'Location Branches', icon: MapPin, items: locations, tag: 'Active Branch' },
          { title: 'Expense Categories', icon: Tag, items: categories, tag: 'In use' },
        ].map(({ title, icon: Icon, items, tag }) => (
          <div key={title} className="glass-card p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2 border-b border-slate-200 pb-2">
              <Icon className="w-4 h-4 text-emerald-700" />
              {title} ({items.length})
            </h3>
            <ul className="space-y-2 text-xs">
              {items.map(item => (
                <li key={item} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold flex justify-between">
                  <span>{item}</span>
                  <span className="text-[10px] text-emerald-700 font-mono font-bold">{tag}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Create User Account"
        description="The new user can sign in immediately with these credentials."
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit" form="create-user-form" disabled={saving}>
              {saving ? 'Creating…' : 'Create Account'}
            </Button>
          </>
        }
      >
        <form id="create-user-form" onSubmit={createUser} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input label="First Name" value={form.first_name} onChange={set('first_name')} required />
            <Input label="Last Name" value={form.last_name} onChange={set('last_name')} required />
          </div>
          <Input label="Email" type="email" value={form.email} onChange={set('email')} required />
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">Role</label>
              <select className="input-field" value={form.role} onChange={set('role')}>
                {ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">Department</label>
              <select className="input-field" value={form.department} onChange={set('department')}>
                {departments.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
          </div>
          <Input label="Password" type="password" value={form.password} onChange={set('password')} required minLength={8} />
          <Input label="Confirm Password" type="password" value={form.password2} onChange={set('password2')} required minLength={8} />
        </form>
      </Modal>
    </div>
  );
};
