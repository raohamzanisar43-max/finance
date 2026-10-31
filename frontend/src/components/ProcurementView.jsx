import React, { useState } from 'react';
import { ImportButton } from './ImportButton';
import { formatPKR } from '../utils/currency';
import { useFinance } from '../context/FinanceContext';
import {
  ShoppingCart,
  Plus,
  AlertTriangle,
  CheckCircle2,
  PackageCheck,
  Truck,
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

export const ProcurementView = () => {
  const {
    procurement,
    departments,
    locations,
    projects,
    budgets,
    userRole,
    addProcurement,
    approveProcurement,
    rejectProcurement,
    updateProcurementFulfillment
  } = useFinance();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    item: '',
    vendor: '',
    estimatedCost: '',
    department: departments[0] || 'Engineering',
    location: locations[0] || 'Islamabad',
    project: projects[0]?.name || ''
  });

  const deptBudgetObj = budgets.find(b => b.type === 'department' && b.name === formData.department);
  const deptBudgetLimit = deptBudgetObj ? deptBudgetObj.amount : 0;
  const currentCost = Number(formData.estimatedCost || 0);
  const isOverBudgetNotice = currentCost > 0 && deptBudgetLimit > 0 && currentCost > (deptBudgetLimit * 0.3);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.item || !formData.vendor || !formData.estimatedCost) {
      alert('Please fill in item name, vendor, and estimated cost.');
      return;
    }
    // Keep the form open (and the data typed in) if the server rejects it.
    const saved = await addProcurement({
      ...formData,
      estimatedCost: Number(formData.estimatedCost)
    });
    if (!saved) return;
    setIsModalOpen(false);
    setFormData({
      item: '',
      vendor: '',
      estimatedCost: '',
      department: departments[0],
      location: locations[0],
      project: projects[0]?.name || ''
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            Procurement & Purchase Requests
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-mono font-bold">
              Software & Equipment
            </span>
          </h2>
          <p className="text-xs text-slate-600 font-medium mt-1">
            Manage software licenses, subscriptions, tools, and hardware orders. CFO approval & fulfillment tracking.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ImportButton dataset="procurement" label="Purchase Requests" />
          <Button
          onClick={() => setIsModalOpen(true)}
          variant="primary"
          size="sm"
          icon={Plus}
        >
          Raise Purchase Request
        </Button>
        </div>
      </div>

      <TableContainer>
        <Table>
          <TableHead>
            <tr>
              <TableHeader>Request ID</TableHeader>
              <TableHeader>Item & Vendor</TableHeader>
              <TableHeader>Estimated Cost</TableHeader>
              <TableHeader>Dept & Location</TableHeader>
              <TableHeader>Linked Project</TableHeader>
              <TableHeader>CFO Approval</TableHeader>
              <TableHeader>Fulfillment State</TableHeader>
              <TableHeader>Actions</TableHeader>
            </tr>
          </TableHead>
          <TableBody>
            {procurement.length === 0 ? (
              <TableRow hover={false}>
                <TableCell colSpan={8} className="p-0">
                  <EmptyState
                    icon={ShoppingCart}
                    title="No procurement orders"
                    description="No purchase requests have been raised yet."
                  />
                </TableCell>
              </TableRow>
            ) : (
              procurement.map(prc => (
                <TableRow key={prc.id}>
                  <TableCell className="font-mono text-xs font-bold text-emerald-700">{prc.id}</TableCell>
                  <TableCell>
                    <div>
                      <p className="font-bold text-slate-900">{prc.item}</p>
                      <p className="text-xs text-emerald-700 font-mono font-semibold">{prc.vendor}</p>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-slate-900 text-base font-extrabold">
                    {formatPKR(prc.estimatedCost)}
                  </TableCell>
                  <TableCell>
                    <div className="text-xs text-slate-700 font-medium">
                      <p className="font-bold">{prc.department}</p>
                      <p className="text-[10px] text-slate-500">{prc.location}</p>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-emerald-800 font-bold">
                    {prc.project || 'General'}
                  </TableCell>
                  <TableCell>
                    <Badge variant={prc.cfoApproval} dot>
                      {prc.cfoApproval}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={prc.fulfillmentStatus} dot>
                      {prc.fulfillmentStatus}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {prc.status === 'Pending Approval' && ['cfo', 'admin'].includes(userRole) && (
                        <>
                          <Button
                            size="xs"
                            variant="primary"
                            onClick={() => approveProcurement(prc.id)}
                          >
                            Approve Request
                          </Button>
                          <Button
                            size="xs"
                            variant="danger"
                            onClick={() => rejectProcurement(prc.id)}
                          >
                            Reject
                          </Button>
                        </>
                      )}

                      {['manager', 'cfo', 'admin'].includes(userRole) && prc.cfoApproval === 'Approved' && prc.fulfillmentStatus === 'Pending' && (
                        <Button
                          size="xs"
                          variant="success"
                          onClick={() => updateProcurementFulfillment(prc.id, 'Ordered')}
                        >
                          Mark Ordered
                        </Button>
                      )}

                      {['manager', 'cfo', 'admin'].includes(userRole) && prc.fulfillmentStatus === 'Ordered' && (
                        <Button
                          size="xs"
                          variant="secondary"
                          onClick={() => updateProcurementFulfillment(prc.id, 'Delivered')}
                        >
                          Confirm Delivered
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

      {/* New Purchase Request Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Raise Purchase Request (Software / Equipment)"
        description="Submit a procurement requisition for company software or hardware."
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Item / Tool Name"
              type="text"
              placeholder="e.g. AWS Enterprise Support Tier 1-Year"
              value={formData.item}
              onChange={(e) => setFormData({ ...formData, item: e.target.value })}
              required
            />

            <Input
              label="Vendor Name"
              type="text"
              placeholder="e.g. Amazon Web Services Inc."
              value={formData.vendor}
              onChange={(e) => setFormData({ ...formData, vendor: e.target.value })}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Estimated Cost (PKR)"
              type="number"
              prefix="Rs"
              placeholder="e.g. 500000"
              value={formData.estimatedCost}
              onChange={(e) => setFormData({ ...formData, estimatedCost: e.target.value })}
              required
            />

            <Select
              label="Department"
              required
              value={formData.department}
              onChange={(e) => setFormData({ ...formData, department: e.target.value })}
            >
              {departments.map(d => <option key={d} value={d}>{d}</option>)}
            </Select>
          </div>

          {isOverBudgetNotice && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2.5 font-medium">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Notice: Real-time budget check indicates this request represents a substantial budget allocation for {formData.department}.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Location"
              required
              value={formData.location}
              onChange={(e) => setFormData({ ...formData, location: e.target.value })}
            >
              {locations.map(l => <option key={l} value={l}>{l}</option>)}
            </Select>

            <Select
              label="Associated Project"
              value={formData.project}
              onChange={(e) => setFormData({ ...formData, project: e.target.value })}
            >
              <option value="">General Procurement</option>
              {projects.map(p => <option key={p.id} value={p.name}>{p.name}</option>)}
            </Select>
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
              Submit Purchase Request
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default ProcurementView;
