import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  Check,
  Eye,
  Plus,
  ReceiptIndianRupee,
  Settings2,
  Upload,
  X,
} from 'lucide-react';
import type { ExpenseCategory } from '../types';
import { useApp } from '../context/AppContext';
import { StatusBadge } from './StatusBadge';
import { formatDateShort, formatINR } from '../utils/format';

export const ExpenseView: React.FC = () => {
  const { state, currentUser, todayStr, submitExpense, reviewExpense, updateExpenseLimit } = useApp();
  if (!currentUser) return null;

  const isStaff = currentUser.role === 'staff';
  const isAdmin = currentUser.role === 'admin';
  const isManager = currentUser.role === 'manager';

  const [showSubmitForm, setShowSubmitForm] = useState(isStaff);
  const [showLimits, setShowLimits] = useState(false);
  const [receiptModal, setReceiptModal] = useState<{ src: string; title: string; subtitle: string } | null>(null);

  // Form state
  const [category, setCategory] = useState<ExpenseCategory>('Travel');
  const [amount, setAmount] = useState<string>('');
  const [date, setDate] = useState(todayStr);
  const [remarks, setRemarks] = useState('');
  const [receiptImage, setReceiptImage] = useState<string | undefined>(undefined);
  const [receiptName, setReceiptName] = useState<string | undefined>(undefined);

  const empMap = useMemo(() => new Map(state.employees.map((e) => [e.id, e])), [state.employees]);
  const limitMap = useMemo(
    () => new Map(state.expenseLimits.map((l) => [l.category, l.maxAmount])),
    [state.expenseLimits]
  );

  const scopedExpenses = useMemo(() => {
    return state.expenses.filter((ex) => {
      const emp = empMap.get(ex.employeeId);
      if (isStaff) return ex.employeeId === currentUser.id;
      if (isManager && emp) return emp.division === currentUser.division;
      return true;
    });
  }, [state.expenses, empMap, isStaff, isManager, currentUser]);

  const activeCategoryLimit = limitMap.get(category) ?? 0;
  const numericAmount = Number(amount) || 0;
  const exceedsLive = numericAmount > 0 && numericAmount > activeCategoryLimit;

  const handleReceiptChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setReceiptName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setReceiptImage(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (numericAmount <= 0 || !remarks.trim()) return;
    submitExpense({
      employeeId: currentUser.id,
      category,
      amount: numericAmount,
      date,
      remarks,
      receiptImage,
      receiptName,
    });
    setAmount('');
    setRemarks('');
    setReceiptImage(undefined);
    setReceiptName(undefined);
    if (!isStaff) setShowSubmitForm(false);
  };

  const totals = useMemo(() => {
    const pending = scopedExpenses.filter((e) => e.status === 'pending').reduce((s, e) => s + e.amount, 0);
    const approved = scopedExpenses.filter((e) => e.status === 'approved').reduce((s, e) => s + e.amount, 0);
    const reimbursed = scopedExpenses.filter((e) => e.status === 'reimbursed').reduce((s, e) => s + e.amount, 0);
    return { pending, approved, reimbursed };
  }, [scopedExpenses]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-extrabold text-[#111114]">Expense Requests &amp; Claims</h2>
          <p className="text-sm text-slate-500">
            Submit bill receipts, enforce category limits, and approve or reimburse claims.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isAdmin && (
            <button
              onClick={() => setShowLimits((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Settings2 className="h-4 w-4 text-blue-600" />
              Category Limits
            </button>
          )}
          <button
            onClick={() => setShowSubmitForm((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0d0d10] px-4 py-2.5 text-xs font-bold text-[#f0c040] hover:bg-[#1f1f26] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            {showSubmitForm ? 'Hide Form' : 'Submit Expense'}
          </button>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card-elevated p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Pending Review</div>
          <div className="mt-1 text-2xl font-extrabold text-amber-600">{formatINR(totals.pending)}</div>
        </div>
        <div className="card-elevated p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Approved (Unpaid)</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-700">{formatINR(totals.approved)}</div>
        </div>
        <div className="card-elevated p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Total Reimbursed</div>
          <div className="mt-1 text-2xl font-extrabold text-indigo-700">{formatINR(totals.reimbursed)}</div>
        </div>
      </div>

      {/* Admin Category Limits Config */}
      {isAdmin && showLimits && (
        <div className="card-elevated p-5">
          <h3 className="mb-3 text-sm font-bold text-[#111114]">Category-wise Max Amount Limits (Rs.)</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {state.expenseLimits.map((lim) => (
              <div key={lim.category} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <span className="text-xs font-bold text-slate-700">{lim.category}</span>
                <input
                  type="number"
                  min={0}
                  step={100}
                  defaultValue={lim.maxAmount}
                  onBlur={(e) => updateExpenseLimit(lim.category, Number(e.target.value) || 0)}
                  className="w-28 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-right text-xs font-bold text-slate-900 outline-none focus:border-blue-500"
                />
              </div>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-slate-400">Changes save automatically when you leave an input field.</p>
        </div>
      )}

      {/* Submit Expense Form */}
      {showSubmitForm && (
        <form onSubmit={handleSubmit} className="card-elevated p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <ReceiptIndianRupee className="h-4.5 w-4.5 text-emerald-600" />
            <h3 className="text-base font-bold text-[#111114]">Submit New Expense Claim</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white"
              >
                {state.expenseLimits.map((l) => (
                  <option key={l.category} value={l.category}>
                    {l.category} (Max {formatINR(l.maxAmount)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Amount (INR)</label>
              <input
                type="number"
                required
                min={1}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g. 950"
                className={`w-full rounded-xl border bg-slate-50 px-3 py-2.5 text-sm font-semibold outline-none focus:bg-white ${
                  exceedsLive ? 'border-rose-400 focus:border-rose-500' : 'border-slate-200 focus:border-blue-500'
                }`}
              />
              {exceedsLive && (
                <div className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-rose-600">
                  <AlertTriangle className="h-3.5 w-3.5" /> Exceeds {category} limit ({formatINR(activeCategoryLimit)}) — will be flagged
                </div>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Expense Date</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Remarks / Purpose</label>
              <textarea
                required
                rows={3}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Explain the business purpose of this expense..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Bill / Receipt Upload</label>
              <label className="flex h-[90px] cursor-pointer items-center justify-center gap-3 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 hover:border-blue-400 hover:bg-blue-50/40 transition">
                <input type="file" accept="image/*" onChange={handleReceiptChange} className="hidden" />
                {receiptImage ? (
                  <>
                    <img src={receiptImage} alt="Preview" className="h-14 w-14 rounded-lg object-cover ring-1 ring-slate-200" />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-slate-800">{receiptName}</div>
                      <div className="text-[11px] text-blue-600">Click to replace image</div>
                    </div>
                  </>
                ) : (
                  <div className="text-center">
                    <Upload className="mx-auto h-5 w-5 text-slate-400" />
                    <div className="mt-1 text-xs font-semibold text-slate-600">Upload Bill / Receipt Photo</div>
                    <div className="text-[10px] text-slate-400">PNG, JPG up to 5MB</div>
                  </div>
                )}
              </label>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 cursor-pointer"
            >
              Submit Claim
            </button>
          </div>
        </form>
      )}

      {/* Expense Claims Table */}
      <div className="card-elevated overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-3.5">
          <h3 className="text-sm font-bold text-[#111114]">All Expense Claims ({scopedExpenses.length})</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600">
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3">Remarks</th>
                <th className="px-4 py-3 text-center">Receipt</th>
                <th className="px-4 py-3">Status</th>
                {!isStaff && <th className="px-4 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scopedExpenses.map((ex) => {
                const emp = empMap.get(ex.employeeId);
                return (
                  <tr key={ex.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 whitespace-nowrap text-slate-700 font-medium">{formatDateShort(ex.date)}</td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{emp?.name}</div>
                      <div className="text-[11px] text-slate-500">{emp?.department}</div>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-700">
                      {ex.category}
                      <div className="text-[10px] font-normal text-slate-400">
                        Cap: {formatINR(limitMap.get(ex.category) ?? 0)}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="font-extrabold text-[#111114]">{formatINR(ex.amount)}</div>
                      {ex.exceedsLimit && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-rose-100 px-1.5 py-0.5 text-[9.5px] font-bold text-rose-700">
                          <AlertTriangle className="h-2.5 w-2.5" /> Over Limit
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 max-w-[220px] truncate text-slate-600" title={ex.remarks}>{ex.remarks}</td>
                    <td className="px-4 py-3 text-center">
                      {ex.receiptImage ? (
                        <button
                          onClick={() =>
                            setReceiptModal({
                              src: ex.receiptImage!,
                              title: `${emp?.name} — ${ex.category}`,
                              subtitle: `${formatINR(ex.amount)} • ${ex.receiptName ?? formatDateShort(ex.date)}`,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" /> View
                        </button>
                      ) : (
                        <span className="text-slate-400">No bill</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={ex.status} />
                    </td>
                    {!isStaff && (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {ex.status === 'pending' && (
                            <>
                              <button
                                onClick={() => reviewExpense(ex.id, 'approved')}
                                className="rounded-lg bg-emerald-600 p-1.5 text-white hover:bg-emerald-700 cursor-pointer"
                                title="Approve"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                              <button
                                onClick={() => reviewExpense(ex.id, 'rejected')}
                                className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100 cursor-pointer"
                                title="Reject"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                          {ex.status === 'approved' && isAdmin && (
                            <button
                              onClick={() => reviewExpense(ex.id, 'reimbursed')}
                              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-indigo-700 cursor-pointer"
                            >
                              <Banknote className="h-3.5 w-3.5" /> Reimburse
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Receipt Lightbox */}
      {receiptModal && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
          onClick={() => setReceiptModal(null)}
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <div>
                <div className="text-sm font-bold text-slate-900">{receiptModal.title}</div>
                <div className="text-xs text-slate-500">{receiptModal.subtitle}</div>
              </div>
              <button onClick={() => setReceiptModal(null)} className="rounded-lg p-1.5 hover:bg-slate-100 cursor-pointer">
                <X className="h-4.5 w-4.5 text-slate-500" />
              </button>
            </div>
            <img src={receiptModal.src} alt="Receipt" className="w-full max-h-[70vh] rounded-xl object-contain bg-slate-50 border border-slate-200" />
          </div>
        </div>
      )}
    </div>
  );
};
