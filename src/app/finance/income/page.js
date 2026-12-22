'use client';

import { useState, useEffect, useRef } from 'react';
import { RiAddLine, RiMoneyRupeeCircleLine, RiCloseLine, RiMore2Fill } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { Plus, Edit, Trash2, Loader2, AlertTriangle } from 'lucide-react';
import { financeApi } from '@/lib/api/staff';
import LoadError from '@/components/finance/LoadError';
import { loadAllPages } from '@/lib/loadAllPages';
import { useNotification } from '@/contexts/NotificationContext';
import { PeriodFilter, periodValue, periodLabel } from '@/components/finance/statementUi';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/admin/kit/RowMenu';
import { EmptyState, StatCard } from '@/components/admin/kit';
import { CARD, FIELD, FinancePage, LABEL, PageSpinner, TABLE, TEXTAREA, TableScroll } from '@/components/finance/financeUi';

export default function FinanceIncome() {
  const { showError, showSuccess } = useNotification();
  const [income, setIncome] = useState([]);
  // Old months stay in the database; pick an earlier period to see them.
  const [period, setPeriod] = useState(() => periodValue('this_month'));
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [sourcesError, setSourcesError] = useState('');
  const loadSeq = useRef(0);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingIncome, setEditingIncome] = useState(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletingIncome, setDeletingIncome] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [sources, setSources] = useState([]);
  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    income_source: '',
    description: '',
    amount: '',
    payment_method: 'bank_transfer',
    reference_number: '',
    notes: ''
  });

  const defaultFormData = {
    date: new Date().toISOString().split('T')[0],
    income_source: '',
    description: '',
    amount: '',
    payment_method: 'bank_transfer',
    reference_number: '',
    notes: ''
  };

  useEffect(() => {
    loadSources();
  }, []);
  useEffect(() => {
    loadIncome();
  }, [period]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadIncome = async () => {
    loadSeq.current += 1;
    const seq = loadSeq.current;
    try {
      setIsLoading(true);
      setLoadError('');
      const range = period.from ? { dateFrom: period.from, dateTo: period.to } : {};
      // Every page: the total below is added up from these rows.
      const rows = await loadAllPages((page, limit) => financeApi.getIncome({ ...range, page, limit }), { rowsOf: (data) => data.income || [], limit: 1000 });
      if (loadSeq.current === seq) setIncome(rows);
    } catch (err) {
      if (loadSeq.current !== seq) return;
      setIncome([]);
      setLoadError(`Failed to load income: ${err?.message || 'please try again.'}`);
    } finally {
      if (loadSeq.current === seq) setIsLoading(false);
    }
  };

  const loadSources = async () => {
    try {
      setSourcesError('');
      const response = await financeApi.getIncomeSources();
      setSources(response.data?.sources || []);
    } catch {
      setSourcesError('The income sources could not be loaded, so an entry cannot be added yet.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const response = await financeApi.createIncome(formData);
      if (response.success) {
        setShowAddModal(false);
        setFormData(defaultFormData);
        loadIncome();
        showSuccess('Income entry added successfully', 'Success');
      } else {
        showError(response.message || 'Failed to create income entry', 'Error');
      }
    } catch (err) {
      console.error('Failed to create income:', err);
      showError('Failed to create income entry', 'Error');
    }
  };

  const handleEdit = (item) => {
    setEditingIncome(item);
    setFormData({
      date: item.date ? new Date(item.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
      income_source: item.income_source || '',
      description: item.description || '',
      amount: item.amount || '',
      payment_method: item.payment_method || 'bank_transfer',
      reference_number: item.reference_number || '',
      notes: item.notes || ''
    });
    setShowEditModal(true);
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    try {
      const response = await financeApi.updateIncome(editingIncome.id, formData);
      if (response.success) {
        setShowEditModal(false);
        setEditingIncome(null);
        setFormData(defaultFormData);
        loadIncome();
        showSuccess('Income entry updated successfully', 'Success');
      } else {
        showError(response.message || 'Failed to update income entry', 'Error');
      }
    } catch (err) {
      console.error('Failed to update income:', err);
      showError('Failed to update income entry', 'Error');
    }
  };

  const handleDeleteClick = (item) => {
    setDeletingIncome(item);
    setShowDeleteConfirm(true);
  };

  const handleDeleteConfirm = async () => {
    if (!deletingIncome) return;
    setIsDeleting(true);
    try {
      const response = await financeApi.deleteIncome(deletingIncome.id);
      if (response.success) {
        setShowDeleteConfirm(false);
        setDeletingIncome(null);
        loadIncome();
        showSuccess('Income entry deleted successfully', 'Success');
      } else {
        showError(response.message || 'Failed to delete income entry', 'Error');
      }
    } catch (err) {
      console.error('Failed to delete income:', err);
      showError('Failed to delete income entry', 'Error');
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading && income.length === 0) {
    return (
      <FinancePage title="Income">
        <PageSpinner />
      </FinancePage>
    );
  }

  const totalIncome = income.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0);

  return (
    <FinancePage
      maxWidth="max-w-7xl"
      title="Income"
      description="Money that came in outside session fees. It counts as other income in the P&L."
      actions={
        <>
          <PeriodFilter value={period} onChange={setPeriod} />
          <Button leadingIcon={RiAddLine} size="small"
            onClick={() => setShowAddModal(true)}>
            Add Income
          </Button>
        </>
      }
    >
        {sourcesError && <LoadError message={sourcesError} onRetry={loadSources} />}
        {loadError ? <LoadError message={loadError} onRetry={loadIncome} /> : (
        <>
        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Total income" value={isLoading ? '…' : `₹${totalIncome.toLocaleString('en-IN')}`} hint={isLoading ? periodLabel(period) : `${periodLabel(period)} · ${income.length} entr${income.length === 1 ? 'y' : 'ies'}`} />
        </div>

        {/* Table */}
        <div className={`${CARD} overflow-hidden`}>
          <TableScroll>
            <table className={TABLE}>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Source</th>
                  <th>Description</th>
                  <th>Amount</th>
                  <th>Payment Method</th>
                  <th className="text-center!"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan={6}>
                      <PageSpinner label="Loading income" className="py-10" />
                    </td>
                  </tr>
                ) : income.length === 0 ? (
                  <tr>
                    <td colSpan={6}>
                      <EmptyState icon={RiMoneyRupeeCircleLine} message="No income entries in this period. Add one, or pick an earlier period." />
                    </td>
                  </tr>
                ) : (
                  income.map((item) => (
                    <tr key={item.id} className="hover:bg-background-secondary-hover">
                      <td className="whitespace-nowrap text-text-primary">
                        {new Date(item.date).toLocaleDateString('en-IN')}
                      </td>
                      <td className="whitespace-nowrap text-text-primary">
                        {item.income_source}
                      </td>
                      <td className="text-text-secondary">
                        {item.description}
                      </td>
                      <td className="whitespace-nowrap font-semibold text-text-primary">
                        ₹{(item.amount || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="whitespace-nowrap text-text-secondary capitalize">
                        {item.payment_method?.replace('_', ' ') || 'N/A'}
                      </td>
                      <td className="whitespace-nowrap text-center">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="small" iconOnly leadingIcon={RiMore2Fill} aria-label="More actions" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuItem onClick={() => handleEdit(item)} className="cursor-pointer">
                              <Edit className="h-4 w-4 mr-2" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem 
                              onClick={() => handleDeleteClick(item)} 
                              className="cursor-pointer text-text-destructive"
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </TableScroll>
        </div>
        </>
        )}

        {/* Add Income Modal */}
        {showAddModal && (
          <div className="fixed inset-0 bg-neutral-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-background-full rounded-2xl shadow-2xl max-w-lg w-full max-h-[95vh] overflow-hidden flex flex-col border border-separator-border/80">
              <div className="flex items-center justify-between px-6 py-4 border-b border-separator-border bg-background-secondary-default/50">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-accent-100 flex items-center justify-center">
                    <Plus className="h-5 w-5 text-accent-700" />
                  </div>
                  <div className="text-body-regular font-semibold text-text-primary tracking-tight">Add New Income</div>
                </div>
                <Button variant="ghost" size="small" iconOnly leadingIcon={RiCloseLine} aria-label="Close" onClick={() => setShowAddModal(false)} />
              </div>
              <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
                <div>
                  <label className={`block mb-1.5 ${LABEL}`}>Date</label>
                  <input type="date" value={formData.date} onChange={(e) => setFormData({ ...formData, date: e.target.value })} required className={`${FIELD} w-full`} />
                </div>
                <div>
                  <label className={`block mb-1.5 ${LABEL}`}>Income Source</label>
                  <select value={formData.income_source} onChange={(e) => setFormData({ ...formData, income_source: e.target.value })} required className={`${FIELD} w-full`}>
                    <option value="">Select source</option>
                    {sources.map((source) => (<option key={source.id} value={source.name}>{source.name}</option>))}
                  </select>
                </div>
                <div>
                  <label className={`block mb-1.5 ${LABEL}`}>Description</label>
                  <input type="text" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} required className={`${FIELD} w-full`} />
                </div>
                <div>
                  <label className={`block mb-1.5 ${LABEL}`}>Amount</label>
                  <input type="number" value={formData.amount} onChange={(e) => setFormData({ ...formData, amount: e.target.value })} required min="0" step="0.01" className={`${FIELD} w-full`} />
                </div>
                <div>
                  <label className={`block mb-1.5 ${LABEL}`}>Payment Method</label>
                  <select value={formData.payment_method} onChange={(e) => setFormData({ ...formData, payment_method: e.target.value })} className={`${FIELD} w-full`}>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="cash">Cash</option>
                    <option value="cheque">Cheque</option>
                    <option value="upi">UPI</option>
                    <option value="card">Card</option>
                  </select>
                </div>
                <div>
                  <label className={`block mb-1.5 ${LABEL}`}>Reference Number</label>
                  <input type="text" value={formData.reference_number} onChange={(e) => setFormData({ ...formData, reference_number: e.target.value })} className={`${FIELD} w-full`} />
                </div>
                <div>
                  <label className={`block mb-1.5 ${LABEL}`}>Notes</label>
                  <textarea value={formData.notes} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} rows={3} className={`${TEXTAREA} w-full`} />
                </div>
                <div className="flex items-center justify-end gap-3 pt-2">
                  <Button variant="secondary" type="button" onClick={() => setShowAddModal(false)}>Cancel</Button>
                  <Button type="submit">Add Income</Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Edit Income Modal */}
        {showEditModal && editingIncome && (
          <div className="fixed inset-0 bg-neutral-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-background-full rounded-2xl shadow-2xl max-w-lg w-full max-h-[95vh] overflow-hidden flex flex-col border border-separator-border/80">
              <div className="flex items-center justify-between px-6 py-4 border-b border-separator-border bg-background-secondary-default/50">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-status-cyan-background flex items-center justify-center">
                    <Edit className="h-4 w-4 text-status-cyan-text" />
                  </div>
                  <div className="text-body-regular font-semibold text-text-primary tracking-tight">Edit Income Entry</div>
                </div>
                <Button variant="ghost" size="small" iconOnly leadingIcon={RiCloseLine} aria-label="Close" onClick={() => { setShowEditModal(false); setEditingIncome(null); setFormData(defaultFormData); }} />
              </div>
              <form onSubmit={handleUpdate} className="flex-1 overflow-y-auto p-6 space-y-4">
                <div>
                  <label className={`block mb-1.5 ${LABEL}`}>Date</label>
                  <input type="date" value={formData.date} onChange={(e) => setFormData({ ...formData, date: e.target.value })} required className={`${FIELD} w-full`} />
                </div>
                <div>
                  <label className={`block mb-1.5 ${LABEL}`}>Income Source</label>
                  <select value={formData.income_source} onChange={(e) => setFormData({ ...formData, income_source: e.target.value })} required className={`${FIELD} w-full`}>
                    <option value="">Select source</option>
                    {sources.map((source) => (<option key={source.id} value={source.name}>{source.name}</option>))}
                  </select>
                </div>
                <div>
                  <label className={`block mb-1.5 ${LABEL}`}>Description</label>
                  <input type="text" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} required className={`${FIELD} w-full`} />
                </div>
                <div>
                  <label className={`block mb-1.5 ${LABEL}`}>Amount</label>
                  <input type="number" value={formData.amount} onChange={(e) => setFormData({ ...formData, amount: e.target.value })} required min="0" step="0.01" className={`${FIELD} w-full`} />
                </div>
                <div>
                  <label className={`block mb-1.5 ${LABEL}`}>Payment Method</label>
                  <select value={formData.payment_method} onChange={(e) => setFormData({ ...formData, payment_method: e.target.value })} className={`${FIELD} w-full`}>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="cash">Cash</option>
                    <option value="cheque">Cheque</option>
                    <option value="upi">UPI</option>
                    <option value="card">Card</option>
                  </select>
                </div>
                <div>
                  <label className={`block mb-1.5 ${LABEL}`}>Reference Number</label>
                  <input type="text" value={formData.reference_number} onChange={(e) => setFormData({ ...formData, reference_number: e.target.value })} className={`${FIELD} w-full`} />
                </div>
                <div>
                  <label className={`block mb-1.5 ${LABEL}`}>Notes</label>
                  <textarea value={formData.notes} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} rows={3} className={`${TEXTAREA} w-full`} />
                </div>
                <div className="flex items-center justify-end gap-3 pt-2">
                  <Button variant="secondary" type="button" onClick={() => { setShowEditModal(false); setEditingIncome(null); setFormData(defaultFormData); }}>Cancel</Button>
                  <Button type="submit">Update Income</Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {showDeleteConfirm && deletingIncome && (
          <div className="fixed inset-0 bg-neutral-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-background-full rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-separator-border/80">
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-separator-border bg-background-secondary-default/50">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-status-rose-background flex items-center justify-center">
                    <AlertTriangle className="h-5 w-5 text-text-destructive" />
                  </div>
                  <div className="text-body-regular font-semibold text-text-primary tracking-tight">Delete Income Entry</div>
                </div>
                <Button variant="ghost" size="small" iconOnly leadingIcon={RiCloseLine} aria-label="Close"
                  onClick={() => { setShowDeleteConfirm(false); setDeletingIncome(null); }}
                  disabled={isDeleting} />
              </div>

              {/* Content */}
              <div className="px-6 py-5 space-y-4">
                <p className="text-body-regular text-text-secondary">
                  Are you sure you want to delete this income entry? This action cannot be undone.
                </p>

                <div className="rounded-xl border border-separator-border bg-background-secondary-default/30 p-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1">Source</p>
                      <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular text-text-primary">
                        {deletingIncome.income_source || '—'}
                      </div>
                    </div>
                    <div>
                      <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1">Amount</p>
                      <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular font-medium text-text-primary">
                        ₹{(deletingIncome.amount || 0).toLocaleString('en-IN')}
                      </div>
                    </div>
                    {deletingIncome.description && (
                      <div className="sm:col-span-2">
                        <p className="text-caption-1-regular font-medium text-text-secondary uppercase tracking-wide mb-1">Description</p>
                        <div className="bg-background-full border border-separator-border rounded-lg px-3 py-2 text-body-regular text-text-primary">
                          {deletingIncome.description}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-separator-border bg-background-secondary-default/30">
                <Button variant="secondary"
                  onClick={() => { setShowDeleteConfirm(false); setDeletingIncome(null); }}
                  disabled={isDeleting}>
                  Cancel
                </Button>
                <Button variant="danger"
                  onClick={handleDeleteConfirm}
                  disabled={isDeleting}>
                  {isDeleting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    <>
                      <Trash2 className="h-4 w-4" />
                      Delete
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        )}
    </FinancePage>
  );
}
