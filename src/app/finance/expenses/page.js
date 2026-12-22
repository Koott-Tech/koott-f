'use client';

import { useState, useEffect, useRef } from 'react';
import { RiAddLine, RiCloseLine, RiMore2Fill, RiReceiptLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { useRouter } from 'next/navigation';
import { Check, Edit, Trash2, Eye } from 'lucide-react';
import { financeApi } from '@/lib/api/staff';
import LoadError from '@/components/finance/LoadError';
import { loadAllPages } from '@/lib/loadAllPages';
import RazorpaySettlementPanel from '@/components/finance/RazorpaySettlement';
import { PeriodFilter, periodValue, periodLabel } from '@/components/finance/statementUi';
import { useAuth } from '@/contexts/AuthContext';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/admin/kit/RowMenu';
import { CARD, FIELD, FinancePage, LABEL, PageSpinner, Pill, TABLE, TEXTAREA, TableScroll } from '@/components/finance/financeUi';
import { Tabs, TabList, Tab } from '@/components/board/base/tabs/tabs';
import { EmptyState } from '@/components/admin/kit';

export default function FinanceExpenses() {
  const { user, isAuthenticated, hasRole, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const [expenses, setExpenses] = useState([]);
  const everLoaded = useRef(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [categoriesError, setCategoriesError] = useState('');
  const loadSeq = useRef(0);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletingExpenseId, setDeletingExpenseId] = useState(null);
  const [showViewModal, setShowViewModal] = useState(false);
  const [viewingExpense, setViewingExpense] = useState(null);
  const [approvingExpenseId, setApprovingExpenseId] = useState(null);
  const [categories, setCategories] = useState([]);
  const [activeTab, setActiveTab] = useState('subscription'); // 'subscription' or 'additional'
  // Old months stay in the database; pick an earlier period to see them.
  const [period, setPeriod] = useState(() => periodValue('this_month'));
  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    category: '',
    custom_category: '',
    description: '',
    amount: '',
    payment_method: 'bank_transfer',
    reference_number: '',
    notes: '',
    expense_type: 'subscription'
  });
  const [showCustomCategory, setShowCustomCategory] = useState(false);

  useEffect(() => {
    if (!authLoading) {
      if (!isAuthenticated()) {
        router.push('/');
        return;
      }
      
      if (!hasRole('finance') && !hasRole('admin') && !hasRole('superadmin')) {
        router.push('/');
        return;
      }
      
      loadExpenses();
      loadCategories();
    }
  }, [authLoading, isAuthenticated, hasRole, router]);

  const loadExpenses = async () => {
    loadSeq.current += 1;
    const seq = loadSeq.current;
    try {
      setIsLoading(true);
      setError(null);

      const range = period.from ? { dateFrom: period.from, dateTo: period.to } : {};
      // Every page: the total beside the period is added up from these rows.
      const rows = await loadAllPages((page, limit) => financeApi.getExpenses({ expenseType: activeTab, ...range, page, limit }), { rowsOf: (data) => data.expenses || [], limit: 1000 });
      if (loadSeq.current === seq) setExpenses(rows);
    } catch (err) {
      if (loadSeq.current !== seq) return;
      setExpenses([]);
      setError(`Failed to load expenses: ${err?.message || 'please try again.'}`);
    } finally {
      if (loadSeq.current === seq) setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading && (isAuthenticated() && (hasRole('finance') || hasRole('admin') || hasRole('superadmin')))) {
      loadExpenses();
    }
  }, [activeTab, period]);

  const loadCategories = async () => {
    try {
      setCategoriesError('');
      const response = await financeApi.getExpenseCategories();
      setCategories(response.data?.categories || []);
    } catch {
      setCategoriesError('The expense categories could not be loaded.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      // Prepare data - use custom_category if "Other" is selected
      const submitData = {
        ...formData,
        category: showCustomCategory ? '' : formData.category,
        custom_category: showCustomCategory ? formData.custom_category : ''
      };
      const response = await financeApi.createExpense(submitData);
      if (response.success) {
        setShowAddModal(false);
        setShowCustomCategory(false);
        setFormData({
          date: new Date().toISOString().split('T')[0],
          category: '',
          custom_category: '',
          description: '',
          amount: '',
          payment_method: 'bank_transfer',
          reference_number: '',
          notes: '',
          expense_type: activeTab
        });
        loadExpenses();
      } else {
        alert(response.message || 'Failed to create expense');
      }
    } catch (err) {
      console.error('Failed to create expense:', err);
      alert('Failed to create expense. Please try again.');
    }
  };

  const handleApprove = async (expenseId) => {
    try {
      setApprovingExpenseId(expenseId);
      const response = await financeApi.approveExpense(expenseId);
      if (response.success) {
        // Optimistically update the expense in the list without full reload
        setExpenses(prevExpenses => 
          prevExpenses.map(exp => 
            exp.id === expenseId 
              ? { ...exp, status: 'approved', approval_status: 'approved' }
              : exp
          )
        );
      } else {
        alert(response.message || 'Failed to approve expense');
      }
    } catch (err) {
      console.error('Failed to approve expense:', err);
      alert('Failed to approve expense. Please try again.');
    } finally {
      setApprovingExpenseId(null);
    }
  };

  const handleEdit = (expense) => {
    setEditingExpense(expense);
    const hasCustomCategory = expense.custom_category && expense.custom_category.trim();
    setShowCustomCategory(hasCustomCategory);
    setFormData({
      date: expense.date ? new Date(expense.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
      category: hasCustomCategory ? 'other' : (expense.category || ''),
      custom_category: expense.custom_category || '',
      description: expense.description || '',
      amount: expense.amount || '',
      payment_method: expense.payment_method || 'bank_transfer',
      reference_number: expense.reference_number || '',
      notes: expense.notes || '',
      expense_type: expense.expense_type || 'additional'
    });
    setShowEditModal(true);
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    try {
      // Prepare data - use custom_category if "Other" is selected
      const submitData = {
        ...formData,
        category: showCustomCategory ? '' : formData.category,
        custom_category: showCustomCategory ? formData.custom_category : ''
      };
      const response = await financeApi.updateExpense(editingExpense.id, submitData);
      if (response.success) {
        setShowEditModal(false);
        setEditingExpense(null);
        setShowCustomCategory(false);
        setFormData({
          date: new Date().toISOString().split('T')[0],
          category: '',
          custom_category: '',
          description: '',
          amount: '',
          payment_method: 'bank_transfer',
          reference_number: '',
          notes: '',
          expense_type: activeTab
        });
        loadExpenses();
      } else {
        alert(response.message || 'Failed to update expense');
      }
    } catch (err) {
      console.error('Failed to update expense:', err);
      alert(err?.message || 'Failed to update expense. Please try again.');
    }
  };

  const handleDeleteClick = (expenseId) => {
    setDeletingExpenseId(expenseId);
    setShowDeleteConfirm(true);
  };

  const handleView = (expense) => {
    setViewingExpense(expense);
    setShowViewModal(true);
  };

  const handleDeleteConfirm = async () => {
    try {
      const response = await financeApi.deleteExpense(deletingExpenseId);
      if (response.success) {
        setShowDeleteConfirm(false);
        setDeletingExpenseId(null);
        loadExpenses();
      } else {
        alert(response.message || 'Failed to delete expense');
      }
    } catch (err) {
      console.error('Failed to delete expense:', err);
      alert(err?.message || 'Failed to delete expense. Please try again.');
    }
  };

  // Full-page spinner only for the first load; filter / tab changes keep the page on screen.
  if (!isLoading) everLoaded.current = true;
  if (authLoading || (isLoading && !everLoaded.current)) {
    return (
      <FinancePage title="Expenses">
        <PageSpinner />
      </FinancePage>
    );
  }

  return (
    <FinancePage
      maxWidth="max-w-7xl"
      title="Expense Management"
      actions={
        <Button size="small" leadingIcon={RiAddLine} onClick={() => setShowAddModal(true)}>
          Add Expense
        </Button>
      }
    >
        {/* Razorpay payouts: collected − received = Razorpay fee, saved as an expense */}
        <RazorpaySettlementPanel onSaved={() => { if (activeTab === 'additional') loadExpenses(); else setActiveTab('additional'); }} />

        {categoriesError && <LoadError message={categoriesError} onRetry={loadCategories} />}
        {error ? (
          <LoadError message={error} onRetry={loadExpenses} />
        ) : (
          <>
            {/* Period: earlier months are kept, pick one to see them */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <PeriodFilter value={period} onChange={setPeriod} />
              <p className="text-body-regular text-text-secondary">
                {periodLabel(period)} · {isLoading ? '…' : <>{expenses.length} {activeTab === 'subscription' ? 'subscription' : 'additional'} expense{expenses.length === 1 ? '' : 's'} · ₹{Math.round(expenses.reduce((s, e) => s + (parseFloat(e.total_amount || e.amount) || 0), 0)).toLocaleString('en-IN')}</>}
              </p>
            </div>

            {/* Tabs */}
            <Tabs selectedKey={activeTab} onSelectionChange={(k) => setActiveTab(String(k))}>
              <TabList aria-label="Expense type" className="overflow-x-auto">
                <Tab id="subscription">Subscription</Tab>
                <Tab id="additional">Additional</Tab>
              </TabList>
            </Tabs>

            <div className={`${CARD} overflow-hidden`}>
            <TableScroll>
                <table className={TABLE}>
                <thead>
                  <tr>
                      <th className="text-left">Date</th>
                      <th className="text-left">Category</th>
                      <th className="text-left hidden sm:table-cell">Description</th>
                      <th className="text-left">Amount</th>
                      <th className="text-left">Status</th>
                      <th className="text-center!">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.length > 0 ? (
                    expenses.map((expense) => (
                      <tr key={expense.id} className="hover:bg-background-secondary-hover">
                          <td className="whitespace-nowrap text-text-primary">
                          {new Date(expense.date).toLocaleDateString('en-IN')}
                        </td>
                          <td className="whitespace-nowrap text-text-primary">
                          {expense.display_category || expense.custom_category || expense.category}
                          {expense.expense_type === 'subscription' && expense.history && expense.history.length > 1 && (
                            <span className="ml-2 text-caption-1-regular text-text-secondary" title={`History: ${expense.history.length} months`}>
                              ({expense.history.length} months)
                            </span>
                          )}
                        </td>
                          <td className="text-text-primary hidden sm:table-cell">
                          {expense.description}
                        </td>
                          <td className="whitespace-nowrap font-semibold text-text-primary">
                          ₹{(expense.amount || 0).toLocaleString('en-IN')}
                        </td>
                          <td className="whitespace-nowrap">
                          {approvingExpenseId === expense.id ? (
                            <Pill tone="blue">Approving...</Pill>
                          ) : (
                            <Pill className="capitalize" tone={
                              (expense.status === 'approved' || expense.approval_status === 'approved') ? 'green' :
                              (expense.status === 'pending' || expense.approval_status === 'pending') ? 'amber' :
                              'gray'
                            }>
                              {expense.status || expense.approval_status || 'Pending'}
                            </Pill>
                          )}
                        </td>
                          <td className="whitespace-nowrap text-center">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="small" iconOnly leadingIcon={RiMore2Fill} aria-label="More actions" />
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-48">
                                <DropdownMenuItem onClick={() => handleView(expense)} className="cursor-pointer">
                                  <Eye className="h-4 w-4 mr-2" />
                                  View Details
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onClick={() => handleEdit(expense)} className="cursor-pointer">
                                  <Edit className="h-4 w-4 mr-2" />
                                  Edit
                                </DropdownMenuItem>
                                {(expense.status === 'pending' || expense.approval_status === 'pending') && (
                                  <>
                                    <DropdownMenuItem 
                                      onClick={() => handleApprove(expense.id)} 
                                      className="cursor-pointer text-accent-700"
                                      disabled={approvingExpenseId === expense.id}
                                    >
                                      {approvingExpenseId === expense.id ? (
                                        <>
                                          <div className="h-4 w-4 mr-2 border-2 border-accent-600 border-t-transparent rounded-full animate-spin" />
                                          Approving...
                                        </>
                                      ) : (
                                        <>
                                          <Check className="h-4 w-4 mr-2" />
                                          Approve
                                        </>
                                      )}
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                  </>
                                )}
                                <DropdownMenuItem 
                                  onClick={() => handleDeleteClick(expense.id)} 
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
                  ) : (
                    <tr>
                      <td colSpan="6">
                        <EmptyState icon={RiReceiptLine} message="No expenses in this period. Add one, or pick an earlier period." />
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
          </TableScroll>
          </div>
          </>
        )}

        {/* Add Expense Modal */}
        {showAddModal && (
          <div className="fixed inset-0 bg-neutral-950/50 flex items-center justify-center z-50 p-4">
            <div className="bg-background-full rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <div className="p-6 border-b border-separator-border">
                <div className="flex items-center justify-between">
                  <h2 className="text-headline-semibold text-text-primary">Add New Expense</h2>
                  <Button variant="ghost" size="small" iconOnly leadingIcon={RiCloseLine} aria-label="Close"
                    onClick={() => setShowAddModal(false)} />
                </div>
              </div>
              <form onSubmit={handleSubmit} className="p-6 space-y-4">
                <div>
                  <label className={`block mb-2 ${LABEL}`}>Date</label>
                  <input
                    type="date"
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    required
                    className={`${FIELD} w-full`}
                  />
                </div>
                <div>
                  <label className={`block mb-2 ${LABEL}`}>Category</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    required
                    className={`${FIELD} w-full`}
                  >
                    <option value="">Select category</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.name}>{cat.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={`block mb-2 ${LABEL}`}>Description</label>
                  <input
                    type="text"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    required
                    className={`${FIELD} w-full`}
                  />
                </div>
                <div>
                  <label className={`block mb-2 ${LABEL}`}>Amount</label>
                  <input
                    type="number"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    required
                    min="0"
                    step="0.01"
                    className={`${FIELD} w-full`}
                  />
                </div>
                <div>
                  <label className={`block mb-2 ${LABEL}`}>Payment Method</label>
                  <select
                    value={formData.payment_method}
                    onChange={(e) => setFormData({ ...formData, payment_method: e.target.value })}
                    className={`${FIELD} w-full`}
                  >
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="cash">Cash</option>
                    <option value="cheque">Cheque</option>
                    <option value="upi">UPI</option>
                    <option value="card">Card</option>
                    <option value="razorpay">Razorpay (deducted from payout)</option>
                  </select>
                </div>
                <div>
                  <label className={`block mb-2 ${LABEL}`}>Reference Number</label>
                  <input
                    type="text"
                    value={formData.reference_number}
                    onChange={(e) => setFormData({ ...formData, reference_number: e.target.value })}
                    className={`${FIELD} w-full`}
                  />
                </div>
                <div>
                  <label className={`block mb-2 ${LABEL}`}>Notes</label>
                  <textarea
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    rows={3}
                    className={`${TEXTAREA} w-full`}
                  />
                </div>
                <div className="flex gap-4 pt-4">
                  <Button className="flex-1"
                    type="submit">
                    Add Expense
                  </Button>
                  <Button variant="secondary" className="flex-1"
                    type="button"
                    onClick={() => setShowAddModal(false)}>
                    Cancel
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Edit Expense Modal */}
        {showEditModal && editingExpense && (
          <div className="fixed inset-0 bg-neutral-950/50 flex items-center justify-center z-50 p-4">
            <div className="bg-background-full rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <div className="p-6 border-b border-separator-border">
                <div className="flex items-center justify-between">
                  <h2 className="text-headline-semibold text-text-primary">Edit Expense</h2>
                  <Button variant="ghost" size="small" iconOnly leadingIcon={RiCloseLine} aria-label="Close"
                    onClick={() => {
                      setShowEditModal(false);
                      setEditingExpense(null);
                      setFormData({
                        date: new Date().toISOString().split('T')[0],
                        category: '',
                        description: '',
                        amount: '',
                        payment_method: 'bank_transfer',
                        reference_number: '',
                        notes: ''
                      });
                    }} />
                </div>
              </div>
              <form onSubmit={handleUpdate} className="p-6 space-y-4">
                <div>
                  <label className={`block mb-2 ${LABEL}`}>Date</label>
                  <input
                    type="date"
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    required
                    className={`${FIELD} w-full`}
                  />
                </div>
                <div>
                  <label className={`block mb-2 ${LABEL}`}>Expense Type</label>
                  <select
                    value={formData.expense_type}
                    onChange={(e) => setFormData({ ...formData, expense_type: e.target.value })}
                    required
                    className={`${FIELD} w-full`}
                  >
                    <option value="subscription">Subscription (Monthly Recurring)</option>
                    <option value="additional">Additional (One-time Investment)</option>
                  </select>
                </div>
                <div>
                  <label className={`block mb-2 ${LABEL}`}>Category</label>
                  <select
                    value={formData.category}
                    onChange={(e) => {
                      const isOther = e.target.value === 'other';
                      setShowCustomCategory(isOther);
                      setFormData({ 
                        ...formData, 
                        category: isOther ? '' : e.target.value,
                        custom_category: isOther ? formData.custom_category : ''
                      });
                    }}
                    required
                    className={`${FIELD} w-full`}
                  >
                    <option value="">Select category</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.name}>{cat.name}</option>
                    ))}
                    <option value="other">Other</option>
                  </select>
                  {showCustomCategory && (
                    <input
                      type="text"
                      value={formData.custom_category}
                      onChange={(e) => setFormData({ ...formData, custom_category: e.target.value })}
                      placeholder="Enter custom category name"
                      required
                      className={`${FIELD} w-full mt-2`}
                    />
                  )}
                </div>
                <div>
                  <label className={`block mb-2 ${LABEL}`}>Description</label>
                  <input
                    type="text"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    required
                    className={`${FIELD} w-full`}
                  />
                </div>
                <div>
                  <label className={`block mb-2 ${LABEL}`}>Amount</label>
                  <input
                    type="number"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    required
                    min="0"
                    step="0.01"
                    className={`${FIELD} w-full`}
                  />
                </div>
                <div>
                  <label className={`block mb-2 ${LABEL}`}>Payment Method</label>
                  <select
                    value={formData.payment_method}
                    onChange={(e) => setFormData({ ...formData, payment_method: e.target.value })}
                    className={`${FIELD} w-full`}
                  >
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="cash">Cash</option>
                    <option value="cheque">Cheque</option>
                    <option value="upi">UPI</option>
                    <option value="card">Card</option>
                    <option value="razorpay">Razorpay (deducted from payout)</option>
                  </select>
                </div>
                <div>
                  <label className={`block mb-2 ${LABEL}`}>Reference Number</label>
                  <input
                    type="text"
                    value={formData.reference_number}
                    onChange={(e) => setFormData({ ...formData, reference_number: e.target.value })}
                    className={`${FIELD} w-full`}
                  />
                </div>
                <div>
                  <label className={`block mb-2 ${LABEL}`}>Notes</label>
                  <textarea
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    rows={3}
                    className={`${TEXTAREA} w-full`}
                  />
                </div>
                <div className="flex gap-4 pt-4">
                  <Button className="flex-1"
                    type="submit">
                    Update Expense
                  </Button>
                  <Button variant="secondary" className="flex-1"
                    type="button"
                    onClick={() => {
                      setShowEditModal(false);
                      setEditingExpense(null);
                      setFormData({
                        date: new Date().toISOString().split('T')[0],
                        category: '',
                        description: '',
                        amount: '',
                        payment_method: 'bank_transfer',
                        reference_number: '',
                        notes: ''
                      });
                    }}>
                    Cancel
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {showDeleteConfirm && (
          <div className="fixed inset-0 bg-neutral-950/50 flex items-center justify-center z-50 p-4">
            <div className="bg-background-full rounded-xl shadow-xl max-w-md w-full">
              <div className="p-6">
                <h2 className="mb-4 text-headline-semibold text-text-primary">Delete Expense</h2>
                <p className="text-text-secondary mb-6">Are you sure you want to delete this expense? This action cannot be undone.</p>
                <div className="flex gap-4">
                  <Button variant="danger" className="flex-1"
                    onClick={handleDeleteConfirm}>
                    Delete
                  </Button>
                  <Button variant="secondary" className="flex-1"
                    onClick={() => {
                      setShowDeleteConfirm(false);
                      setDeletingExpenseId(null);
                    }}>
                    Cancel
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* View Expense Details Modal */}
        {showViewModal && viewingExpense && (
          <div className="fixed inset-0 bg-neutral-950/50 flex items-center justify-center z-50 p-4">
            <div className="bg-background-full rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <div className="p-6 border-b border-separator-border">
                <div className="flex items-center justify-between">
                  <h2 className="text-headline-semibold text-text-primary">Expense Details</h2>
                  <Button variant="ghost" size="small" iconOnly leadingIcon={RiCloseLine} aria-label="Close"
                    onClick={() => {
                      setShowViewModal(false);
                      setViewingExpense(null);
                    }} />
                </div>
              </div>
              <div className="p-6 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className={`block mb-1 ${LABEL}`}>Date</label>
                    <p className="text-body-regular text-text-primary">
                      {new Date(viewingExpense.date).toLocaleDateString('en-IN', { 
                        year: 'numeric', 
                        month: 'long', 
                        day: 'numeric' 
                      })}
                    </p>
                  </div>
                  <div>
                    <label className={`block mb-1 ${LABEL}`}>Expense Type</label>
                    <p className="text-body-regular text-text-primary capitalize">
                      {viewingExpense.expense_type === 'subscription' ? 'Subscription (Monthly Recurring)' : 'Additional (One-time Investment)'}
                    </p>
                  </div>
                  <div>
                    <label className={`block mb-1 ${LABEL}`}>Category</label>
                    <p className="text-body-regular text-text-primary">
                      {viewingExpense.display_category || viewingExpense.custom_category || viewingExpense.category}
                    </p>
                  </div>
                  <div>
                    <label className={`block mb-1 ${LABEL}`}>Status</label>
                    <span className={`inline-flex px-2 py-1 text-caption-1-regular font-medium rounded-full ${
                      (viewingExpense.status === 'approved' || viewingExpense.approval_status === 'approved') ? 'bg-accent-100 text-accent-700' :
                      (viewingExpense.status === 'pending' || viewingExpense.approval_status === 'pending') ? 'bg-status-yellow-background text-status-yellow-text' :
                      'bg-background-tertiary-default text-text-primary'
                    }`}>
                      {viewingExpense.status || viewingExpense.approval_status || 'Pending'}
                    </span>
                  </div>
                  <div>
                    <label className={`block mb-1 ${LABEL}`}>Amount</label>
                    <p className="text-body-regular font-semibold text-text-primary">
                      ₹{(viewingExpense.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                  </div>
                  <div>
                    <label className={`block mb-1 ${LABEL}`}>Total Amount</label>
                    <p className="text-body-regular font-semibold text-text-primary">
                      ₹{(viewingExpense.total_amount || viewingExpense.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                  </div>
                  <div>
                    <label className={`block mb-1 ${LABEL}`}>Payment Method</label>
                    <p className="text-body-regular text-text-primary capitalize">
                      {viewingExpense.payment_method ? viewingExpense.payment_method.replace('_', ' ') : 'N/A'}
                    </p>
                  </div>
                  {viewingExpense.vendor_supplier && (
                    <div>
                      <label className={`block mb-1 ${LABEL}`}>Vendor/Supplier</label>
                      <p className="text-body-regular text-text-primary">{viewingExpense.vendor_supplier}</p>
                    </div>
                  )}
                  {viewingExpense.reference_number && (
                    <div>
                      <label className={`block mb-1 ${LABEL}`}>Reference Number</label>
                      <p className="text-body-regular text-text-primary">{viewingExpense.reference_number}</p>
                    </div>
                  )}
                </div>
                {viewingExpense.description && (
                  <div>
                    <label className={`block mb-1 ${LABEL}`}>Description</label>
                    <p className="text-body-regular text-text-primary">{viewingExpense.description}</p>
                  </div>
                )}
                {viewingExpense.notes && (
                  <div>
                    <label className={`block mb-1 ${LABEL}`}>Notes</label>
                    <p className="text-body-regular text-text-primary whitespace-pre-wrap">{viewingExpense.notes}</p>
                  </div>
                )}
                {viewingExpense.expense_type === 'subscription' && viewingExpense.history && viewingExpense.history.length > 1 && (
                  <div>
                    <label className={`block mb-2 ${LABEL}`}>Subscription History</label>
                    <div className="bg-background-secondary-default rounded-lg p-4 max-h-60 overflow-y-auto">
                      <div className="space-y-2">
                        {viewingExpense.history.map((hist, idx) => (
                          <div key={hist.id || idx} className="flex items-center justify-between py-2 border-b border-separator-border last:border-0">
                            <div>
                              <p className="text-body-regular font-medium text-text-primary">
                                {new Date(hist.date).toLocaleDateString('en-IN', { 
                                  year: 'numeric', 
                                  month: 'long', 
                                  day: 'numeric' 
                                })}
                              </p>
                              {hist.description && (
                                <p className="text-caption-1-regular text-text-secondary mt-1">{hist.description}</p>
                              )}
                            </div>
                            <p className="text-body-regular font-semibold text-text-primary">
                              ₹{(hist.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
                <div className="flex justify-end pt-4">
                  <Button
                    onClick={() => {
                      setShowViewModal(false);
                      setViewingExpense(null);
                    }}>
                    Close
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
    </FinancePage>
  );
}

