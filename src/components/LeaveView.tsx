import React, { useMemo, useState } from 'react';
import { CalendarDays, CalendarOff, Check, Info, Plus, Send, X } from 'lucide-react';
import type { LeaveDuration, LeaveType } from '../types';
import { useApp } from '../context/AppContext';
import { StatusBadge } from './StatusBadge';
import { formatDateShort } from '../utils/format';

const LEAVE_TYPES: LeaveType[] = [
  'Casual Leave',
  'Sick Leave',
  'Paid Leave',
  'Unpaid Leave',
  'Emergency Leave',
];

export const LeaveView: React.FC = () => {
  const { state, currentUser, todayStr, applyLeave, reviewLeave } = useApp();
  if (!currentUser) return null;

  const isStaff = currentUser.role === 'staff';
  const isManager = currentUser.role === 'manager';
  const canApprove = !isStaff;

  const [showApplyForm, setShowApplyForm] = useState(isStaff);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');

  // Form state
  const [leaveType, setLeaveType] = useState<LeaveType>('Casual Leave');
  const [duration, setDuration] = useState<LeaveDuration>('Full Day');
  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(todayStr);
  const [reason, setReason] = useState('');

  const empMap = useMemo(() => new Map(state.employees.map((e) => [e.id, e])), [state.employees]);

  const scopedLeaves = useMemo(() => {
    return state.leaves.filter((lv) => {
      const emp = empMap.get(lv.employeeId);
      if (isStaff) return lv.employeeId === currentUser.id;
      if (isManager && emp) return emp.division === currentUser.division;
      return true;
    });
  }, [state.leaves, empMap, isStaff, isManager, currentUser]);

  const pendingLeaves = scopedLeaves.filter((l) => l.status === 'pending');
  const filteredHistory = scopedLeaves.filter((l) => (statusFilter === 'all' ? true : l.status === statusFilter));

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) return;
    applyLeave({
      employeeId: currentUser.id,
      leaveType,
      duration,
      startDate,
      endDate: duration === 'Half Day' ? startDate : endDate < startDate ? startDate : endDate,
      reason,
    });
    setReason('');
    if (!isStaff) setShowApplyForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-extrabold text-[#111114]">Leave Management</h2>
          <p className="text-sm text-slate-500">
            Apply for leaves and review requests — approved leaves sync automatically to Attendance &amp; Payroll.
          </p>
        </div>
        <button
          onClick={() => setShowApplyForm((s) => !s)}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0d0d10] px-4 py-2.5 text-xs font-bold text-[#f0c040] shadow-sm hover:bg-[#1f1f26] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          {showApplyForm ? 'Hide Leave Form' : 'Apply for Leave'}
        </button>
      </div>

      {/* Sync info banner */}
      <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/80 p-3.5 text-xs text-blue-900">
        <Info className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
        <span>
          <strong>Auto-Sync Active:</strong> Approving a leave request immediately marks those dates in blue on the{' '}
          <strong>Monthly Attendance Grid</strong>. Unpaid leaves automatically trigger salary deductions in Payroll.
        </span>
      </div>

      {/* Leave Balance Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="card-elevated p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Annual / Paid Left</div>
          <div className="mt-1 text-2xl font-extrabold text-blue-700">{currentUser.annualLeaveBalance} days</div>
        </div>
        <div className="card-elevated p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Sick Leave Left</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-700">{currentUser.sickLeaveBalance} days</div>
        </div>
        <div className="card-elevated p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Pending Approval</div>
          <div className="mt-1 text-2xl font-extrabold text-amber-600">{pendingLeaves.length}</div>
        </div>
        <div className="card-elevated p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Approved Total</div>
          <div className="mt-1 text-2xl font-extrabold text-[#111114]">
            {scopedLeaves.filter((l) => l.status === 'approved').length}
          </div>
        </div>
      </div>

      {/* Apply Leave Form */}
      {showApplyForm && (
        <form onSubmit={handleApply} className="card-elevated p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <CalendarOff className="h-4.5 w-4.5 text-blue-600" />
            <h3 className="text-base font-bold text-[#111114]">New Leave Application</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Leave Type</label>
              <select
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value as LeaveType)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white"
              >
                {LEAVE_TYPES.map((lt) => (
                  <option key={lt} value={lt}>{lt}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Duration</label>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
                {(['Full Day', 'Half Day'] as LeaveDuration[]).map((dur) => (
                  <button
                    key={dur}
                    type="button"
                    onClick={() => setDuration(dur)}
                    className={`rounded-lg py-1.5 text-xs font-bold transition cursor-pointer ${
                      duration === dur ? 'bg-[#0d0d10] text-[#f0c040] shadow-xs' : 'text-stone-500'
                    }`}
                  >
                    {dur}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Start Date</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  if (endDate < e.target.value) setEndDate(e.target.value);
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">End Date</label>
              <input
                type="date"
                required
                disabled={duration === 'Half Day'}
                min={startDate}
                value={duration === 'Half Day' ? startDate : endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:bg-white disabled:opacity-50"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Reason</label>
            <textarea
              required
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Briefly describe the reason for leave..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-blue-500 focus:bg-white"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#d4a017] to-[#f0c040] px-5 py-2.5 text-sm font-bold text-[#0d0d10] hover:brightness-105 cursor-pointer"
            >
              <Send className="h-4 w-4" /> Submit Leave Request
            </button>
          </div>
        </form>
      )}

      {/* Pending Approval Cards (Admin / Manager View) */}
      {canApprove && (
        <div>
          <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-[#111114]">
            Pending Leave Approvals
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
              {pendingLeaves.length}
            </span>
          </h3>
          {pendingLeaves.length === 0 ? (
            <div className="card-elevated p-6 text-center text-sm text-slate-400">
              All pending leave applications have been processed.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {pendingLeaves.map((lv) => {
                const emp = empMap.get(lv.employeeId);
                return (
                  <div key={lv.id} className="card-elevated card-hover p-5 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                            style={{ backgroundColor: emp?.avatarColor ?? '#334155' }}
                          >
                            {emp?.initials ?? '??'}
                          </div>
                          <div>
                            <div className="text-sm font-bold text-slate-900">{emp?.name}</div>
                            <div className="text-[11px] text-slate-500">{emp?.department} • {emp?.division}</div>
                          </div>
                        </div>
                        <StatusBadge status="pending" />
                      </div>

                      <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs space-y-1.5 border border-slate-100">
                        <div className="flex justify-between">
                          <span className="text-slate-500">Type &amp; Duration</span>
                          <span className="font-bold text-slate-800">{lv.leaveType} ({lv.duration})</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Dates</span>
                          <span className="font-bold text-blue-700 inline-flex items-center gap-1">
                            <CalendarDays className="h-3.5 w-3.5" />
                            {formatDateShort(lv.startDate)}
                            {lv.endDate !== lv.startDate ? ` → ${formatDateShort(lv.endDate)}` : ''}
                            {' '}({lv.days}d)
                          </span>
                        </div>
                      </div>
                      <p className="mt-3 text-xs text-slate-600 leading-relaxed">“{lv.reason}”</p>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">
                      <button
                        onClick={() => reviewLeave(lv.id, 'approved', 'Approved via HRM portal')}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        <Check className="h-4 w-4" /> Approve
                      </button>
                      <button
                        onClick={() => reviewLeave(lv.id, 'rejected', 'Rejected due to schedule')}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                      >
                        <X className="h-4 w-4" /> Reject
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Leave History Table */}
      <div className="card-elevated overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
          <h3 className="text-sm font-bold text-[#111114]">Leave History</h3>
          <div className="flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
            {(['all', 'pending', 'approved', 'rejected'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`rounded-md px-2.5 py-1 capitalize cursor-pointer ${
                  statusFilter === st ? 'bg-[#0d0d10] text-[#f0c040] shadow-xs' : 'text-stone-500'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600">
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Leave Type</th>
                <th className="px-4 py-3">Dates</th>
                <th className="px-4 py-3">Days</th>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Reviewed By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredHistory.map((lv) => {
                const emp = empMap.get(lv.employeeId);
                return (
                  <tr key={lv.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{emp?.name}</div>
                      <div className="text-[11px] text-slate-500">{emp?.department}</div>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-700">
                      {lv.leaveType}
                      <div className="text-[10px] font-normal text-slate-400">{lv.duration}</div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                      {formatDateShort(lv.startDate)}
                      {lv.endDate !== lv.startDate && ` – ${formatDateShort(lv.endDate)}`}
                    </td>
                    <td className="px-4 py-3 font-bold text-[#111114]">{lv.days}</td>
                    <td className="px-4 py-3 max-w-[240px] truncate text-slate-600" title={lv.reason}>
                      {lv.reason}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={lv.status} />
                    </td>
                    <td className="px-4 py-3 text-slate-500">{lv.reviewedBy ?? '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
