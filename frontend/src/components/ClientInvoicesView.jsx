import React, { useState } from 'react';
import { ImportButton } from './ImportButton';
import { AttachmentsButton, useAttachmentCounts } from './AttachmentsButton';
import { formatPKR } from '../utils/currency';
import { useFinance } from '../context/FinanceContext';
import {
  ArrowDownLeft,
  Plus,
  Building,
  Calendar,
  CheckCircle2,
  TrendingUp,
  X
} from 'lucide-react';
import {
  Button,
  Badge,
  Card,
  Modal,
  Input,
  Select,
  TableContainer,
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeader,
  TableCell,
  EmptyState
} from './ui';

export const ClientInvoicesView = () => {
  const {
    clientInvoices,
    projects,
    addClientInvoice,
    totalRevenue
  } = useFinance();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [proofCounts, reloadProofs] = useAttachmentCounts('client-invoice');
  const [formData, setFormData] = useState({
    clientName: '',
    amount: '',
    paymentDate: new Date().toISOString().split('T')[0],
    linkedProject: projects[0]?.name || '',
    notes: ''
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.clientName || !formData.amount || !formData.paymentDate) {
      alert('Please fill in client name, amount, and payment date.');
      return;
    }
    // Keep the form open (and the data typed in) if the server rejects it.
    const saved = await addClientInvoice({
      ...formData,
      amount: Number(formData.amount)
    });
    if (!saved) return;
    setIsModalOpen(false);
    setFormData({
      clientName: '',
      amount: '',
      paymentDate: new Date().toISOString().split('T')[0],
      linkedProject: projects[0]?.name || '',
      notes: ''
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            Client Invoicing & Revenue (Money In)
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-mono font-bold">
              Recorded Post-Payment
            </span>
          </h2>
          <p className="text-xs text-slate-600 font-medium mt-1">
            Section 3.7: Client payments logged upon receipt. Revenue feeds directly into Gross Profit/Loss metrics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs shadow-xs flex items-center gap-1.5">
            <span className="text-slate-500 font-medium">Total Recorded Revenue: </span>
            <span className="font-mono text-emerald-700 font-extrabold text-sm">{formatPKR(totalRevenue)}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ImportButton dataset="client-invoices" label="Client Payments" />
            <Button
            onClick={() => setIsModalOpen(true)}
            variant="primary"
            size="sm"
            icon={Plus}
          >
            Log Received Client Payment
          </Button>
          </div>
        </div>
      </div>

      <TableContainer>
        <Table>
          <TableHead>
            <tr>
              <TableHeader>Receipt ID</TableHeader>
              <TableHeader>Client Name</TableHeader>
              <TableHeader>Payment Received (PKR)</TableHeader>
              <TableHeader>Date Payment Received</TableHeader>
              <TableHeader>Linked Project</TableHeader>
              <TableHeader>Payment Status</TableHeader>
              <TableHeader>Notes</TableHeader>
            </tr>
          </TableHead>
          <TableBody>
            {clientInvoices.length === 0 ? (
              <TableRow hover={false}>
                <TableCell colSpan={7} className="p-0">
                  <EmptyState
                    icon={TrendingUp}
                    title="No client payments recorded"
                    description="No revenue payments have been recorded yet."
                  />
                </TableCell>
              </TableRow>
            ) : (
              clientInvoices.map(cli => (
                <TableRow key={cli.id}>
                  <TableCell className="font-mono text-xs font-bold text-emerald-700">{cli.id}</TableCell>
                  <TableCell className="font-bold text-slate-900">{cli.clientName}</TableCell>
                  <TableCell className="font-mono text-emerald-700 font-extrabold text-base">
                    +{formatPKR(cli.amount)}
                    <div className="mt-1">
                      <AttachmentsButton
                        recordType="client-invoice"
                        recordId={cli._pk}
                        title={`${cli.id} · ${cli.clientName}`}
                        count={proofCounts[cli._pk] || 0}
                        defaultKind="Bank Transfer"
                        onChange={reloadProofs}
                      />
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-slate-700 font-bold">{cli.paymentDate}</TableCell>
                  <TableCell className="text-xs text-emerald-800 font-bold">{cli.linkedProject || 'General Client Revenue'}</TableCell>
                  <TableCell>
                    <Badge variant="paid" dot>
                      Paid & Cleared
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-slate-600 font-medium">{cli.notes || '—'}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Log Client Payment Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Log Received Client Payment (Money In)"
        description="Record verified incoming revenue from clients."
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Client Name"
              type="text"
              placeholder="e.g. Apex Capital Partners"
              value={formData.clientName}
              onChange={(e) => setFormData({ ...formData, clientName: e.target.value })}
              required
            />

            <Input
              label="Payment Amount Received (PKR)"
              type="number"
              prefix="Rs"
              placeholder="e.g. 5000000"
              value={formData.amount}
              onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Date Payment Received"
              type="date"
              value={formData.paymentDate}
              onChange={(e) => setFormData({ ...formData, paymentDate: e.target.value })}
              required
            />

            <Select
              label="Associated Internal Project"
              value={formData.linkedProject}
              onChange={(e) => setFormData({ ...formData, linkedProject: e.target.value })}
            >
              <option value="">General Client Revenue</option>
              {projects.map(p => <option key={p.id} value={p.name}>{p.name}</option>)}
            </Select>
          </div>

          <Input
            label="Transaction Description / Milestone Notes"
            type="text"
            placeholder="e.g. Phase 1 Cloud Migration Milestone Settlement Received"
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
          />

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 mt-6">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setIsModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
            >
              Record Revenue Payment
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default ClientInvoicesView;
