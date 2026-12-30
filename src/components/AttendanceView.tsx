import React, { useMemo, useState } from 'react';
import {
  Camera,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Grid3X3,
  List,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import { type AttendanceStatus, DIVISION_DEPARTMENTS, type Division } from '../types';
import { useApp } from '../context/AppContext';
import { StatusBadge } from './StatusBadge';
import { SelfieCameraModal } from './SelfieCameraModal';
import {
  downloadCSV,
  formatDateShort,
  formatHours,
  formatMonthLabel,
  formatTime12h,
  getDaysInMonth,
} from '../utils/format';
import { getGoogleMapsUrl } from '../utils/geo';
import { generateAttendanceReportPDF } from '../utils/pdf';

export const AttendanceView: React.FC = () => {
  const { state, currentUser, todayStr, punchIn, punchOut } = useApp();
  const isStaff = currentUser?.role === 'staff';
  const isManager = currentUser?.role === 'manager';

  const [viewMode, setViewMode] = useState<'grid' | 'log'>(isStaff ? 'log' : 'grid');
  const [divisionFilter, setDivisionFilter] = useState<'ALL' | Division>(
    isManager && currentUser ? currentUser.division : 'ALL'
  );
  const [departmentFilter, setDepartmentFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [cameraMode, setCameraMode] = useState<'in' | 'out' | null>(null);
  const [selfiePreview, setSelfiePreview] = useState<{ src: string; title: string; subtitle: string } | null>(null);

  const month = state.selectedMonth;
  const daysCount = getDaysInMonth(month);
  const dayNumbers = useMemo(() => Array.from({ length: daysCount }, (_, i) => i + 1), [daysCount]);

  const empMap = useMemo(() => new Map(state.employees.map((e) => [e.id, e])), [state.employees]);

  const filteredEmployees = useMemo(() => {
    return state.employees.filter((e) => {
      if (isStaff && currentUser) return e.id === currentUser.id;
      if (isManager && currentUser && e.division !== currentUser.division) return false;
      if (divisionFilter !== 'ALL' && e.division !== divisionFilter) return false;
      if (departmentFilter !== 'ALL' && e.department !== departmentFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return e.name.toLowerCase().includes(q) || e.empCode.toLowerCase().includes(q) || e.department.toLowerCase().includes(q);
      }
      return true;
    });
  }, [state.employees, isStaff, isManager, currentUser, divisionFilter, departmentFilter, searchQuery]);

  const empIds = useMemo(() => new Set(filteredEmployees.map((e) => e.id)), [filteredEmployees]);

  const attendanceLookup = useMemo(() => {
    const map = new Map<string, (typeof state.attendance)[number]>();
    for (const r of state.attendance) {
      if (r.date.startsWith(month)) {
        map.set(`${r.employeeId}__${r.date}`, r);
      }
    }
    return map;
  }, [state.attendance, month]);

  const logRecords = useMemo(() => {
    return state.attendance
      .filter((r) => {
        if (!r.date.startsWith(month)) return false;
        if (!empIds.has(r.employeeId)) return false;
        if (r.status === 'weekend') return false;
        if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || (b.punchInTime ?? '').localeCompare(a.punchInTime ?? ''));
  }, [state.attendance, month, empIds, statusFilter]);

  const departmentOptions =
    divisionFilter === 'ALL'
      ? [...DIVISION_DEPARTMENTS['IT Team'], ...DIVISION_DEPARTMENTS['Non-IT Team']]
      : DIVISION_DEPARTMENTS[divisionFilter];

  const todayRecord = currentUser
    ? state.attendance.find((a) => a.employeeId === currentUser.id && a.date === todayStr)
    : undefined;

  const cellStyle = (status?: AttendanceStatus, isSunday?: boolean) => {
    if (isSunday || status === 'weekend') return 'bg-slate-100 text-slate-400';
    switch (status) {
      case 'present':
        return 'bg-emerald-500 text-white';
      case 'late':
        return 'bg-amber-400 text-slate-950';
      case 'absent':
        return 'bg-rose-500 text-white';
      case 'leave':
        return 'bg-blue-500 text-white';
      case 'half-day':
        return 'bg-violet-500 text-white';
      default:
        return 'bg-slate-50 text-slate-300';
    }
  };

  const cellShort = (status?: AttendanceStatus, isSunday?: boolean) => {
    if (isSunday || status === 'weekend') return 'S';
    switch (status) {
      case 'present': return 'P';
      case 'late': return 'L';
      case 'absent': return 'A';
      case 'leave': return 'LV';
      case 'half-day': return 'HD';
      default: return '·';
    }
  };

  const handleExportCSV = () => {
    const headers = ['Date', 'Emp Code', 'Employee', 'Division', 'Department', 'Punch In', 'Punch Out', 'Total Hours', 'GPS Location', 'Status'];
    const rows = logRecords.map((r) => {
      const emp = empMap.get(r.employeeId);
      return [
        r.date,
        emp?.empCode ?? '',
        emp?.name ?? '',
        emp?.division ?? '',
        emp?.department ?? '',
        formatTime12h(r.punchInTime),
        formatTime12h(r.punchOutTime),
        formatHours(r.totalHours),
        r.punchInGeo ? `${r.punchInGeo.latitude}, ${r.punchInGeo.longitude}` : '',
        r.status.toUpperCase(),
      ];
    });
    downloadCSV(`WorldBuilding_Attendance_${month}.csv`, headers, rows);
  };

  const handleExportPDF = () => {
    generateAttendanceReportPDF(
      `Attendance Log (${formatMonthLabel(month)})`,
      `Records: ${logRecords.length}`,
      logRecords,
      empMap
    );
  };

  return (
    <div className="space-y-5">
      {/* Header Controls */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-xl font-extrabold text-[#111114]">Attendance Tracking</h2>
          <p className="text-sm text-slate-500">
            {formatMonthLabel(month)} • Shift {formatTime12h(state.shiftSettings.shiftStart)} (+{state.shiftSettings.graceMinutes}m grace)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {currentUser && (
            <button
              onClick={() => setCameraMode(todayRecord?.punchInTime && !todayRecord?.punchOutTime ? 'out' : 'in')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white shadow-sm cursor-pointer ${
                todayRecord?.punchInTime && !todayRecord?.punchOutTime
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              <Camera className="h-4 w-4" />
              {todayRecord?.punchInTime && !todayRecord?.punchOutTime ? 'Punch Out' : 'Punch In'}
            </button>
          )}

          <div className="flex rounded-xl border border-slate-200 bg-white p-1">
            <button
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                viewMode === 'grid' ? 'bg-[#0d0d10] text-[#f0c040]' : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              <Grid3X3 className="h-3.5 w-3.5" /> Monthly Grid
            </button>
            <button
              onClick={() => setViewMode('log')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                viewMode === 'log' ? 'bg-[#0d0d10] text-[#f0c040]' : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              <List className="h-3.5 w-3.5" /> Detailed Log
            </button>
          </div>

          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" /> CSV
          </button>
          <button
            onClick={handleExportPDF}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5 text-rose-600" /> PDF
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      {!isStaff && (
        <div className="card-elevated p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search employee name, code or dept..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs outline-none focus:border-blue-500 focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isManager && (
              <select
                value={divisionFilter}
                onChange={(e) => {
                  setDivisionFilter(e.target.value as 'ALL' | Division);
                  setDepartmentFilter('ALL');
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-blue-500"
              >
                <option value="ALL">All Divisions</option>
                <option value="IT Team">IT Team</option>
                <option value="Non-IT Team">Non-IT Team</option>
              </select>
            )}
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-blue-500"
            >
              <option value="ALL">All Departments</option>
              {departmentOptions.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
            {viewMode === 'log' && (
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-blue-500"
              >
                <option value="ALL">All Statuses</option>
                <option value="present">Present</option>
                <option value="late">Late</option>
                <option value="absent">Absent</option>
                <option value="leave">Leave</option>
                <option value="half-day">Half Day</option>
              </select>
            )}
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-600">
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-emerald-500" /> Present (P)</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-amber-400" /> Late (L)</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-rose-500" /> Absent (A)</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-blue-500" /> Leave (LV)</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-violet-500" /> Half Day (HD)</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-slate-200" /> Sunday (S)</span>
      </div>

      {/* MONTHLY ATTENDANCE GRID */}
      {viewMode === 'grid' && (
        <div className="card-elevated overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-[#0d0d10] text-white">
                  <th className="sticky left-0 z-20 min-w-[190px] bg-[#0d0d10] px-3 py-3 text-left font-bold border-r border-white/10">
                    Employee
                  </th>
                  {dayNumbers.map((d) => {
                    const ds = `${month}-${String(d).padStart(2, '0')}`;
                    const dow = new Date(ds + 'T00:00:00').getDay();
                    const isSun = dow === 0;
                    const isToday = ds === todayStr;
                    return (
                      <th
                        key={d}
                        className={`min-w-[30px] px-1 py-2 text-center font-semibold border-r border-white/5 ${
                          isToday ? 'bg-[#d4a017] text-[#0d0d10]' : isSun ? 'bg-[#1f1f26] text-[#f0c040]/80' : ''
                        }`}
                      >
                        <div>{d}</div>
                        <div className="text-[9px] font-normal opacity-75">
                          {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'][dow]}
                        </div>
                      </th>
                    );
                  })}
                  <th className="min-w-[34px] bg-emerald-700 px-1.5 py-2 text-center font-bold">P</th>
                  <th className="min-w-[34px] bg-amber-600 px-1.5 py-2 text-center font-bold">L</th>
                  <th className="min-w-[34px] bg-rose-700 px-1.5 py-2 text-center font-bold">A</th>
                  <th className="min-w-[36px] bg-blue-700 px-1.5 py-2 text-center font-bold">LV</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEmployees.map((emp) => {
                  let pCount = 0;
                  let lCount = 0;
                  let aCount = 0;
                  let lvCount = 0;

                  return (
                    <tr key={emp.id} className="hover:bg-blue-50/30 transition">
                      <td className="sticky left-0 z-10 bg-white px-3 py-2.5 border-r border-slate-200">
                        <div className="flex items-center gap-2.5">
                          <div
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                            style={{ backgroundColor: emp.avatarColor }}
                          >
                            {emp.initials}
                          </div>
                          <div className="min-w-0">
                            <div className="truncate font-bold text-slate-900">{emp.name}</div>
                            <div className="truncate text-[10px] text-slate-500">{emp.department}</div>
                          </div>
                        </div>
                      </td>
                      {dayNumbers.map((d) => {
                        const ds = `${month}-${String(d).padStart(2, '0')}`;
                        const isSun = new Date(ds + 'T00:00:00').getDay() === 0;
                        const rec = attendanceLookup.get(`${emp.id}__${ds}`);
                        if (rec?.status === 'present') pCount += 1;
                        if (rec?.status === 'late') { pCount += 1; lCount += 1; }
                        if (rec?.status === 'absent') aCount += 1;
                        if (rec?.status === 'leave' || rec?.status === 'half-day') lvCount += 1;

                        const title = rec
                          ? `${emp.name} • ${formatDateShort(ds)} • ${rec.status.toUpperCase()}${rec.punchInTime ? ` (${formatTime12h(rec.punchInTime)} - ${formatTime12h(rec.punchOutTime)})` : ''}`
                          : `${emp.name} • ${formatDateShort(ds)}`;

                        return (
                          <td key={d} className="p-0.5 text-center border-r border-slate-100" title={title}>
                            <div
                              className={`mx-auto flex h-6 w-6 items-center justify-center rounded-md text-[9.5px] font-bold ${cellStyle(rec?.status, isSun)}`}
                            >
                              {cellShort(rec?.status, isSun)}
                            </div>
                          </td>
                        );
                      })}
                      <td className="bg-emerald-50 text-center font-extrabold text-emerald-700">{pCount}</td>
                      <td className="bg-amber-50 text-center font-extrabold text-amber-700">{lCount}</td>
                      <td className="bg-rose-50 text-center font-extrabold text-rose-700">{aCount}</td>
                      <td className="bg-blue-50 text-center font-extrabold text-blue-700">{lvCount}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* DETAILED ATTENDANCE LOG TABLE */}
      {viewMode === 'log' && (
        <div className="card-elevated overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#f8fafc] border-b border-slate-200 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Employee &amp; Dept</th>
                  <th className="px-4 py-3">Punch In</th>
                  <th className="px-4 py-3">Punch Out</th>
                  <th className="px-4 py-3">Total Hours</th>
                  <th className="px-4 py-3">GPS Location</th>
                  <th className="px-4 py-3 text-center">Selfies (In / Out)</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logRecords.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-400">
                      <Download className="mx-auto mb-2 h-6 w-6 opacity-40" />
                      No attendance logs match the selected filters.
                    </td>
                  </tr>
                ) : (
                  logRecords.slice(0, 60).map((r) => {
                    const emp = empMap.get(r.employeeId);
                    if (!emp) return null;
                    return (
                      <tr key={r.id} className="hover:bg-slate-50/70 transition">
                        <td className="px-4 py-3 font-semibold text-slate-800 whitespace-nowrap">
                          {formatDateShort(r.date)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">{emp.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {emp.department} • <span className="text-slate-400">{emp.division}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-800 whitespace-nowrap">
                          {formatTime12h(r.punchInTime)}
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-800 whitespace-nowrap">
                          {formatTime12h(r.punchOutTime)}
                        </td>
                        <td className="px-4 py-3 font-bold text-[#111114] whitespace-nowrap">
                          {r.totalHours ? formatHours(r.totalHours) : r.punchInTime ? 'Active' : '—'}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {r.punchInGeo ? (
                            <a
                              href={getGoogleMapsUrl(r.punchInGeo.latitude, r.punchInGeo.longitude)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                            >
                              <MapPin className="h-3 w-3" />
                              {r.punchInGeo.officeName} ({r.punchInGeo.distanceMeters}m)
                              <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-center gap-1.5">
                            {r.punchInSelfie ? (
                              <button
                                onClick={() =>
                                  setSelfiePreview({
                                    src: r.punchInSelfie!,
                                    title: `${emp.name} — Punch In`,
                                    subtitle: `${formatDateShort(r.date)} • ${formatTime12h(r.punchInTime)}`,
                                  })
                                }
                                className="overflow-hidden rounded-lg ring-2 ring-emerald-200 hover:ring-emerald-500 cursor-pointer"
                                title="View Punch-In selfie"
                              >
                                <img src={r.punchInSelfie} alt="In" className="h-8 w-8 object-cover" />
                              </button>
                            ) : (
                              <span className="h-8 w-8 rounded-lg bg-slate-100 flex items-center justify-center text-[9px] text-slate-400">—</span>
                            )}
                            {r.punchOutSelfie ? (
                              <button
                                onClick={() =>
                                  setSelfiePreview({
                                    src: r.punchOutSelfie!,
                                    title: `${emp.name} — Punch Out`,
                                    subtitle: `${formatDateShort(r.date)} • ${formatTime12h(r.punchOutTime)}`,
                                  })
                                }
                                className="overflow-hidden rounded-lg ring-2 ring-blue-200 hover:ring-blue-500 cursor-pointer"
                                title="View Punch-Out selfie"
                              >
                                <img src={r.punchOutSelfie} alt="Out" className="h-8 w-8 object-cover" />
                              </button>
                            ) : (
                              <span className="h-8 w-8 rounded-lg bg-slate-100 flex items-center justify-center text-[9px] text-slate-400">—</span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <StatusBadge status={r.status} />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          {logRecords.length > 60 && (
            <div className="border-t border-slate-100 bg-slate-50 px-4 py-2.5 text-xs text-slate-500 text-center">
              Showing latest 60 of {logRecords.length} records. Export CSV or PDF for the complete month.
            </div>
          )}
        </div>
      )}

      {cameraMode && currentUser && (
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

      {selfiePreview && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
          onClick={() => setSelfiePreview(null)}
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <div>
                <div className="text-sm font-bold text-slate-900">{selfiePreview.title}</div>
                <div className="text-xs text-slate-500">{selfiePreview.subtitle}</div>
              </div>
              <button onClick={() => setSelfiePreview(null)} className="rounded-lg p-1.5 hover:bg-slate-100 cursor-pointer">
                <X className="h-4.5 w-4.5 text-slate-500" />
              </button>
            </div>
            <img src={selfiePreview.src} alt={selfiePreview.title} className="w-full rounded-xl object-cover aspect-square" />
          </div>
        </div>
      )}
    </div>
  );
};
