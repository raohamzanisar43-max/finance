import React, { useState } from 'react';
import { FileDown } from 'lucide-react';
import { exportAPI } from '../services/api';
import { useFinance } from '../context/FinanceContext';
import { Button } from './ui';

/** Downloads the dataset as an Excel sheet laid out like the team's own register. */
export const ExportButton = ({ dataset, period = '', label = 'Export Excel' }) => {
  const { notify } = useFinance();
  const [busy, setBusy] = useState(false);

  const download = async () => {
    setBusy(true);
    try {
      const blob = await exportAPI.download(dataset, period);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${dataset}-${(period || 'all').replace(/\s+/g, '-')}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      notify('error', err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button variant="secondary" size="sm" onClick={download} disabled={busy}>
      <FileDown className="w-4 h-4" />
      {busy ? 'Preparing…' : label}
    </Button>
  );
};
