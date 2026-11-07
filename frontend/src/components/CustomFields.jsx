import React, { useCallback, useEffect, useState } from 'react';
import { Columns3, Plus, Archive, RotateCcw, Check, X } from 'lucide-react';
import { customFieldsAPI } from '../services/api';
import { useFinance } from '../context/FinanceContext';
import { Button, Modal } from './ui';

const TYPES = [
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'date', label: 'Date' },
  { value: 'yesno', label: 'Yes / No' },
];
const TYPE_LABEL = Object.fromEntries(TYPES.map(t => [t.value, t.label]));

/** How a stored custom value is shown in a table cell. */
export const formatCustomValue = (field, value) => {
  if (value === undefined || value === null || value === '') return <span className="text-slate-300">—</span>;
  if (field.field_type === 'number') {
    const n = Number(value);
    return Number.isFinite(n) ? n.toLocaleString('en-PK', { maximumFractionDigits: 2 }) : value;
  }
  if (field.field_type === 'yesno') {
    return (
      <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold border ${
        value === 'Yes' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-600 border-slate-200'
      }`}>{value}</span>
    );
  }
  return value;
};

/** Extra inputs for the admin-defined columns, shown inside the add / edit forms. */
export const CustomFieldInputs = ({ fields, values = {}, onChange }) => {
  if (!fields?.length) return null;
  const set = (key, value) => onChange({ ...values, [key]: value });
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
      <p className="text-xs font-bold text-slate-600 uppercase tracking-wide">Additional columns</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {fields.map((f) => (
          <div key={f.key}>
            <label htmlFor={`cf-${f.key}`} className="text-xs font-bold text-slate-700 uppercase">
              {f.label}{f.required && <span className="text-rose-500"> *</span>}
            </label>
            {f.field_type === 'yesno' ? (
              <select
                id={`cf-${f.key}`}
                className="input-field mt-1"
                required={f.required}
                value={values[f.key] ?? ''}
                onChange={(e) => set(f.key, e.target.value)}
              >
                <option value="">—</option>
                <option value="Yes">Yes</option>
                <option value="No">No</option>
              </select>
            ) : (
              <input
                id={`cf-${f.key}`}
                className={`input-field mt-1 ${f.field_type === 'number' ? 'amount-mono' : ''}`}
                type={f.field_type === 'number' ? 'number' : f.field_type === 'date' ? 'date' : 'text'}
                step={f.field_type === 'number' ? 'any' : undefined}
                maxLength={f.field_type === 'text' ? 200 : undefined}
                required={f.required}
                value={values[f.key] ?? ''}
                onChange={(e) => set(f.key, e.target.value)}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

/** Admin-only: add, rename, require, archive and restore the extra columns of a sheet. */
export const ManageColumnsButton = ({ dataset, label }) => {
  const { reloadCustomFields, notify } = useFinance();
  const [open, setOpen] = useState(false);
  const [fields, setFields] = useState([]);
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState('text');
  const [required, setRequired] = useState(false);
  const [saving, setSaving] = useState(false);
  const [renaming, setRenaming] = useState(null);   // { id, label }

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setFields(await customFieldsAPI.list(dataset, true));
    } catch (err) {
      notify('error', err.message);
    } finally {
      setLoading(false);
    }
  }, [dataset, notify]);

  useEffect(() => { if (open) load(); }, [open, load]);

  const changed = async () => { await load(); await reloadCustomFields(); };

  const add = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await customFieldsAPI.create({ dataset, label: name.trim(), field_type: type, required });
      notify('success', `Column "${name.trim()}" added`);
      setName(''); setType('text'); setRequired(false);
      await changed();
    } catch (err) {
      notify('error', err.message);
    } finally {
      setSaving(false);
    }
  };

  const update = async (field, changes, message) => {
    try {
      await customFieldsAPI.update(field.id, changes);
      notify('success', message);
      await changed();
    } catch (err) {
      notify('error', err.message);
    }
  };

  const active = fields.filter(f => f.active);
  const archived = fields.filter(f => !f.active);

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)} title="Add or change the columns of this sheet">
        <Columns3 className="w-4 h-4" />
        Manage Columns
      </Button>

      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title={`${label} sheet columns`}
        description="Add your own columns. They appear in the entry form, the table, Excel import, templates and Excel export."
        size="lg"
        footer={<Button variant="secondary" onClick={() => setOpen(false)}>Close</Button>}
      >
        <div className="space-y-5">
          <form onSubmit={add} className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-3">
            <p className="text-xs font-bold text-emerald-900 uppercase tracking-wide">New column</p>
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_9rem] gap-3">
              <input
                className="input-field"
                placeholder="Column heading, e.g. Region or Invoice No"
                value={name}
                maxLength={60}
                onChange={(e) => setName(e.target.value)}
                aria-label="Column heading"
                required
              />
              <select className="input-field" value={type} onChange={(e) => setType(e.target.value)} aria-label="Column type">
                {TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div className="flex items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-xs text-slate-700 select-none">
                <input type="checkbox" checked={required} onChange={(e) => setRequired(e.target.checked)} />
                Required when adding a new entry
              </label>
              <Button type="submit" variant="primary" size="sm" disabled={saving || !name.trim()}>
                <Plus className="w-4 h-4" /> {saving ? 'Adding…' : 'Add column'}
              </Button>
            </div>
          </form>

          <div>
            <p className="text-xs font-bold text-slate-600 uppercase tracking-wide mb-2">
              Current columns ({active.length})
            </p>
            {loading && !fields.length ? (
              <p className="text-sm text-slate-500">Loading…</p>
            ) : active.length === 0 ? (
              <p className="text-sm text-slate-500 rounded-xl border border-dashed border-slate-300 p-4 text-center">
                No custom columns yet. The standard columns of the sheet are always there.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                {active.map(f => (
                  <li key={f.id} className="flex items-center gap-3 px-3 py-2.5">
                    <div className="flex-1 min-w-0">
                      {renaming?.id === f.id ? (
                        <form
                          className="flex items-center gap-2"
                          onSubmit={(e) => {
                            e.preventDefault();
                            update(f, { label: renaming.label }, 'Column renamed');
                            setRenaming(null);
                          }}
                        >
                          <input
                            autoFocus
                            className="input-field py-1 text-sm"
                            value={renaming.label}
                            maxLength={60}
                            onChange={(e) => setRenaming({ id: f.id, label: e.target.value })}
                            aria-label="New column heading"
                          />
                          <button type="submit" aria-label="Save name" className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-lg"><Check className="w-4 h-4" /></button>
                          <button type="button" aria-label="Cancel rename" onClick={() => setRenaming(null)} className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg"><X className="w-4 h-4" /></button>
                        </form>
                      ) : (
                        <button type="button" onClick={() => setRenaming({ id: f.id, label: f.label })} className="text-left" title="Click to rename">
                          <span className="text-sm font-bold text-slate-900">{f.label}</span>
                          <span className="ml-2 text-[11px] font-semibold text-slate-500">{TYPE_LABEL[f.field_type]}</span>
                        </button>
                      )}
                    </div>
                    <label className="flex items-center gap-1.5 text-[11px] text-slate-600 select-none shrink-0">
                      <input
                        type="checkbox"
                        checked={f.required}
                        onChange={(e) => update(f, { required: e.target.checked }, e.target.checked ? 'Column is now required' : 'Column is now optional')}
                      />
                      Required
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Archive "${f.label}"? It disappears from forms, tables and exports. Its saved data is kept and comes back if you restore the column.`)) {
                          update(f, { active: false }, `"${f.label}" archived`);
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-bold text-slate-600 hover:border-rose-300 hover:text-rose-600 shrink-0"
                    >
                      <Archive className="w-3.5 h-3.5" /> Archive
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {archived.length > 0 && (
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">Archived ({archived.length})</p>
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50">
                {archived.map(f => (
                  <li key={f.id} className="flex items-center gap-3 px-3 py-2">
                    <span className="flex-1 text-sm text-slate-500">{f.label} <span className="text-[11px]">· {TYPE_LABEL[f.field_type]}</span></span>
                    <button
                      type="button"
                      onClick={() => update(f, { active: true }, `"${f.label}" restored`)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-emerald-200 bg-white text-[11px] font-bold text-emerald-700 hover:bg-emerald-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Restore
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Modal>
    </>
  );
};
