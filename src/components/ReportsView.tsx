import React, { useMemo } from 'react';
import { BarChart3, Clock, FileSpreadsheet, FileText, Users, Wallet } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { downloadCSV, formatHours, formatINR, formatMonthLabel, formatTime12h } from '../utils/format';
import { generateAttendanceReportPDF, generatePaySlipPDF, generatePayrollReportPDF } from '../utils/pdf';
import { isCEOOrAdmin } from '../utils/rbac';

export const ReportsView: React.FC = () => {
  const { state, currentUser, computePayrollRows } = useApp();
  const isStaff = currentUser?.role === 'staff';
  const isCEO = isCEOOrAdmin(currentUser);
  const month = state.selectedMonth;

  const empMap = useMemo(() => new Map(state.employees.map((e) => [e.id, e])), [state.employees]);

  const monthRecords = useMemo(() => {
    return state.attendance.filter((r) => {
      if (!r.date.startsWith(month) || r.status === 'weekend') return false;
      if (isStaff && currentUser) return r.employeeId === currentUser.id;
      return true;
    });
  }, [state.attendance, month, isStaff, currentUser]);

  const lateRecords = useMemo(
    () => monthRecords.filter((r) => r.status === 'late').sort((a, b) => b.date.localeCompare(a.date)),
    [monthRecords]
  );

  // Strictly scoped by RBAC in AppContext: CEO gets all rows; Manager & Staff get ONLY their own row.
  const payrollRows = useMemo(() => {
    return computePayrollRows(month);
  }, [computePayrollRows, month]);

  const deptStats = useMemo(() => {
    const groups = new Map<string, { dept: string; Present: number; Late: number; Absent: number; Leave: number }>();
    for (const r of monthRecords) {
      const emp = empMap.get(r.employeeId);
      if (!emp) continue;
      const g = groups.get(emp.department) ?? { dept: emp.department, Present: 0, Late: 0, Absent: 0, Leave: 0 };
      if (r.status === 'present') g.Present += 1;
      else if (r.status === 'late') g.Late += 1;
      else if (r.status === 'absent') g.Absent += 1;
      else if (r.status === 'leave' || r.status === 'half-day') g.Leave += 1;
      groups.set(emp.department, g);
    }
    return Array.from(groups.values());
  }, [monthRecords, empMap]);

  const exportAttendanceCSV = () => {
    downloadCSV(
      `WorldBuilding_Attendance_Report_${month}.csv`,
      ['Date', 'Emp Code', 'Employee', 'Division', 'Department', 'In Time', 'Out Time', 'Hours', 'Status'],
      monthRecords.map((r) => {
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
          r.status.toUpperCase(),
        ];
      })
    );
  };

  const exportLateCSV = () => {
    downloadCSV(
      `WorldBuilding_Late_Marks_${month}.csv`,
      ['Date', 'Emp Code', 'Employee', 'Department', 'Punch In Time', 'Branch'],
      lateRecords.map((r) => {
        const emp = empMap.get(r.employeeId);
        return [
          r.date,
          emp?.empCode ?? '',
          emp?.name ?? '',
          emp?.department ?? '',
          formatTime12h(r.punchInTime),
          r.punchInGeo?.officeName ?? '',
        ];
      })
    );
  };

  const exportPayrollCSV = () => {
    downloadCSV(
      `WorldBuilding_Payroll_Report_${month}.csv`,
      ['Code', 'Employee', 'Department', 'Payable Days', 'Gross', 'Deductions', 'Net Pay'],
      payrollRows.map((p) => [
        p.employee.empCode,
        p.employee.name,
        p.employee.department,
        p.payableDays,
        p.grossEarnings,
        p.totalDeductions,
        p.netPay,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-[#111114]">Reports &amp; Exports</h2>
        <p className="text-sm text-slate-500">
          Generate CSV &amp; PDF exports for {formatMonthLabel(month)} across IT &amp; Non-IT teams.
        </p>
      </div>

      {/* Export Action Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card-elevated p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200">
              <Users className="h-5 w-5" />
            </div>
            <h3 className="mt-3 text-base font-bold text-[#111114]">Attendance Report</h3>
            <p className="mt-1 text-xs text-slate-500">
              Complete log of check-ins, check-outs, total worked hours, GPS stamps &amp; status ({monthRecords.length} rows).
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={exportAttendanceCSV} className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer">
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" /> CSV
            </button>
            <button
              onClick={() => generateAttendanceReportPDF(`Attendance Report (${formatMonthLabel(month)})`, `${monthRecords.length} entries`, monthRecords, empMap)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0d0d10] py-2 text-xs font-bold text-[#f0c040] hover:bg-[#1f1f26] cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5" /> PDF
            </button>
          </div>
        </div>

        <div className="card-elevated p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700 border border-amber-200">
              <Clock className="h-5 w-5" />
            </div>
            <h3 className="mt-3 text-base font-bold text-[#111114]">Late Marks Report</h3>
            <p className="mt-1 text-xs text-slate-500">
              All punch-ins recorded after the shift grace period cutoff ({lateRecords.length} late entries).
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={exportLateCSV} className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer">
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" /> CSV
            </button>
            <button
              onClick={() => generateAttendanceReportPDF(`Late Marks Report (${formatMonthLabel(month)})`, `${lateRecords.length} late arrivals`, lateRecords, empMap)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-600 py-2 text-xs font-bold text-white hover:bg-amber-700 cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5" /> PDF
            </button>
          </div>
        </div>

        <div className="card-elevated p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700 border border-blue-200">
              <Wallet className="h-5 w-5" />
            </div>
            <h3 className="mt-3 text-base font-bold text-[#111114]">
              {isCEO ? 'Payroll Summary' : 'My Payslip Summary'}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              {isCEO
                ? `Department-wise earnings, PF/PT, unpaid leave deductions & net pay (${formatINR(payrollRows.reduce((s, r) => s + r.netPay, 0))}).`
                : `Private personal summary — strictly your own salary slip (${payrollRows[0] ? formatINR(payrollRows[0].netPay) : '—'}).`}
            </p>
          </div>
          <div className="flex gap-2">
            {isCEO ? (
              <>
                <button onClick={exportPayrollCSV} className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer">
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" /> CSV
                </button>
                <button
                  onClick={() => generatePayrollReportPDF(payrollRows, month, currentUser)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#d4a017] to-[#f0c040] py-2 text-xs font-bold text-[#0d0d10] hover:brightness-105 cursor-pointer"
                >
                  <FileText className="h-3.5 w-3.5" /> PDF
                </button>
              </>
            ) : (
              <button
                onClick={() => {
                  const mine = payrollRows[0];
                  if (!mine) return;
                  const office = state.offices.find((o) => o.id === mine.employee.officeId);
                  generatePaySlipPDF(mine, month, office, currentUser);
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#d4a017] to-[#f0c040] py-2 text-xs font-bold text-[#0d0d10] hover:brightness-105 cursor-pointer"
              >
                <FileText className="h-3.5 w-3.5" /> Download My PDF Slip
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Department Attendance Comparison Chart */}
      <div className="card-elevated p-5">
        <div className="flex items-center gap-2 mb-4">
          <BarChart3 className="h-5 w-5 text-[#b8860b]" />
          <h3 className="text-base font-bold text-[#111114]">Department-wise Monthly Attendance Summary</h3>
        </div>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={deptStats} margin={{ top: 10, right: 20, left: -10, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" vertical={false} />
              <XAxis dataKey="dept" tick={{ fontSize: 11, fontWeight: 600, fill: '#334155' }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="Present" fill="#10b981" radius={[5, 5, 0, 0]} />
              <Bar dataKey="Late" fill="#f59e0b" radius={[5, 5, 0, 0]} />
              <Bar dataKey="Leave" fill="#3b82f6" radius={[5, 5, 0, 0]} />
              <Bar dataKey="Absent" fill="#ef4444" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
