import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button, Modal } from './ui';

/** Confirmation step for destructive actions (delete). */
export const ConfirmDialog = ({ isOpen, title, message, confirmLabel = 'Delete', busy = false, onConfirm, onCancel }) => (
  <Modal
    isOpen={isOpen}
    onClose={busy ? undefined : onCancel}
    title={title}
    size="sm"
    footer={
      <>
        <Button variant="secondary" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button variant="danger" onClick={onConfirm} disabled={busy}>{busy ? 'Deleting…' : confirmLabel}</Button>
      </>
    }
  >
    <div className="flex items-start gap-3">
      <span className="shrink-0 rounded-full bg-rose-100 p-2 text-rose-600"><AlertTriangle className="w-5 h-5" /></span>
      <div className="text-sm text-slate-700 space-y-1">{message}</div>
    </div>
  </Modal>
);
