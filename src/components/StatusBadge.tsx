import React from 'react';

type BadgeKind =
  | 'present'
  | 'late'
  | 'absent'
  | 'leave'
  | 'half-day'
  | 'weekend'
  | 'upcoming'
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'reimbursed'
  | 'finalized'
  | 'draft';

const STYLES: Record<BadgeKind, { bg: string; text: string; dot: string; label: string }> = {
  present: { bg: 'bg-emerald-50 border-emerald-200', text: 'text-emerald-700', dot: 'bg-emerald-500', label: 'Present' },
  late: { bg: 'bg-amber-50 border-amber-200', text: 'text-amber-700', dot: 'bg-amber-500', label: 'Late' },
  absent: { bg: 'bg-rose-50 border-rose-200', text: 'text-rose-700', dot: 'bg-rose-500', label: 'Absent' },
  leave: { bg: 'bg-blue-50 border-blue-200', text: 'text-blue-700', dot: 'bg-blue-500', label: 'Leave' },
  'half-day': { bg: 'bg-violet-50 border-violet-200', text: 'text-violet-700', dot: 'bg-violet-500', label: 'Half Day' },
  weekend: { bg: 'bg-slate-100 border-slate-200', text: 'text-slate-500', dot: 'bg-slate-400', label: 'Week Off' },
  upcoming: { bg: 'bg-slate-50 border-slate-200', text: 'text-slate-400', dot: 'bg-slate-300', label: '—' },
  pending: { bg: 'bg-amber-50 border-amber-200', text: 'text-amber-700', dot: 'bg-amber-500', label: 'Pending' },
  approved: { bg: 'bg-emerald-50 border-emerald-200', text: 'text-emerald-700', dot: 'bg-emerald-500', label: 'Approved' },
  rejected: { bg: 'bg-rose-50 border-rose-200', text: 'text-rose-700', dot: 'bg-rose-500', label: 'Rejected' },
  reimbursed: { bg: 'bg-indigo-50 border-indigo-200', text: 'text-indigo-700', dot: 'bg-indigo-500', label: 'Reimbursed' },
  finalized: { bg: 'bg-emerald-50 border-emerald-200', text: 'text-emerald-700', dot: 'bg-emerald-500', label: 'Finalized' },
  draft: { bg: 'bg-slate-100 border-slate-200', text: 'text-slate-600', dot: 'bg-slate-400', label: 'Draft' },
};

export const StatusBadge: React.FC<{ status: BadgeKind; labelOverride?: string; size?: 'sm' | 'md' }> = ({
  status,
  labelOverride,
  size = 'sm',
}) => {
  const s = STYLES[status] ?? STYLES.pending;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap ${s.bg} ${s.text} ${
        size === 'sm' ? 'px-2.5 py-0.5 text-[11px]' : 'px-3 py-1 text-xs'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {labelOverride ?? s.label}
    </span>
  );
};
