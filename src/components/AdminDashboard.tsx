import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CalendarOff,
  Check,
  Clock,
  ExternalLink,
  MapPin,
  ReceiptIndianRupee,
  UserCheck,
  Users,
  UserX,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DIVISION_DEPARTMENTS, type Division, type NavSection } from '../types';
import { useApp } from '../context/AppContext';
import { StatusBadge } from './StatusBadge';
import { formatDateShort, formatINR, formatTime12h } from '../utils/format';
import { getGoogleMapsUrl } from '../utils/geo';

interface AdminDashboardProps {
  onNavigate: (section: NavSection) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onNavigate }) => {
  const { state, currentUser, todayStr, reviewLeave, reviewExpense } = useApp();
  const isManager = currentUser?.role === 'manager';

  const [divisionFilter, setDivisionFilter] = useState<'ALL' | Division>(
    isManager && currentUser ? currentUser.division : 'ALL'
  );
  const [departmentFilter, setDepartmentFilter] = useState<string>('ALL');
  const [previewImg, setPreviewImg] = useState<{ src: string; title: string; subtitle: string } | null>(null);

  const visibleEmployees = useMemo(() => {
    return state.employees.filter((e) => {
      if (!e.active) return false;
      if (isManager && currentUser && e.division !== currentUser.division) return false;
      if (divisionFilter !== 'ALL' && e.division !== divisionFilter) return false;
      if (departmentFilter !== 'ALL' && e.department !== departmentFilter) return false;
      return true;
    });
  }, [state.employees, isManager, currentUser, divisionFilter, departmentFilter]);

  const empMap = useMemo(() => new Map(state.employees.map((e) => [e.id, e])), [state.employees]);
  const visibleIds = useMemo(() => new Set(visibleEmployees.map((e) => e.id)), [visibleEmployees]);

  const todayRecords = useMemo(
    () => state.attendance.filter((a) => a.date === todayStr && visibleIds.has(a.employeeId)),
    [state.attendance, todayStr, visibleIds]
  );

  const kpis = useMemo(() => {
    const presentOnTime = todayRecords.filter((r) => r.status === 'present').length;
    const late = todayRecords.filter((r) => r.status === 'late').length;
    const onLeave = todayRecords.filter((r) => r.status === 'leave' || r.status === 'half-day').length;
    const absent = Math.max(0, visibleEmployees.length - presentOnTime - late - onLeave);
    return {
      total: visibleEmployees.length,
      presentTotal: presentOnTime + late,
      presentOnTime,
      late,
      onLeave,
      absent,
    };
  }, [todayRecords, visibleEmployees.length]);

  const statusDonutData = [
    { name: 'Present (On-time)', value: kpis.presentOnTime, color: '#10b981' },
    { name: 'Late', value: kpis.late, color: '#f59e0b' },
    { name: 'Absent', value: kpis.absent, color: '#ef4444' },
    { name: 'On Leave', value: kpis.onLeave, color: '#3b82f6' },
  ].filter((d) => d.value > 0);

  const divisionBarData = useMemo(() => {
    const groups: Division[] = ['IT Team', 'Non-IT Team'];
    return groups.map((div) => {
      const emps = state.employees.filter((e) => e.active && e.division === div);
      const ids = new Set(emps.map((e) => e.id));
      const recs = state.attendance.filter((a) => a.date === todayStr && ids.has(a.employeeId));
      const present = recs.filter((r) => r.status === 'present').length;
      const late = recs.filter((r) => r.status === 'late').length;
      const leave = recs.filter((r) => r.status === 'leave' || r.status === 'half-day').length;
      const absent = Math.max(0, emps.length - present - late - leave);
      return { name: div, Present: present, Late: late, Leave: leave, Absent: absent, total: emps.length };
    });
  }, [state.employees, state.attendance, todayStr]);

  const liveFeed = useMemo(() => {
    return state.attendance
      .filter((a) => a.date === todayStr && visibleIds.has(a.employeeId) && a.punchInTime)
      .sort((a, b) => (b.punchOutTime ?? b.punchInTime ?? '').localeCompare(a.punchOutTime ?? a.punchInTime ?? ''))
      .slice(0, 7);
  }, [state.attendance, todayStr, visibleIds]);

  const pendingLeaves = state.leaves.filter((l) => l.status === 'pending' && visibleIds.has(l.employeeId));
  const pendingExpenses = state.expenses.filter((e) => e.status === 'pending' && visibleIds.has(e.employeeId));

  const departmentOptions =
    divisionFilter === 'ALL'
      ? [...DIVISION_DEPARTMENTS['IT Team'], ...DIVISION_DEPARTMENTS['Non-IT Team']]
      : DIVISION_DEPARTMENTS[divisionFilter];

  const attendancePct = kpis.total > 0 ? Math.round((kpis.presentTotal / kpis.total) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Welcome Banner & Division Filters */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#111114]">
            {isManager ? `${currentUser?.division} Dashboard` : 'Executive HRM Overview'}
          </h2>
          <p className="text-sm text-slate-500">
            Live snapshot for {formatDateShort(todayStr)} • {state.offices.length} active geofenced branches
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isManager && (
            <div className="flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
              {(['ALL', 'IT Team', 'Non-IT Team'] as const).map((div) => (
                <button
                  key={div}
                  onClick={() => {
                    setDivisionFilter(div);
                    setDepartmentFilter('ALL');
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    divisionFilter === div
                      ? 'bg-[#0d0d10] text-[#f0c040] shadow-xs'
                      : 'text-stone-600 hover:bg-stone-100'
                  }`}
                >
                  {div === 'ALL' ? 'All Teams' : div}
                </button>
              ))}
            </div>
          )}

          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs outline-none focus:border-blue-500"
          >
            <option value="ALL">All Departments</option>
            {departmentOptions.map((dept) => (
              <option key={dept} value={dept}>{dept}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        {[
          { label: 'Total Staff', value: kpis.total, sub: `${divisionBarData[0].total} IT • ${divisionBarData[1].total} Non-IT`, icon: Users, accent: 'bg-[#0d0d10] text-[#f0c040]' },
          { label: 'Present Today', value: kpis.presentTotal, sub: `${attendancePct}% attendance rate`, icon: UserCheck, accent: 'bg-emerald-500 text-white' },
          { label: 'Late Marks', value: kpis.late, sub: `After 09:${String(state.shiftSettings.graceMinutes).padStart(2, '0')} AM`, icon: Clock, accent: 'bg-amber-500 text-white' },
          { label: 'Absent Today', value: kpis.absent, sub: 'No punch-in recorded', icon: UserX, accent: 'bg-rose-500 text-white' },
          { label: 'On Leave', value: kpis.onLeave, sub: `${pendingLeaves.length} pending requests`, icon: CalendarOff, accent: 'bg-blue-500 text-white' },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="card-elevated card-hover p-4 sm:p-5">
              <div className="flex items-start justify-between">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{card.label}</div>
                <div className={`flex h-9 w-9 items-center justify-center rounded-xl shadow-sm ${card.accent}`}>
                  <Icon className="h-4.5 w-4.5" />
                </div>
              </div>
              <div className="mt-3 text-3xl font-extrabold tracking-tight text-[#111114]">{card.value}</div>
              <div className="mt-1 text-[11px] font-medium text-slate-500">{card.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Charts Row: Attendance Status Donut + IT vs Non-IT Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="card-elevated p-5 lg:col-span-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-base font-bold text-[#111114]">Today's Attendance Status</h3>
              <p className="text-xs text-slate-500">Live status breakdown across filtered staff</p>
            </div>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 border border-emerald-200">
              {attendancePct}% Active
            </span>
          </div>
          <div className="h-64 relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusDonutData}
                  cx="50%"
                  cy="50%"
                  innerRadius={62}
                  outerRadius={90}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {statusDonutData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} strokeWidth={0} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 8px 24px rgba(15,23,42,0.08)',
                    fontSize: '12px',
                  }}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pb-7">
              <span className="text-2xl font-extrabold text-[#111114]">{kpis.total}</span>
              <span className="text-[11px] font-medium text-slate-400">Employees</span>
            </div>
          </div>
        </div>

        <div className="card-elevated p-5 lg:col-span-7">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-base font-bold text-[#111114]">Division Breakdown (IT vs Non-IT)</h3>
              <p className="text-xs text-slate-500">Comparison of present, late, leave &amp; absent counts</p>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <Building2 className="h-4 w-4 text-[#b8860b]" /> 2 Divisions
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={divisionBarData} barSize={34} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fontWeight: 600, fill: '#334155' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Present" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Late" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Leave" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Absent" fill="#ef4444" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Live Activity Feed & Pending Approvals */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Live Punch-In/Out Activity Feed */}
        <div className="card-elevated xl:col-span-7 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div className="flex items-center gap-2.5">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
              </span>
              <h3 className="text-base font-bold text-[#111114]">Live Punch-In / Out Feed</h3>
            </div>
            <button
              onClick={() => onNavigate('attendance')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
            >
              Full Log <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {liveFeed.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">No check-ins recorded for this filter today.</div>
            ) : (
              liveFeed.map((rec) => {
                const emp = empMap.get(rec.employeeId);
                if (!emp) return null;
                const activeSelfie = rec.punchOutSelfie ?? rec.punchInSelfie;
                return (
                  <div key={rec.id} className="flex items-center gap-3.5 px-5 py-3.5 hover:bg-slate-50/70 transition">
                    {activeSelfie ? (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewImg({
                            src: activeSelfie,
                            title: emp.name,
                            subtitle: `${rec.punchOutTime ? 'Punch Out' : 'Punch In'} • ${formatTime12h(rec.punchOutTime ?? rec.punchInTime)} • ${rec.punchInGeo?.officeName ?? ''}`,
                          })
                        }
                        className="relative shrink-0 overflow-hidden rounded-xl ring-2 ring-slate-200 hover:ring-blue-500 transition cursor-pointer"
                        title="View verification selfie"
                      >
                        <img src={activeSelfie} alt={emp.name} className="h-12 w-12 object-cover" />
                      </button>
                    ) : (
                      <div
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white"
                        style={{ backgroundColor: emp.avatarColor }}
                      >
                        {emp.initials}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-bold text-slate-900">{emp.name}</span>
                        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                          {emp.department}
                        </span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
                        <span>
                          In: <strong className="text-slate-700">{formatTime12h(rec.punchInTime)}</strong>
                        </span>
                        {rec.punchOutTime && (
                          <span>
                            Out: <strong className="text-slate-700">{formatTime12h(rec.punchOutTime)}</strong>
                          </span>
                        )}
                        {rec.punchInGeo && (
                          <a
                            href={getGoogleMapsUrl(rec.punchInGeo.latitude, rec.punchInGeo.longitude)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-blue-600 hover:underline font-medium"
                          >
                            <MapPin className="h-3 w-3" />
                            {rec.punchInGeo.addressLabel}
                            <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <StatusBadge
                        status={rec.status}
                        labelOverride={rec.punchOutTime ? 'Checked Out' : rec.status === 'late' ? 'Late In' : 'Checked In'}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Action Required Queue */}
        <div className="xl:col-span-5 space-y-5">
          {/* Pending Leaves */}
          <div className="card-elevated overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <CalendarOff className="h-4.5 w-4.5 text-blue-600" />
                <h3 className="text-sm font-bold text-[#111114]">Pending Leave Approvals</h3>
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                  {pendingLeaves.length}
                </span>
              </div>
              <button
                onClick={() => onNavigate('leave')}
                className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
              >
                All Leaves
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {pendingLeaves.length === 0 ? (
                <div className="p-5 text-center text-xs text-slate-400">All leave requests reviewed.</div>
              ) : (
                pendingLeaves.slice(0, 3).map((lv) => {
                  const emp = empMap.get(lv.employeeId);
                  return (
                    <div key={lv.id} className="p-4 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900">{emp?.name}</div>
                        <div className="text-xs text-slate-500">
                          {lv.leaveType} • {lv.duration} ({lv.days}d) • {formatDateShort(lv.startDate)}
                        </div>
                        <div className="mt-1 text-xs text-slate-600 line-clamp-1">{lv.reason}</div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          onClick={() => reviewLeave(lv.id, 'approved')}
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                          title="Approve Leave"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => reviewLeave(lv.id, 'rejected')}
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 border border-rose-200 text-rose-600 hover:bg-rose-100 cursor-pointer"
                          title="Reject Leave"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Pending Expenses */}
          <div className="card-elevated overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <ReceiptIndianRupee className="h-4.5 w-4.5 text-emerald-600" />
                <h3 className="text-sm font-bold text-[#111114]">Pending Expense Claims</h3>
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                  {pendingExpenses.length}
                </span>
              </div>
              <button
                onClick={() => onNavigate('expense')}
                className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
              >
                All Claims
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {pendingExpenses.length === 0 ? (
                <div className="p-5 text-center text-xs text-slate-400">No pending expense claims.</div>
              ) : (
                pendingExpenses.slice(0, 3).map((ex) => {
                  const emp = empMap.get(ex.employeeId);
                  return (
                    <div key={ex.id} className="p-4 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">{emp?.name}</span>
                          {ex.exceedsLimit && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                              <AlertTriangle className="h-2.5 w-2.5" /> Over Limit
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500">
                          {ex.category} • <strong className="text-slate-800">{formatINR(ex.amount)}</strong> • {formatDateShort(ex.date)}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          onClick={() => reviewExpense(ex.id, 'approved')}
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                          title="Approve Expense"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => reviewExpense(ex.id, 'rejected')}
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 border border-rose-200 text-rose-600 hover:bg-rose-100 cursor-pointer"
                          title="Reject Expense"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Selfie Lightbox */}
      {previewImg && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
          onClick={() => setPreviewImg(null)}
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <div>
                <div className="text-sm font-bold text-slate-900">{previewImg.title}</div>
                <div className="text-xs text-slate-500">{previewImg.subtitle}</div>
              </div>
              <button onClick={() => setPreviewImg(null)} className="rounded-lg p-1.5 hover:bg-slate-100 cursor-pointer">
                <X className="h-4.5 w-4.5 text-slate-500" />
              </button>
            </div>
            <img src={previewImg.src} alt={previewImg.title} className="w-full rounded-xl object-cover aspect-square" />
          </div>
        </div>
      )}
    </div>
  );
};
