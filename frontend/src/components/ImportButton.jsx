import React, { useMemo, useRef, useState } from 'react';
import {
  Upload, Download, FileSpreadsheet, AlertCircle, CheckCircle2, ChevronDown, ChevronRight, Sparkles, Loader2,
} from 'lucide-react';
import { importAPI } from '../services/api';
import { useFinance } from '../context/FinanceContext';
import { useAuth } from '../context/AuthContext';
import { Button, Modal } from './ui';

const ACCEPTED = '.csv,.xlsx';
const SOURCE_NOTE = { header: 'recognised', guess: 'guessed from data' };

/**
 * "Import from CSV / Excel" for one dataset. Works with ANY spreadsheet:
 *   1. the file is analysed (nothing is saved) and every sheet's columns are shown with sample data
 *      and a suggested "maps to" field,
 *   2. the user can correct any column, skip sheets, and run "Check data" (a full dry run),
 *   3. "Import" saves everything, or nothing if any row is invalid.
 */
export const ImportButton = ({ dataset, label, className = '' }) => {
  const { refreshData, notify } = useFinance();
  const { user } = useAuth();
  const inputRef = useRef(null);

  const canPreApprove = dataset === 'expenses' && ['cfo', 'admin'].includes(user?.role);
  const canMarkPaid = dataset === 'payroll' && ['cfo', 'admin'].includes(user?.role);

  const [isOpen, setIsOpen] = useState(false);
  const [file, setFile] = useState(null);
  const [analysis, setAnalysis] = useState(null);     // { fields, sheets, satisfied_by }
  const [sheetState, setSheetState] = useState({});   // { [sheet]: { include, columns: { [index]: field } } }
  const [expanded, setExpanded] = useState({});
  const [phase, setPhase] = useState('pick');          // pick | analyzing | review
  const [busy, setBusy] = useState(null);              // 'check' | 'import' | null
  const [result, setResult] = useState(null);          // { ok, message, rowErrors }
  const [markApproved, setMarkApproved] = useState(false);

  const reset = () => {
    setFile(null); setAnalysis(null); setSheetState({}); setExpanded({});
    setPhase('pick'); setBusy(null); setResult(null); setMarkApproved(false);
    if (inputRef.current) inputRef.current.value = '';
  };
  const close = () => { setIsOpen(false); reset(); };

  const fieldLabel = useMemo(
    () => Object.fromEntries((analysis?.fields || []).map(f => [f.key, f.label])),
    [analysis],
  );

  // Which required fields a sheet still lacks, given the user's current column choices.
  const missingFor = (sheet) => {
    if (!analysis) return [];
    const mapped = new Set(Object.values(sheetState[sheet.name]?.columns || {}).filter(Boolean));
    return analysis.fields.filter((f) => {
      if (!f.required || mapped.has(f.key) || (f.fallback && mapped.has(f.fallback))) return false;
      const combo = analysis.satisfied_by?.[f.key];
      return !(combo && combo.every(k => mapped.has(k)));
    }).map(f => f.label);
  };

  const activeSheets = (analysis?.sheets || []).filter(s => sheetState[s.name]?.include);
  const canRun = activeSheets.length > 0 && activeSheets.every(s => missingFor(s).length === 0 && s.row_count > 0);

  const pick = async (selected) => {
    setResult(null);
    if (!selected) return;
    if (!/\.(csv|xlsx)$/i.test(selected.name)) {
      return setResult({ ok: false, message: 'Please choose a .csv or .xlsx file.' });
    }
    setFile(selected);
    setPhase('analyzing');
    try {
      const data = await importAPI.analyze(dataset, selected);
      const state = {};
      const open = {};
      // Sheets whose own headings are recognised are pre-selected. If none is, the single best
      // data-based guess is pre-selected (for plain files without proper headings) - still reviewable.
      const anyRecognised = data.sheets.some(s => s.usable);
      const bestGuess = anyRecognised ? null
        : [...data.sheets].filter(s => s.ready_with_guesses).sort((a, b) => b.row_count - a.row_count)[0];
      let firstOpen = true;
      data.sheets.forEach((s) => {
        const include = s.usable || (bestGuess && s.name === bestGuess.name);
        state[s.name] = {
          include: Boolean(include),
          columns: Object.fromEntries(s.columns.map(c => [c.index, c.field || ''])),
        };
        open[s.name] = Boolean(include) && firstOpen;     // open the first selected sheet, collapse the rest
        if (include) firstOpen = false;
      });
      setAnalysis(data);
      setSheetState(state);
      setExpanded(open);
      setPhase('review');
    } catch (err) {
      setPhase('pick');
      setFile(null);
      setResult({ ok: false, message: err.message });
    }
  };

  const setColumn = (sheetName, index, field) => {
    setResult(null);
    setSheetState(prev => ({
      ...prev,
      [sheetName]: { ...prev[sheetName], columns: { ...prev[sheetName].columns, [index]: field } },
    }));
  };
  const toggleSheet = (sheetName) => {
    setResult(null);
    setSheetState(prev => ({ ...prev, [sheetName]: { ...prev[sheetName], include: !prev[sheetName].include } }));
  };

  const buildOptions = (dryRun) => {
    const mapping = {};
    analysis.sheets.forEach((s) => {
      const st = sheetState[s.name];
      mapping[s.name] = { include: st.include, header_row: s.header_row, columns: st.columns };
    });
    return {
      mapping: JSON.stringify(mapping),
      ...(dryRun ? { dry_run: true } : {}),
      ...(canPreApprove && markApproved ? { mark_approved: true } : {}),
      ...(canMarkPaid && markApproved ? { mark_paid: true } : {}),
    };
  };

  const run = async (dryRun) => {
    setBusy(dryRun ? 'check' : 'import');
    setResult(null);
    try {
      const res = await importAPI.upload(dataset, file, buildOptions(dryRun));
      if (dryRun) {
        setResult({ ok: true, message: res.detail });
      } else {
        notify('success', res.detail);
        await refreshData();
        close();
      }
    } catch (err) {
      setResult({ ok: false, message: err.message, rowErrors: err.data?.row_errors || [] });
    } finally {
      setBusy(null);
    }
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

  const fieldOptions = (
    <>
      <option value="">— Ignore this column —</option>
      {(analysis?.fields || []).filter(f => !f.helper).map(f => (
        <option key={f.key} value={f.key}>{f.label}{f.required ? ' *' : ''}</option>
      ))}
      {(analysis?.fields || []).some(f => f.helper) && (
        <optgroup label="Advanced">
          {analysis.fields.filter(f => f.helper).map(f => <option key={f.key} value={f.key}>{f.label}</option>)}
        </optgroup>
      )}
    </>
  );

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
        description="Use any Excel or CSV file. We read it, suggest where each column goes, and you confirm before anything is saved."
        size="xl"
        footer={
          <>
            <Button variant="secondary" onClick={close}>Cancel</Button>
            {phase === 'review' && (
              <>
                <Button variant="secondary" onClick={() => run(true)} disabled={!canRun || busy}>
                  {busy === 'check' ? 'Checking…' : 'Check data'}
                </Button>
                <Button variant="primary" onClick={() => run(false)} disabled={!canRun || busy}>
                  {busy === 'import' ? 'Importing…' : 'Import File'}
                </Button>
              </>
            )}
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
            <span className="font-medium">
              Sheets with many tabs, title lines, TOTAL rows and different column names are all fine. Amounts in PKR
              (650 or Rs 1,25,000); dates like 18-Oct-2026, 31/12/2026 or 2026-12-31.
            </span>
            <Button size="xs" variant="secondary" onClick={downloadTemplate}>
              <Download className="w-3.5 h-3.5" />
              Excel Template
            </Button>
          </div>

          {/* File picker */}
          <div
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files?.[0]); }}
            className={`cursor-pointer rounded-xl border-2 border-dashed border-slate-300 hover:border-emerald-500 hover:bg-emerald-50/40 transition-colors text-center ${file ? 'p-3' : 'p-8'}`}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && inputRef.current?.click()}
          >
            <FileSpreadsheet className={`mx-auto text-emerald-600 ${file ? 'w-6 h-6' : 'w-9 h-9'}`} />
            <p className="mt-1 text-sm font-bold text-slate-800">
              {file ? file.name : 'Click to choose any Excel / CSV file, or drag it here'}
            </p>
            <p className="text-xs text-slate-500">
              {file ? `${(file.size / 1024).toFixed(1)} KB · click to choose a different file` : 'CSV or XLSX, up to 2 MB and 1,000 rows'}
            </p>
            <input ref={inputRef} type="file" accept={ACCEPTED} className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
          </div>

          {phase === 'analyzing' && (
            <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="w-4 h-4 animate-spin" /> Reading your file…</p>
          )}

          {/* Review: one card per sheet */}
          {phase === 'review' && analysis && (
            <div className="space-y-3">
              <p className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                {analysis.sheets.length} sheet{analysis.sheets.length === 1 ? '' : 's'} found · {activeSheets.length} selected.
                Check the suggested matches, change any column, then press <strong>Check data</strong>.
              </p>

              {analysis.sheets.map((s) => {
                const st = sheetState[s.name];
                const missing = missingFor(s);
                const ready = st.include && missing.length === 0 && s.row_count > 0;
                const used = {};
                Object.values(st.columns).filter(Boolean).forEach(f => { used[f] = (used[f] || 0) + 1; });
                return (
                  <div key={s.name} className={`rounded-xl border ${st.include ? 'border-emerald-300' : 'border-slate-200'} bg-white overflow-hidden`}>
                    <div className="flex items-center gap-3 px-3 py-2.5 bg-slate-50">
                      <input type="checkbox" checked={st.include} onChange={() => toggleSheet(s.name)} aria-label={`Include ${s.name}`} />
                      <button
                        type="button"
                        onClick={() => setExpanded(prev => ({ ...prev, [s.name]: !prev[s.name] }))}
                        className="flex-1 flex items-center gap-2 text-left min-w-0"
                      >
                        {expanded[s.name] ? <ChevronDown className="w-4 h-4 shrink-0" /> : <ChevronRight className="w-4 h-4 shrink-0" />}
                        <span className="text-sm font-bold text-slate-900 truncate">{s.name}</span>
                        <span className="text-[11px] text-slate-500 shrink-0">{s.row_count} rows · headings on row {s.header_row}</span>
                      </button>
                      {ready ? (
                        <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5 shrink-0">Ready</span>
                      ) : missing.length > 0 ? (
                        <span className="text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5 shrink-0" title={`Match: ${missing.join(', ')}`}>
                          Needs: {missing.join(', ')}
                        </span>
                      ) : null}
                    </div>

                    {expanded[s.name] && (
                      <div className="overflow-x-auto">
                        {s.detected === 'guessed' && (
                          <p className="px-3 py-2 text-[11px] text-amber-800 bg-amber-50 border-b border-amber-100">
                            We could not recognise the headings, so the first text row was used. Please check the matches below.
                          </p>
                        )}
                        <table className="w-full text-xs">
                          <thead className="bg-slate-100 text-slate-600">
                            <tr>
                              <th className="text-left p-2 w-44">Column in your file</th>
                              <th className="text-left p-2">Sample data</th>
                              <th className="text-left p-2 w-60">Goes into</th>
                            </tr>
                          </thead>
                          <tbody>
                            {s.columns.map((c) => {
                              const chosen = st.columns[c.index] || '';
                              const original = c.field || '';
                              return (
                                <tr key={c.index} className="border-t border-slate-100 align-middle">
                                  <td className="p-2 font-semibold text-slate-800">{c.header || <span className="text-slate-400 font-normal">(no heading)</span>}</td>
                                  <td className="p-2 text-slate-600 max-w-xs truncate" title={c.samples.join(' · ')}>
                                    {c.samples.length ? c.samples.join(' · ') : <span className="text-slate-300">—</span>}
                                  </td>
                                  <td className="p-2">
                                    <select
                                      value={chosen}
                                      onChange={(e) => setColumn(s.name, c.index, e.target.value)}
                                      className={`input-field text-xs py-1 ${chosen ? 'font-semibold' : 'text-slate-400'}`}
                                      aria-label={`Where should "${c.header || 'column ' + (c.index + 1)}" go`}
                                    >
                                      {fieldOptions}
                                    </select>
                                    <div className="mt-0.5 text-[10px] text-slate-400">
                                      {chosen && chosen === original && c.source ? SOURCE_NOTE[c.source] : ''}
                                      {chosen && used[chosen] > 1 && (
                                        <span className="text-amber-600 font-semibold"> · also used by another column (the last one wins)</span>
                                      )}
                                      {chosen && chosen !== original && original ? ` · was: ${fieldLabel[original] || original}` : ''}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {phase === 'review' && (canPreApprove || canMarkPaid) && (
            <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer select-none">
              <input type="checkbox" checked={markApproved} onChange={(e) => setMarkApproved(e.target.checked)} className="mt-0.5" />
              <span>
                {canPreApprove ? (
                  <>
                    <strong>Mark all imported expenses as already approved</strong> (for past records approved on paper).
                    Leave unticked to send them through the normal approval flow.
                  </>
                ) : (
                  <>
                    <strong>Mark all imported salaries as paid</strong> (for a month that has already been paid).
                    Leave unticked to keep the status from the file (a cheque number means paid).
                  </>
                )}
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
                      <tr><th className="text-left p-2 w-44">Sheet · Row</th><th className="text-left p-2">Problem</th></tr>
                    </thead>
                    <tbody>
                      {result.rowErrors.map(r => (
                        <tr key={`${r.sheet || ''}-${r.row}`} className="border-t border-rose-100 align-top">
                          <td className="p-2 font-mono font-bold">{r.sheet ? `${r.sheet} · ` : ''}{r.row}</td>
                          <td className="p-2">
                            {Object.entries(r.errors).map(([field, msg]) => (
                              <div key={field}><strong>{(fieldLabel[field] || field.replace(/_/g, ' '))}:</strong> {msg}</div>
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
            <p className="flex items-center gap-2 text-sm font-semibold text-emerald-700" role="status">
              <CheckCircle2 className="w-4 h-4" /> {result.message} Press <strong>Import File</strong> to save.
            </p>
          )}
        </div>
      </Modal>
    </>
  );
};
