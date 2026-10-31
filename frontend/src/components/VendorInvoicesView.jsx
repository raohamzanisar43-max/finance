import React, { useState } from 'react';
import { ImportButton } from './ImportButton';
import { AttachmentsButton, useAttachmentCounts } from './AttachmentsButton';
import { formatPKR } from '../utils/currency';
import { useFinance } from '../context/FinanceContext';
import {
  FileSpreadsheet,
  Plus,
  AlertCircle,
  CheckCircle2,
  Calendar,
  Building,
  DollarSign,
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

export const VendorInvoicesView = () => {
  const {
    vendorInvoices,
    procurement,
    addVendorInvoice,
    markVendorInvoicePaid,
    userRole,
    overdueVendorInvoicesCount
  } = useFinance();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [proofCounts, reloadProofs] = useAttachmentCounts('vendor-invoice');
  const [formData, setFormData] = useState({
    vendorName: '',
    amount: '',
    dueDate: '',
    linkedProcurementId: '',
    description: ''
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.vendorName || !formData.amount || !formData.dueDate) {
      alert('Please fill in vendor name, amount, and due date.');
      return;
    }
    // Keep the form open (and the data typed in) if the server rejects it.
    const saved = await addVendorInvoice({
      ...formData,
      amount: Number(formData.amount)
    });
    if (!saved) return;
    setIsModalOpen(false);
    setFormData({
      vendorName: '',
      amount: '',
      dueDate: '',
      linkedProcurementId: '',
      description: ''
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            Vendor Invoices (Money Out)
            {overdueVendorInvoicesCount > 0 && (
              <Badge variant="overdue" size="sm" dot>
                {overdueVendorInvoicesCount} Overdue Alert
              </Badge>
            )}
          </h2>
          <p className="text-xs text-slate-600 font-medium mt-1">
            Log vendor invoices received. Automatic payment due date tracking & overdue alerting.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ImportButton dataset="vendor-invoices" label="Vendor Invoices" />
          <Button
          onClick={() => setIsModalOpen(true)}
          variant="primary"
          size="sm"
          icon={Plus}
        >
          Log Vendor Invoice
        </Button>
        </div>
      </div>

      <TableContainer>
        <Table>
          <TableHead>
            <tr>
              <TableHeader>Invoice ID</TableHeader>
              <TableHeader>Vendor & Description</TableHeader>
              <TableHeader>Amount</TableHeader>
              <TableHeader>Due Date</TableHeader>
              <TableHeader>Linked Order</TableHeader>
              <TableHeader>Payment Status</TableHeader>
              <TableHeader>Actions</TableHeader>
            </tr>
          </TableHead>
          <TableBody>
            {vendorInvoices.length === 0 ? (
              <TableRow hover={false}>
                <TableCell colSpan={7} className="p-0">
                  <EmptyState
                    icon={FileSpreadsheet}
                    title="No vendor invoices found"
                    description="No incoming vendor invoices have been recorded yet."
                  />
                </TableCell>
              </TableRow>
            ) : (
              vendorInvoices.map(inv => (
                <TableRow key={inv.id}>
                  <TableCell className="font-mono text-xs font-bold text-emerald-700">{inv.id}</TableCell>
                  <TableCell>
                    <div>
                      <p className="font-bold text-slate-900">{inv.vendorName}</p>
                      <p className="text-xs text-slate-500 font-medium">{inv.description || 'Vendor Payable'}</p>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-slate-900 font-extrabold text-base">
                    {formatPKR(inv.amount)}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-slate-700 font-bold">
                    {inv.dueDate}
                  </TableCell>
                  <TableCell className="text-xs text-emerald-800 font-mono font-bold">
                    {inv.linkedProcurementId || '—'}
                  </TableCell>
                  <TableCell>
                    <Badge variant={inv.status} dot>
                      {inv.status}
                    </Badge>
                    <div className="mt-1">
                      <AttachmentsButton
                        recordType="vendor-invoice"
                        recordId={inv._pk}
                        title={`${inv.id} · ${inv.vendorName}`}
                        count={proofCounts[inv._pk] || 0}
                        defaultKind="Payment Slip"
                        onChange={reloadProofs}
                      />
                    </div>
                  </TableCell>
                  <TableCell>
                    {inv.status !== 'Paid' && ['cfo', 'admin'].includes(userRole) && (
                      <Button
                        size="xs"
                        variant="primary"
                        onClick={() => markVendorInvoicePaid(inv.id)}
                      >
                        Mark Invoice Paid
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Log Vendor Invoice Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Log Received Vendor Invoice"
        description="Record incoming invoice details and payment due date."
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Vendor Name"
              type="text"
              placeholder="e.g. Slack Technologies Inc"
              value={formData.vendorName}
              onChange={(e) => setFormData({ ...formData, vendorName: e.target.value })}
              required
            />

            <Input
              label="Invoice Amount (PKR)"
              type="number"
              prefix="Rs"
              placeholder="e.g. 250000"
              value={formData.amount}
              onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Payment Due Date"
              type="date"
              value={formData.dueDate}
              onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
              required
            />

            <Select
              label="Link Procurement Record"
              value={formData.linkedProcurementId}
              onChange={(e) => setFormData({ ...formData, linkedProcurementId: e.target.value })}
            >
              <option value="">None / Standalone Invoice</option>
              {procurement.map(p => <option key={p.id} value={p.id}>{p.id} - {p.item}</option>)}
            </Select>
          </div>

          <Input
            label="Description / Notes"
            type="text"
            placeholder="e.g. Enterprise License Annual Renewal Invoice"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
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
              Log Invoice
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default VendorInvoicesView;
