import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Paperclip, UploadCloud, Download, Eye, Trash2, FileText, X, Loader2 } from 'lucide-react';
import { attachmentsAPI } from '../services/api';
import { useFinance } from '../context/FinanceContext';
import { useAuth } from '../context/AuthContext';
import { Button, Modal } from './ui';

const KINDS = ['Cheque', 'Easypaisa', 'JazzCash', 'Bank Transfer', 'Payment Slip', 'Receipt', 'Invoice', 'Other'];
const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPT = 'image/png,image/jpeg,image/webp,image/gif,application/pdf';

const KIND_STYLE = {
  Cheque: 'bg-sky-50 text-sky-700 border-sky-200',
  Easypaisa: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  JazzCash: 'bg-rose-50 text-rose-700 border-rose-200',
  'Bank Transfer': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Payment Slip': 'bg-violet-50 text-violet-700 border-violet-200',
  Receipt: 'bg-amber-50 text-amber-700 border-amber-200',
  Invoice: 'bg-teal-50 text-teal-700 border-teal-200',
  Other: 'bg-slate-100 text-slate-700 border-slate-200',
};

const formatSize = (bytes) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

/** Number of documents per record id, for the badges in a table. */
export const useAttachmentCounts = (recordType, enabled = true) => {
  const [counts, setCounts] = useState({});
  const reload = useCallback(async () => {
    if (!enabled) return;
    try {
      setCounts(await attachmentsAPI.counts(recordType));
    } catch {
      /* badges are a convenience */
    }
  }, [recordType, enabled]);
  useEffect(() => { reload(); }, [reload]);
  return [counts, reload];
};

