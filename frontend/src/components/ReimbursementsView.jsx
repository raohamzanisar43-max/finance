import React, { useState } from 'react';
import { ImportButton } from './ImportButton';
import { AttachmentsButton, useAttachmentCounts } from './AttachmentsButton';
import { formatPKR } from '../utils/currency';
import { useFinance } from '../context/FinanceContext';
import {
  RotateCcw,
  Plus,
  Paperclip,
  CheckCircle2,
  DollarSign,
  User,
  Calendar,
  X,
  FileCheck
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

export const ReimbursementsView = () => {
  const {
    reimbursements,
    departments,
    locations,
    userRole,
    addReimbursement,
    approveReimbursement,
    rejectReimbursement,
    markReimbursementPaid
  } = useFinance();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [payModalId, setPayModalId] = useState(null);
  const [proofCounts, reloadProofs] = useAttachmentCounts('reimbursement');
  const [paidDateInput, setPaidDateInput] = useState(new Date().toISOString().split('T')[0]);
  const [previewReceiptUrl, setPreviewReceiptUrl] = useState(null);

  const [formData, setFormData] = useState({
    employeeName: '',
    amount: '',
    reason: '',
    department: departments[0] || 'Engineering',
    location: locations[0] || 'Islamabad',
    receipt: ''
  });

  const handleReceiptUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData(prev => ({ ...prev, receipt: reader.result }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.employeeName || !formData.amount || !formData.reason) {
      alert('Please fill in employee name, claim amount, and reason.');
      return;
    }
    // Keep the form open (and the data typed in) if the server rejects it.
    const saved = await addReimbursement({
      ...formData,
      amount: Number(formData.amount),
      receipt: formData.receipt || ''
    });
    if (!saved) return;
    setIsModalOpen(false);
    setFormData({
      employeeName: '',
      amount: '',
      reason: '',
      department: departments[0],
      location: locations[0],
      receipt: ''
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            Employee Reimbursements
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-mono font-bold">
              {reimbursements.length} Claims
            </span>
          </h2>
          <p className="text-xs text-slate-600 font-medium mt-1">
            Out-of-pocket claims logged by Finance staff. CFO approval & payment date tracking.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ImportButton dataset="reimbursements" label="Reimbursement Claims" />
          <Button
          onClick={() => setIsModalOpen(true)}
          variant="primary"
          size="sm"
          icon={Plus}
        >
          Log Reimbursement Claim
        </Button>
        </div>
      </div>

      <TableContainer>
        <Table>
          <TableHead>
            <tr>
              <TableHeader>Claim ID</TableHeader>
              <TableHeader>Employee Name</TableHeader>
              <TableHeader>Reason / Description</TableHeader>
              <TableHeader>Amount</TableHeader>
              <TableHeader>Dept & Location</TableHeader>
              <TableHeader>Receipt Proof</TableHeader>
              <TableHeader>Status</TableHeader>
              <TableHeader>Payment Date</TableHeader>
              <TableHeader>Actions</TableHeader>
            </tr>
          </TableHead>
          <TableBody>
            {reimbursements.length === 0 ? (
              <TableRow hover={false}>
                <TableCell colSpan={9} className="p-0">
                  <EmptyState
                    icon={RotateCcw}
                    title="No reimbursement claims"
                    description="No employee reimbursement claims have been logged yet."
                  />
                </TableCell>
              </TableRow>
            ) : (
              reimbursements.map(rmb => (
                <TableRow key={rmb.id}>
                  <TableCell className="font-mono text-xs font-bold text-emerald-700">{rmb.id}</TableCell>
                  <TableCell>
                    <div className="font-bold text-slate-900 flex items-center gap-2">
                      <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{rmb.employeeName}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-slate-700 text-xs font-medium">{rmb.reason}</TableCell>
                  <TableCell className="font-mono text-emerald-700 font-extrabold text-base">
                    {formatPKR(rmb.amount)}
                  </TableCell>
                  <TableCell>
                    <div className="text-xs text-slate-700">
                      <p className="font-bold">{rmb.department}</p>
                      <p className="text-[10px] text-slate-500 font-medium">{rmb.location}</p>
                    </div>
                  </TableCell>
                  <TableCell>
                    {rmb.receipt ? (
                      <button
                        type="button"
                        onClick={() => setPreviewReceiptUrl(rmb.receipt)}
                        className="inline-flex items-center gap-1 text-xs text-emerald-700 hover:text-emerald-800 hover:underline font-bold"
                      >
                        <Paperclip className="w-3.5 h-3.5" />
                        Receipt
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">None</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={rmb.status} dot>
                      {rmb.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-slate-600 font-medium">
                    {rmb.paidDate || '—'}
                    <div className="mt-1">
                      <AttachmentsButton
                        recordType="reimbursement"
                        recordId={rmb._pk}
                        title={`${rmb.id} · ${rmb.employeeName}`}
                        count={proofCounts[rmb._pk] || 0}
                        defaultKind="Payment Slip"
                        onChange={reloadProofs}
                      />
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {rmb.status === 'Pending' && ['cfo', 'admin'].includes(userRole) && (
                        <>
                          <Button
                            size="xs"
                            variant="primary"
                            onClick={() => approveReimbursement(rmb.id)}
                          >
                            Approve
                          </Button>
                          <Button
                            size="xs"
                            variant="danger"
                            onClick={() => rejectReimbursement(rmb.id)}
                          >
                            Reject
                          </Button>
                        </>
                      )}

                      {rmb.status === 'Approved' && ['cfo', 'admin'].includes(userRole) && (
                        <Button
                          size="xs"
                          variant="success"
                          onClick={() => setPayModalId(rmb.id)}
                        >
                          Mark Paid
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Log Reimbursement Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Log Out-of-Pocket Claim (Finance Staff)"
        description="Record an employee reimbursement claim with supporting receipt proof."
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Employee Name"
              type="text"
              placeholder="e.g. Sarah Jenkins"
              value={formData.employeeName}
              onChange={(e) => setFormData({ ...formData, employeeName: e.target.value })}
              required
            />

            <Input
              label="Claim Amount (PKR)"
              type="number"
              prefix="Rs"
              placeholder="e.g. 15000"
              value={formData.amount}
              onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
              required
            />
          </div>

          <Input
            label="Reason / Supporting Expense Details"
            type="text"
            placeholder="e.g. Overseas Client Dinner & Taxi Fares"
            value={formData.reason}
            onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Department"
              required
              value={formData.department}
              onChange={(e) => setFormData({ ...formData, department: e.target.value })}
            >
              {departments.map(d => <option key={d} value={d}>{d}</option>)}
            </Select>

            <Select
              label="Location"
              required
              value={formData.location}
              onChange={(e) => setFormData({ ...formData, location: e.target.value })}
            >
              {locations.map(l => <option key={l} value={l}>{l}</option>)}
            </Select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 tracking-wide mb-1.5">
              Upload Supporting Receipt
            </label>
            <input
              type="file"
              accept="image/*,.pdf"
              onChange={handleReceiptUpload}
              className="w-full rounded-xl bg-white border border-slate-300 text-xs text-slate-700 p-2 file:mr-3 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 cursor-pointer"
            />
          </div>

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
              Submit Claim
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirm Payment Date Modal */}
      <Modal
        isOpen={Boolean(payModalId)}
        onClose={() => setPayModalId(null)}
        title="Confirm Payment Execution Date"
        description="Specify the date when reimbursement was transferred."
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPayModalId(null)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                markReimbursementPaid(payModalId, paidDateInput);
                setPayModalId(null);
              }}
            >
              Confirm Paid
            </Button>
          </>
        }
      >
        <Input
          label="Payment Date"
          required
          type="date"
          value={paidDateInput}
          onChange={(e) => setPaidDateInput(e.target.value)}
        />
      </Modal>

      {/* Receipt Modal */}
      <Modal
        isOpen={Boolean(previewReceiptUrl)}
        onClose={() => setPreviewReceiptUrl(null)}
        title="Supporting Claim Receipt"
        description="Verified receipt uploaded with this reimbursement claim."
        size="md"
      >
        <div className="flex items-center justify-center p-4 bg-slate-50 rounded-2xl border border-slate-200 min-h-[240px]">
          <img
            src={previewReceiptUrl || ''}
            alt="Receipt"
            className="max-h-[380px] object-contain rounded-xl shadow-md"
          />
        </div>
      </Modal>
    </div>
  );
};

export default ReimbursementsView;
