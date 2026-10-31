import React, { useRef, useState } from 'react';
import { Upload, Download, FileSpreadsheet, AlertCircle, CheckCircle2 } from 'lucide-react';
import { importAPI } from '../services/api';
import { useFinance } from '../context/FinanceContext';
import { useAuth } from '../context/AuthContext';
import { Button, Modal } from './ui';

const ACCEPTED = '.csv,.xlsx';

/**
 * "Import from CSV / Excel" button + dialog for one dataset.
 * The server validates every row with the same rules as the manual form and
 * imports all rows or none, so problems are listed by row number to fix and retry.
 */
export const ImportButton = ({ dataset, label, className = '' }) => {
  const { refreshData, notify } = useFinance();
  const { user } = useAuth();
  // CFO/Admin can load a register of already-approved spending in one step.
  const canPreApprove = dataset === 'expenses' && ['cfo', 'admin'].includes(user?.role);
  const canMarkPaid = dataset === 'payroll' && ['cfo', 'admin'].includes(user?.role);
  const [markApproved, setMarkApproved] = useState(false);
  const inputRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null); // { ok, message, rowErrors, ignored }

  const close = () => {
    setIsOpen(false);
    setFile(null);
    setResult(null);
    setMarkApproved(false);
  };

  const pick = (selected) => {
    setResult(null);
    if (!selected) return setFile(null);
    if (!/\.(csv|xlsx)$/i.test(selected.name)) {
      setFile(null);
      return setResult({ ok: false, message: 'Please choose a .csv or .xlsx file.' });
    }
    setFile(selected);
  };

  const downloadTemplate = async () => {
    try {
      const blob = await importAPI.template(dataset);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${dataset}-template.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      notify('error', err.message);
    }
  };

  const upload = async () => {
    if (!file) return;
    setBusy(true);
    setResult(null);
    try {
      const res = await importAPI.upload(dataset, file, { ...(canPreApprove && markApproved ? { mark_approved: true } : {}), ...(canMarkPaid && markApproved ? { mark_paid: true } : {}) });
      notify('success', res.detail);
      await refreshData();
      close();
    } catch (err) {
      setResult({
        ok: false,
        message: err.message,
        rowErrors: err.data?.row_errors || [],
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setIsOpen(true)} className={className}>
        <Upload className="w-4 h-4" />
        Import CSV / Excel
      </Button>

      <Modal
        isOpen={isOpen}
        onClose={close}
        title={`Import ${label}`}
        description="Upload a .csv or Excel (.xlsx) file. Every row is checked before anything is saved."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={close}>Cancel</Button>
            <Button variant="primary" onClick={upload} disabled={!file || busy}>
              {busy ? 'Importing…' : 'Import File'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
            <span className="font-medium">
              Upload your own file as-is, even a workbook with many sheets: sheets that match are imported, the others are skipped. Title lines above the headings, empty numbered rows and TOTAL rows are ignored.
              Amounts in PKR (650 or Rs 1,25,000); dates like 18-Oct-2026, 31/12/2026 or 2026-12-31.
            </span>
            <Button size="xs" variant="secondary" onClick={downloadTemplate}>
              <Download className="w-3.5 h-3.5" />
              Excel Template
            </Button>
          </div>

          <div
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              pick(e.dataTransfer.files?.[0]);
            }}
            className="cursor-pointer rounded-xl border-2 border-dashed border-slate-300 hover:border-emerald-500 hover:bg-emerald-50/40 transition-colors p-8 text-center"
            role="button"
            tabIndex={0}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && inputRef.current?.click()}
          >
            <FileSpreadsheet className="w-9 h-9 mx-auto text-emerald-600" />
            <p className="mt-2 text-sm font-bold text-slate-800">
              {file ? file.name : 'Click to choose a file, or drag it here'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {file ? `${(file.size / 1024).toFixed(1)} KB` : 'CSV or XLSX, up to 2 MB and 1,000 rows'}
            </p>
            <input
              ref={inputRef}
              type="file"
              accept={ACCEPTED}
              className="hidden"
              onChange={(e) => pick(e.target.files?.[0])}
            />
          </div>

          {canPreApprove && (
            <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={markApproved}
                onChange={(e) => setMarkApproved(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                <strong>Mark all imported expenses as already approved</strong> (for past records that were
                approved on paper). Leave unticked to send them through the normal approval flow.
              </span>
            </label>
          )}

          {canMarkPaid && (
            <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={markApproved}
                onChange={(e) => setMarkApproved(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                <strong>Mark all imported salaries as paid</strong> (for a month that has already been paid).
                Leave unticked to keep the status from the file (a cheque number means paid).
              </span>
            </label>
          )}

          {result && !result.ok && (
            <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900" role="alert">
              <p className="flex items-start gap-2 font-semibold">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                {result.message}
              </p>
              {result.rowErrors?.length > 0 && (
                <div className="mt-3 max-h-56 overflow-y-auto rounded-lg bg-white border border-rose-200">
                  <table className="w-full text-xs">
                    <thead className="bg-rose-100 text-rose-900">
                      <tr><th className="text-left p-2 w-40">Sheet · Row</th><th className="text-left p-2">Problem</th></tr>
                    </thead>
                    <tbody>
                      {result.rowErrors.map(r => (
                        <tr key={r.row} className="border-t border-rose-100 align-top">
                          <td className="p-2 font-mono font-bold">{r.sheet ? `${r.sheet} · ` : ''}{r.row}</td>
                          <td className="p-2">
                            {Object.entries(r.errors).map(([field, msg]) => (
                              <div key={field}><strong>{field.replace(/_/g, ' ')}:</strong> {msg}</div>
                            ))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {result?.ok && (
            <p className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
              <CheckCircle2 className="w-4 h-4" /> {result.message}
            </p>
          )}
        </div>
      </Modal>
    </>
  );
};