// Authenticated thumbnail: the file endpoint needs the user's token, so fetch it as a blob.
const Thumb = ({ attachment }) => {
  const [url, setUrl] = useState(null);
  const isImage = attachment.content_type.startsWith('image/');
  useEffect(() => {
    if (!isImage) return undefined;
    let revoked = false;
    let objectUrl = null;
    attachmentsAPI.file(attachment.id).then((blob) => {
      if (revoked) return;
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    }).catch(() => {});
    return () => { revoked = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [attachment.id, isImage]);

  if (!isImage) {
    return <div className="w-full h-28 flex items-center justify-center bg-rose-50 text-rose-600"><FileText className="w-10 h-10" /></div>;
  }
  return url
    ? <img src={url} alt={attachment.original_name} className="w-full h-28 object-cover bg-slate-100" />
    : <div className="w-full h-28 flex items-center justify-center bg-slate-100"><Loader2 className="w-5 h-5 animate-spin text-slate-400" /></div>;
};

const AttachmentsModal = ({ recordType, recordId, title, defaultKind, onClose, onChange }) => {
  const { notify } = useFinance();
  const { user } = useAuth();
  const inputRef = useRef(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [kind, setKind] = useState(defaultKind);
  const [reference, setReference] = useState('');
  const [description, setDescription] = useState('');
  const [queue, setQueue] = useState([]); // [{name, state: 'uploading'|'done'|'error', message}]
  const [preview, setPreview] = useState(null); // {url, type, name}
  const canDeleteAny = ['cfo', 'admin'].includes(user?.role);

  const load = useCallback(async () => {
    try {
      setItems(await attachmentsAPI.list(recordType, recordId));
    } catch (err) {
      notify('error', err.message);
    } finally {
      setLoading(false);
    }
  }, [recordType, recordId, notify]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => () => { if (preview?.url) URL.revokeObjectURL(preview.url); }, [preview]);

  const upload = async (files) => {
    const list = Array.from(files || []);
    if (!list.length) return;
    setQueue(list.map(f => ({ name: f.name, state: 'uploading' })));
    for (let i = 0; i < list.length; i += 1) {
      const file = list[i];
      let state = { name: file.name, state: 'done' };
      if (file.size > MAX_BYTES) {
        state = { name: file.name, state: 'error', message: 'Larger than 5 MB' };
      } else {
        try {
          await attachmentsAPI.upload({ recordType, recordId, kind, reference, description, file });
        } catch (err) {
          state = { name: file.name, state: 'error', message: err.message };
        }
      }
      setQueue(prev => prev.map((q, idx) => (idx === i ? state : q)));
    }
    await load();
    onChange?.();
    if (inputRef.current) inputRef.current.value = '';
  };

  const view = async (a) => {
    try {
      const blob = await attachmentsAPI.file(a.id);
      setPreview({ url: URL.createObjectURL(blob), type: a.content_type, name: a.original_name });
    } catch (err) {
      notify('error', err.message);
    }
  };

  const download = async (a) => {
    try {
      const blob = await attachmentsAPI.file(a.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = a.original_name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      notify('error', err.message);
    }
  };

  const remove = async (a) => {
    if (!window.confirm(`Delete "${a.original_name}"? This cannot be undone.`)) return;
    try {
      await attachmentsAPI.remove(a.id);
      setItems(prev => prev.filter(x => x.id !== a.id));
      onChange?.();
      notify('success', 'Document deleted');
    } catch (err) {
      notify('error', err.message);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Payment Proofs & Documents"
      description={title}
      size="xl"
      footer={<Button variant="secondary" onClick={onClose}>Close</Button>}
    >
      <div className="space-y-5">
        {/* Upload */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Document type">
            {KINDS.map(k => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={kind === k}
                onClick={() => setKind(k)}
                className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors ${
                  kind === k ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-slate-700 border-slate-300 hover:border-emerald-400'
                }`}
              >
                {k}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              className="input-field"
              placeholder={kind === 'Cheque' ? 'Cheque number' : 'Transaction ID / reference (optional)'}
              value={reference}
              maxLength={100}
              onChange={(e) => setReference(e.target.value)}
              aria-label="Reference"
            />
            <input
              className="input-field"
              placeholder="Note (optional)"
              value={description}
              maxLength={255}
              onChange={(e) => setDescription(e.target.value)}
              aria-label="Note"
            />
          </div>
          <div
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); upload(e.dataTransfer.files); }}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && inputRef.current?.click()}
            role="button"
            tabIndex={0}
            className="cursor-pointer rounded-xl border-2 border-dashed border-slate-300 hover:border-emerald-500 hover:bg-emerald-50/40 bg-white transition-colors p-6 text-center"
          >
            <UploadCloud className="w-8 h-8 mx-auto text-emerald-600" />
            <p className="mt-1 text-sm font-bold text-slate-800">Click or drag cheque scans, Easypaisa / bank screenshots, PDFs</p>
            <p className="text-xs text-slate-500">PNG, JPG, WEBP, GIF or PDF · up to 5 MB each · select several at once</p>
            <input ref={inputRef} type="file" multiple accept={ACCEPT} className="hidden" onChange={(e) => upload(e.target.files)} />
          </div>
          {queue.length > 0 && (
            <ul className="text-xs space-y-1" aria-live="polite">
              {queue.map((q, i) => (
                <li key={`${q.name}-${i}`} className="flex items-center gap-2">
                  {q.state === 'uploading' && <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-500" />}
                  {q.state === 'done' && <span className="text-emerald-600 font-bold">✓</span>}
                  {q.state === 'error' && <span className="text-rose-600 font-bold">✕</span>}
                  <span className="font-medium text-slate-800 truncate">{q.name}</span>
                  {q.message && <span className="text-rose-600">— {q.message}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Existing documents */}
        {loading ? (
          <p className="text-sm text-slate-500">Loading documents…</p>
        ) : items.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-6">No documents attached yet.</p>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {items.map(a => (
              <div key={a.id} className="rounded-xl border border-slate-200 overflow-hidden bg-white shadow-xs flex flex-col">
                <button type="button" onClick={() => view(a)} aria-label={`View ${a.original_name}`} className="block">
                  <Thumb attachment={a} />
                </button>
                <div className="p-2.5 space-y-1 flex-1">
                  <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${KIND_STYLE[a.kind] || KIND_STYLE.Other}`}>{a.kind}</span>
                  {a.reference && <p className="text-xs font-mono font-bold text-slate-800 truncate" title={a.reference}>{a.reference}</p>}
                  <p className="text-[11px] text-slate-600 truncate" title={a.original_name}>{a.original_name}</p>
                  {a.description && <p className="text-[11px] text-slate-500 truncate" title={a.description}>{a.description}</p>}
                  <p className="text-[10px] text-slate-400">{formatSize(a.size)} · {a.uploaded_by || '—'} · {a.created_at.slice(0, 10)}</p>
                </div>
                <div className="flex border-t border-slate-100 text-slate-600">
                  <button type="button" onClick={() => view(a)} className="flex-1 py-1.5 hover:bg-slate-50" title="View" aria-label="View"><Eye className="w-4 h-4 mx-auto" /></button>
                  <button type="button" onClick={() => download(a)} className="flex-1 py-1.5 hover:bg-slate-50 border-l border-slate-100" title="Download" aria-label="Download"><Download className="w-4 h-4 mx-auto" /></button>
                  {(canDeleteAny || a.uploaded_by_id === user?.id) && (
                    <button type="button" onClick={() => remove(a)} className="flex-1 py-1.5 hover:bg-rose-50 hover:text-rose-600 border-l border-slate-100" title="Delete" aria-label="Delete"><Trash2 className="w-4 h-4 mx-auto" /></button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {preview && (
        <div className="fixed inset-0 z-[70] bg-slate-950/80 flex flex-col items-center justify-center p-4" onClick={() => setPreview(null)}>
          <div className="w-full max-w-4xl flex items-center justify-between text-white mb-2">
            <span className="text-sm font-bold truncate">{preview.name}</span>
            <button type="button" onClick={() => setPreview(null)} aria-label="Close preview" className="p-1.5 rounded-lg hover:bg-white/15"><X className="w-5 h-5" /></button>
          </div>
          <div className="w-full max-w-4xl flex-1 min-h-0 bg-white rounded-xl overflow-auto flex items-center justify-center" onClick={(e) => e.stopPropagation()}>
            {preview.type === 'application/pdf'
              ? <iframe title={preview.name} src={preview.url} className="w-full h-full" />
              : <img src={preview.url} alt={preview.name} className="max-w-full max-h-full object-contain" />}
          </div>
        </div>
      )}
    </Modal>
  );
};

/** Paperclip button with a count badge; opens the documents dialog for one record. */
export const AttachmentsButton = ({ recordType, recordId, title, count = 0, defaultKind = 'Receipt', onChange }) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Payment proofs & documents"
        aria-label={`Documents (${count})`}
        className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-bold transition-colors ${
          count > 0
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
            : 'bg-white text-slate-500 border-slate-200 hover:text-emerald-700 hover:border-emerald-300'
        }`}
      >
        <Paperclip className="w-3.5 h-3.5" />
        {count > 0 ? count : 'Add proof'}
      </button>
      {open && (
        <AttachmentsModal
          recordType={recordType}
          recordId={recordId}
          title={title}
          defaultKind={defaultKind}
          onClose={() => setOpen(false)}
          onChange={onChange}
        />
      )}
    </>
  );
};
