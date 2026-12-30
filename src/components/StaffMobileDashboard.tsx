import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  CalendarClock,
  CalendarOff,
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  ReceiptIndianRupee,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import type { NavSection } from '../types';
import { useApp } from '../context/AppContext';
import { BrandLogo } from './BrandLogo';
import { StatusBadge } from './StatusBadge';
import { SelfieCameraModal } from './SelfieCameraModal';
import { computeHoursBetween, formatDateShort, formatHours, formatTime12h, getLocalTimeString, timeStringToMinutes } from '../utils/format';
import { getGoogleMapsUrl } from '../utils/geo';

interface StaffMobileDashboardProps {
  onNavigate: (section: NavSection) => void;
}

export const StaffMobileDashboard: React.FC<StaffMobileDashboardProps> = ({ onNavigate }) => {
  const { state, currentUser, todayStr, punchIn, punchOut } = useApp();
  const [cameraMode, setCameraMode] = useState<'in' | 'out' | null>(null);
  const [nowTime, setNowTime] = useState(getLocalTimeString());

  useEffect(() => {
    const id = window.setInterval(() => setNowTime(getLocalTimeString()), 1000);
    return () => window.clearInterval(id);
  }, []);

  if (!currentUser) return null;

  const todayRecord = state.attendance.find(
    (a) => a.employeeId === currentUser.id && a.date === todayStr
  );
  const assignedOffice = state.offices.find((o) => o.id === currentUser.officeId) ?? state.offices[0];

  const isCheckedIn = Boolean(todayRecord?.punchInTime && !todayRecord?.punchOutTime);
  const isCompleted = Boolean(todayRecord?.punchInTime && todayRecord?.punchOutTime);
  const isOnLeaveToday = todayRecord?.status === 'leave';

  // Live worked hours calculation
  const liveHours = (() => {
    if (todayRecord?.totalHours && todayRecord.punchOutTime) return todayRecord.totalHours;
    if (todayRecord?.punchInTime && !todayRecord.punchOutTime) {
      return computeHoursBetween(todayRecord.punchInTime, nowTime);
    }
    return 0;
  })();

  const liveTimerString = (() => {
    if (!todayRecord?.punchInTime) return '00:00:00';
    const [inH, inM, inS = 0] = todayRecord.punchInTime.split(':').map(Number);
    const [curH, curM, curS = 0] = (todayRecord.punchOutTime ?? nowTime).split(':').map(Number);
    const diff = Math.max(0, curH * 3600 + curM * 60 + curS - (inH * 3600 + inM * 60 + inS));
    const hh = String(Math.floor(diff / 3600)).padStart(2, '0');
    const mm = String(Math.floor((diff % 3600) / 60)).padStart(2, '0');
    const ss = String(diff % 60).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  })();

  // Circular ring progress (out of 9-hour standard shift)
  const targetShiftHours = 9;
  const pct = Math.min(100, Math.max(0, (liveHours / targetShiftHours) * 100));
  const radius = 104;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (pct / 100) * circumference;

  const ringColor = isCompleted
    ? '#2563eb'
    : todayRecord?.status === 'late'
      ? '#f59e0b'
      : isCheckedIn
        ? '#10b981'
        : isOnLeaveToday
          ? '#3b82f6'
          : '#94a3b8';

  const cutoffMinutes =
    timeStringToMinutes(state.shiftSettings.shiftStart) + state.shiftSettings.graceMinutes;
  const cutoffStr = `${String(Math.floor(cutoffMinutes / 60)).padStart(2, '0')}:${String(cutoffMinutes % 60).padStart(2, '0')}`;

  const myRecentLogs = state.attendance
    .filter((a) => a.employeeId === currentUser.id && a.status !== 'weekend')
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  const quickActions = [
    { id: 'attendance' as NavSection, label: 'Attendance', icon: CalendarClock, color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    { id: 'leave' as NavSection, label: 'Leave', icon: CalendarOff, color: 'bg-blue-50 text-blue-700 border-blue-200' },
    { id: 'expense' as NavSection, label: 'Expense', icon: ReceiptIndianRupee, color: 'bg-amber-50 text-amber-700 border-amber-200' },
    { id: 'payroll' as NavSection, label: 'Payroll', icon: Wallet, color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
    { id: 'reports' as NavSection, label: 'Reports', icon: BarChart3, color: 'bg-slate-100 text-slate-700 border-slate-200' },
  ];

  const myPendingLeaves = state.leaves.filter((l) => l.employeeId === currentUser.id && l.status === 'pending').length;
  const myPendingExpenses = state.expenses.filter((e) => e.employeeId === currentUser.id && e.status === 'pending').length;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      {/* Mobile-First Branded Header Card */}
      <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#070709] via-[#111114] to-[#262115] p-5 text-white shadow-xl shadow-black/20 border border-[#d4a017]/25">
        <div className="flex items-start justify-between gap-3">
          <BrandLogo variant="light" />
          <div className="rounded-full bg-[#d4a017]/15 px-3 py-1 text-[11px] font-semibold text-[#f0c040] ring-1 ring-[#d4a017]/35">
            {formatDateShort(todayStr)}
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#f0c040]">Good Day,</p>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">{currentUser.name}</h2>
            <p className="text-xs text-zinc-300 mt-0.5">
              {currentUser.title} • {currentUser.division} • {currentUser.department}
            </p>
            <div className="mt-2 inline-flex items-center rounded-full bg-white/10 px-2.5 py-0.5 text-[10.5px] font-medium text-[#f0c040] ring-1 ring-[#d4a017]/25">
              {currentUser.division === 'IT Team'
                ? 'IT Staff Dashboard — Software Dev, Development & IT Telecalling'
                : 'Non-IT Staff Dashboard — Non-IT Telecallers & Editors'}
            </div>
          </div>
          <div className="flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs ring-1 ring-[#d4a017]/25">
            <MapPin className="h-3.5 w-3.5 text-[#f0c040]" />
            <span>{assignedOffice.name} ({assignedOffice.radiusMeters}m)</span>
          </div>
        </div>
      </div>

      {/* Prominent Circular Status Ring & Punch Button */}
      <div className="card-elevated p-6 text-center">
        <div className="flex items-center justify-between text-xs text-slate-500 mb-3">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Clock className="h-3.5 w-3.5 text-blue-600" />
            Shift {formatTime12h(state.shiftSettings.shiftStart)} – {formatTime12h(state.shiftSettings.shiftEnd)}
          </span>
          <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 font-semibold text-amber-700">
            Grace till {formatTime12h(cutoffStr)}
          </span>
        </div>

        <div className="relative mx-auto my-3 flex h-[250px] w-[250px] items-center justify-center">
          {/* Ambient pulse ring when checked in */}
          {isCheckedIn && (
            <div className="animate-pulse-ring absolute inset-3 rounded-full border-4 border-emerald-400/35" />
          )}

          <svg className="h-[250px] w-[250px] -rotate-90" viewBox="0 0 250 250">
            <circle
              cx="125"
              cy="125"
              r={radius}
              fill="none"
              stroke="#e2e8f0"
              strokeWidth="12"
            />
            <circle
              cx="125"
              cy="125"
              r={radius}
              fill="none"
              stroke={ringColor}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-700"
            />
          </svg>

          {/* Inner Interactive Circular Punch Button */}
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            {isOnLeaveToday ? (
              <div className="flex h-42 w-42 flex-col items-center justify-center rounded-full bg-blue-50 border-2 border-blue-200 px-4">
                <CalendarOff className="h-8 w-8 text-blue-600" />
                <div className="mt-2 text-sm font-extrabold text-blue-800">On Approved Leave</div>
                <div className="text-[11px] text-blue-600 mt-0.5">Enjoy your day off</div>
              </div>
            ) : isCompleted ? (
              <div className="flex h-42 w-42 flex-col items-center justify-center rounded-full bg-blue-50 border-2 border-blue-200 px-4">
                <CheckCircle2 className="h-8 w-8 text-blue-600" />
                <div className="mt-1.5 text-xs font-bold uppercase tracking-wide text-blue-700">Shift Done</div>
                <div className="mt-0.5 font-mono text-2xl font-extrabold text-[#111114]">{formatHours(liveHours)}</div>
                <button
                  type="button"
                  onClick={() => setCameraMode('in')}
                  className="mt-2 rounded-full bg-white px-3 py-1 text-[10px] font-bold text-blue-700 border border-blue-200 hover:bg-blue-100 cursor-pointer"
                >
                  Re-check In
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setCameraMode(isCheckedIn ? 'out' : 'in')}
                className={`group flex h-44 w-44 flex-col items-center justify-center rounded-full text-white shadow-xl transition active:scale-95 cursor-pointer ${
                  isCheckedIn
                    ? 'bg-gradient-to-br from-rose-500 to-rose-700 shadow-rose-900/25 hover:from-rose-600 hover:to-rose-800'
                    : 'bg-gradient-to-br from-emerald-500 to-teal-700 shadow-emerald-900/25 hover:from-emerald-600 hover:to-teal-800'
                }`}
              >
                <Camera className="h-7 w-7 opacity-95 transition group-hover:scale-110" />
                <span className="mt-1.5 text-lg font-extrabold tracking-tight">
                  {isCheckedIn ? 'PUNCH OUT' : 'PUNCH IN'}
                </span>
                <span className="mt-0.5 font-mono text-sm font-semibold text-white/95">
                  {isCheckedIn ? liveTimerString : nowTime}
                </span>
                <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-black/20 px-2.5 py-0.5 text-[10px] font-semibold">
                  <ShieldCheck className="h-3 w-3" /> Selfie + GPS
                </span>
              </button>
            )}
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
          {todayRecord ? (
            <StatusBadge
              status={todayRecord.status}
              size="md"
              labelOverride={
                todayRecord.status === 'late'
                  ? 'Late Check-In Flagged'
                  : isCompleted
                    ? 'Attendance Completed'
                    : isCheckedIn
                      ? 'Currently Working'
                      : undefined
              }
            />
          ) : (
            <StatusBadge status="pending" size="md" labelOverride="Not Punched In Yet" />
          )}
          <span className="text-xs font-medium text-slate-500">
            Worked Today: <strong className="text-slate-900">{formatHours(liveHours)}</strong>
          </span>
        </div>

        {/* Today's In / Out Stamps */}
        <div className="mt-5 grid grid-cols-2 gap-3 text-left">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Punch In</div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <div>
                <div className="text-base font-extrabold text-[#111114]">
                  {formatTime12h(todayRecord?.punchInTime)}
                </div>
                {todayRecord?.punchInGeo && (
                  <a
                    href={getGoogleMapsUrl(todayRecord.punchInGeo.latitude, todayRecord.punchInGeo.longitude)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-600 hover:underline mt-0.5"
                  >
                    <MapPin className="h-3 w-3" />
                    {todayRecord.punchInGeo.officeName}
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                )}
              </div>
              {todayRecord?.punchInSelfie && (
                <img
                  src={todayRecord.punchInSelfie}
                  alt="Punch in selfie"
                  className="h-11 w-11 rounded-lg object-cover ring-2 ring-white shadow-sm"
                />
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Punch Out</div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <div>
                <div className="text-base font-extrabold text-[#111114]">
                  {formatTime12h(todayRecord?.punchOutTime)}
                </div>
                {todayRecord?.punchOutGeo ? (
                  <a
                    href={getGoogleMapsUrl(todayRecord.punchOutGeo.latitude, todayRecord.punchOutGeo.longitude)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-600 hover:underline mt-0.5"
                  >
                    <MapPin className="h-3 w-3" />
                    {todayRecord.punchOutGeo.officeName}
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                ) : (
                  <div className="text-[10px] text-slate-400 mt-0.5">Pending checkout</div>
                )}
              </div>
              {todayRecord?.punchOutSelfie && (
                <img
                  src={todayRecord.punchOutSelfie}
                  alt="Punch out selfie"
                  className="h-11 w-11 rounded-lg object-cover ring-2 ring-white shadow-sm"
                />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Quick Action Grid Icons */}
      <div className="card-elevated p-4">
        <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">Quick Actions</h3>
        <div className="grid grid-cols-5 gap-2">
          {quickActions.map((qa) => {
            const Icon = qa.icon;
            return (
              <button
                key={qa.id}
                onClick={() => onNavigate(qa.id)}
                className="flex flex-col items-center gap-1.5 rounded-xl p-2 transition hover:bg-slate-50 active:scale-95 cursor-pointer"
              >
                <div className={`flex h-12 w-12 items-center justify-center rounded-2xl border shadow-xs ${qa.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <span className="text-[11px] font-semibold text-slate-700">{qa.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Personal Stats Strip */}
      <div className="grid grid-cols-3 gap-3">
        <div className="card-elevated p-3.5 text-center">
          <div className="text-xl font-extrabold text-blue-700">{currentUser.annualLeaveBalance}</div>
          <div className="text-[11px] font-medium text-slate-500">Paid Leaves Left</div>
        </div>
        <div className="card-elevated p-3.5 text-center">
          <div className="text-xl font-extrabold text-amber-600">{myPendingLeaves}</div>
          <div className="text-[11px] font-medium text-slate-500">Pending Leaves</div>
        </div>
        <div className="card-elevated p-3.5 text-center">
          <div className="text-xl font-extrabold text-emerald-700">{myPendingExpenses}</div>
          <div className="text-[11px] font-medium text-slate-500">Open Claims</div>
        </div>
      </div>

      {/* Recent Attendance History */}
      <div className="card-elevated overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <h3 className="text-sm font-bold text-[#111114]">Recent Attendance</h3>
          <button
            onClick={() => onNavigate('attendance')}
            className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
          >
            View all
          </button>
        </div>
        <div className="divide-y divide-slate-100">
          {myRecentLogs.map((log) => (
            <div key={log.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div>
                <div className="text-sm font-semibold text-slate-800">{formatDateShort(log.date)}</div>
                <div className="text-xs text-slate-500">
                  {log.punchInTime ? `${formatTime12h(log.punchInTime)} – ${formatTime12h(log.punchOutTime)}` : log.notes ?? '—'}
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                {log.totalHours ? (
                  <span className="text-xs font-bold text-slate-700">{formatHours(log.totalHours)}</span>
                ) : null}
                <StatusBadge status={log.status} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {cameraMode && (
        <SelfieCameraModal
          mode={cameraMode}
          employee={currentUser}
          offices={state.offices}
          onClose={() => setCameraMode(null)}
          onConfirm={(selfie, geo) => {
            if (cameraMode === 'in') punchIn(currentUser.id, selfie, geo);
            else punchOut(currentUser.id, selfie, geo);
          }}
        />
      )}
    </div>
  );
};
