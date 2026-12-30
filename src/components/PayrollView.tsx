import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import type { Division } from '../types';
import { useApp } from '../context/AppContext';
import { BrandLogo } from './BrandLogo';
import { StatusBadge } from './StatusBadge';
import { downloadCSV, formatINR, formatMonthLabel, numberToWordsINR } from '../utils/format';
import { generatePaySlipPDF, generatePayrollReportPDF, type PayrollSummaryRow } from '../utils/pdf';
import { AuthorizationError, canViewEmployeeFinancials, isCEOOrAdmin } from '../utils/rbac';

export const PayrollView: React.FC = () => {
  const {
    state,
    currentUser,
    computePayrollRows,
    getPaySlipForEmployee,
    updatePayrollAdjustment,
    togglePayrollFinalized,
    finalizeAllPayroll,
    notify,
  } = useApp();

  if (!currentUser) return null;

  const isCEO = isCEOOrAdmin(currentUser);

  const [divisionFilter, setDivisionFilter] = useState<'ALL' | Division>('ALL');
  const [slipModalRow, setSlipModalRow] = useState<PayrollSummaryRow | null>(null);
  const [forbiddenNotice, setForbiddenNotice] = useState<string | null>(null);
  const lastBlockedKeyRef = useRef<string | null>(null);

  const month = state.selectedMonth;
  // Data layer already enforces RBAC: non-CEO strictly gets ONLY their own record.
  const allRows = useMemo(() => computePayrollRows(month), [computePayrollRows, month]);

  // Block direct URL tampering (e.g., ?employeeId=wb-005 or ?empId=wb-001)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedEmpId = params.get('employeeId') ?? params.get('empId');
    if (requestedEmpId && !canViewEmployeeFinancials(currentUser, requestedEmpId)) {
      const msg = `403 Forbidden: Access to employee "${requestedEmpId}" salary or payslip is restricted to that employee and CEO / Admin only.`;
      setForbiddenNotice(msg);
      const blockKey = `${currentUser.id}::${requestedEmpId}`;
      if (lastBlockedKeyRef.current !== blockKey) {
        lastBlockedKeyRef.current = blockKey;
        notify('403 Forbidden', 'You can only view your own salary slip.', 'error');
      }
    } else {
      lastBlockedKeyRef.current = null;
      setForbiddenNotice(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser.id, currentUser.role]);

  const visibleRows = useMemo(() => {
    if (!isCEO) {
      return allRows.filter((r) => r.employee.id === currentUser.id);
    }
    return allRows.filter((r) => (divisionFilter === 'ALL' ? true : r.employee.division === divisionFilter));
  }, [allRows, isCEO, currentUser, divisionFilter]);

  const totals = useMemo(() => {
    return visibleRows.reduce(
      (acc, r) => ({
        gross: acc.gross + r.grossEarnings,
        deductions: acc.deductions + r.totalDeductions,
        net: acc.net + r.netPay,
        finalized: acc.finalized + (r.finalized ? 1 : 0),
      }),
      { gross: 0, deductions: 0, net: 0, finalized: 0 }
    );
  }, [visibleRows]);

  const getOffice = (officeId: string) => state.offices.find((o) => o.id === officeId);

  const handleDownloadSlip = (targetEmpId: string) => {
    try {
      const authorizedRow = getPaySlipForEmployee(targetEmpId, month);
      generatePaySlipPDF(authorizedRow, month, getOffice(authorizedRow.employee.officeId), currentUser);
    } catch (err) {
      const msg = err instanceof AuthorizationError ? err.message : 'Unable to generate payslip.';
      setForbiddenNotice(msg);
      notify('403 Forbidden', msg, 'error');
    }
  };

  const handleExportCSV = () => {
    if (!isCEO) {
      notify('403 Forbidden', 'Bulk payroll exports are restricted to CEO / Admin only.', 'error');
      return;
    }
    const headers = [
      'Emp Code', 'Name', 'Division', 'Department', 'Working Days', 'Payable Days',
      'Basic', 'HRA', 'Incentives', 'Gross', 'PF', 'PT', 'Leave Deduction', 'Other Deductions', 'Net Pay', 'Status',
    ];
    const rows = visibleRows.map((r) => [
      r.employee.empCode,
      r.employee.name,
      r.employee.division,
      r.employee.department,
      r.workingDays,
      r.payableDays,
      r.basic,
      r.hra,
      r.incentives,
      r.grossEarnings,
      r.pf,
      r.pt,
      r.leaveDeduction,
      r.otherDeductions,
      r.netPay,
      r.finalized ? 'FINALIZED' : 'DRAFT',
    ]);
    downloadCSV(`WorldBuilding_Payroll_${month}.csv`, headers, rows);
  };

  return (
    <div className="space-y-6">
      {forbiddenNotice && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-300 bg-rose-50 p-4 text-xs text-rose-900">
          <ShieldAlert className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <div className="font-bold text-sm text-rose-800">Access Restricted (403 Forbidden)</div>
            <div className="mt-0.5">{forbiddenNotice}</div>
          </div>
          <button
            onClick={() => setForbiddenNotice(null)}
            className="rounded-lg p-1 text-rose-500 hover:bg-rose-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-extrabold text-[#111114]">
              {isCEO ? 'Payroll Dashboard & PDF Pay Slips' : 'My Payslips'}
            </h2>
            {!isCEO && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#d4a017]/40 bg-[#fef9e7] px-2.5 py-0.5 text-[11px] font-bold text-[#8a6508]">
                <ShieldCheck className="h-3.5 w-3.5" /> Private • Only You &amp; CEO
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500">
            {isCEO
              ? `${formatMonthLabel(month)} • Full CEO / Admin access synced with attendance & approved leaves.`
              : `${formatMonthLabel(month)} • Showing strictly your own salary slip (${currentUser.empCode}).`}
          </p>
        </div>

        {isCEO && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={divisionFilter}
              onChange={(e) => setDivisionFilter(e.target.value as 'ALL' | Division)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none"
            >
              <option value="ALL">All Divisions</option>
              <option value="IT Team">IT Team</option>
              <option value="Non-IT Team">Non-IT Team</option>
            </select>
            <button
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" /> CSV
            </button>
            <button
              onClick={() => generatePayrollReportPDF(visibleRows, month, currentUser)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5 text-rose-600" /> PDF Summary
            </button>
            <button
              onClick={() => finalizeAllPayroll(month)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5" /> Finalize All
            </button>
          </div>
        )}
      </div>

      {/* Personal Pay Slip Card (Strictly scoped for Manager, IT Staff & Non-IT Staff) */}
      {!isCEO && visibleRows[0] ? (
        <div className="mx-auto max-w-2xl card-elevated overflow-hidden">
          <div className="bg-gradient-to-br from-[#070709] via-[#111114] to-[#282213] p-6 text-white flex flex-wrap items-center justify-between gap-4 border-b border-[#d4a017]/30">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#f0c040]">
                Net Payable • {formatMonthLabel(month)}
              </div>
              <div className="mt-1 text-4xl font-extrabold">{formatINR(visibleRows[0].netPay)}</div>
              <div className="mt-1 text-xs text-zinc-300">{numberToWordsINR(visibleRows[0].netPay)}</div>
            </div>
            <button
              onClick={() => handleDownloadSlip(visibleRows[0].employee.id)}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#d4a017] to-[#f0c040] px-5 py-3 text-sm font-bold text-[#0d0d10] shadow-lg hover:brightness-105 cursor-pointer"
            >
              <Download className="h-4.5 w-4.5" />
              Download PDF Slip
            </button>
          </div>

          <div className="p-6 space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                <div className="text-lg font-extrabold text-[#111114]">{visibleRows[0].workingDays}</div>
                <div className="text-[11px] text-slate-500">Working Days</div>
              </div>
              <div className="rounded-xl bg-emerald-50 p-3 border border-emerald-100">
                <div className="text-lg font-extrabold text-emerald-700">{visibleRows[0].presentDays}</div>
                <div className="text-[11px] text-emerald-700">Present Days</div>
              </div>
              <div className="rounded-xl bg-amber-50 p-3 border border-amber-100">
                <div className="text-lg font-extrabold text-amber-700">{visibleRows[0].lateCount}</div>
                <div className="text-[11px] text-amber-700">Late Marks</div>
              </div>
              <div className="rounded-xl bg-rose-50 p-3 border border-rose-100">
                <div className="text-lg font-extrabold text-rose-700">
                  {visibleRows[0].absentDays + visibleRows[0].unpaidLeaveDays}
                </div>
                <div className="text-[11px] text-rose-700">Absent / Unpaid</div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                <div className="text-xs font-bold uppercase tracking-wide text-emerald-700">Earnings</div>
                <div className="flex justify-between"><span className="text-slate-600">Basic Pay</span><strong>{formatINR(visibleRows[0].basic)}</strong></div>
                <div className="flex justify-between"><span className="text-slate-600">HRA</span><strong>{formatINR(visibleRows[0].hra)}</strong></div>
                <div className="flex justify-between"><span className="text-slate-600">Incentives / Bonus</span><strong>{formatINR(visibleRows[0].incentives)}</strong></div>
                <div className="flex justify-between border-t border-slate-100 pt-2 font-extrabold text-[#111114]">
                  <span>Gross Earnings</span><span>{formatINR(visibleRows[0].grossEarnings)}</span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                <div className="text-xs font-bold uppercase tracking-wide text-rose-700">Deductions</div>
                <div className="flex justify-between"><span className="text-slate-600">PF</span><strong>{formatINR(visibleRows[0].pf)}</strong></div>
                <div className="flex justify-between"><span className="text-slate-600">PT</span><strong>{formatINR(visibleRows[0].pt)}</strong></div>
                <div className="flex justify-between"><span className="text-slate-600">Leave / Absent Ded.</span><strong>{formatINR(visibleRows[0].leaveDeduction)}</strong></div>
                <div className="flex justify-between border-t border-slate-100 pt-2 font-extrabold text-rose-700">
                  <span>Total Deductions</span><span>{formatINR(visibleRows[0].totalDeductions)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Admin Summary KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card-elevated p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Total Gross Earnings</div>
              <div className="mt-1 text-2xl font-extrabold text-[#111114]">{formatINR(totals.gross)}</div>
            </div>
            <div className="card-elevated p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Total Deductions</div>
              <div className="mt-1 text-2xl font-extrabold text-rose-600">{formatINR(totals.deductions)}</div>
            </div>
            <div className="card-elevated p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Net Payroll Payout</div>
              <div className="mt-1 text-2xl font-extrabold text-emerald-700">{formatINR(totals.net)}</div>
            </div>
            <div className="card-elevated p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Slips Finalized</div>
              <div className="mt-1 text-2xl font-extrabold text-blue-700">
                {totals.finalized} / {visibleRows.length}
              </div>
            </div>
          </div>

          {/* Payroll Table */}
          <div className="card-elevated overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-[#0d0d10] text-[#f0c040] text-[11px] font-bold uppercase">
                    <th className="px-4 py-3">Employee</th>
                    <th className="px-3 py-3 text-center">Payable Days</th>
                    <th className="px-3 py-3 text-right">Basic</th>
                    <th className="px-3 py-3 text-right">HRA</th>
                    <th className="px-3 py-3 text-right">Bonus / Incent.</th>
                    <th className="px-3 py-3 text-right">PF + PT</th>
                    <th className="px-3 py-3 text-right">Leave Ded.</th>
                    <th className="px-3 py-3 text-right">Net Pay</th>
                    <th className="px-3 py-3 text-center">Status</th>
                    <th className="px-4 py-3 text-right">Pay Slip</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleRows.map((row) => (
                    <tr key={row.employee.id} className="hover:bg-blue-50/30 transition">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                            style={{ backgroundColor: row.employee.avatarColor }}
                          >
                            {row.employee.initials}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900">{row.employee.name}</div>
                            <div className="text-[10.5px] text-slate-500">
                              {row.employee.empCode} • {row.employee.department}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-center whitespace-nowrap">
                        <div className="font-bold text-slate-800">
                          {row.payableDays} / {row.workingDays}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {row.lateCount} late • {row.absentDays + row.unpaidLeaveDays} LOP
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right font-medium text-slate-700 whitespace-nowrap">
                        {formatINR(row.basic)}
                      </td>
                      <td className="px-3 py-3 text-right font-medium text-slate-700 whitespace-nowrap">
                        {formatINR(row.hra)}
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        {isCEO && !row.finalized ? (
                          <input
                            type="number"
                            min={0}
                            step={500}
                            value={row.incentives}
                            onChange={(e) =>
                              updatePayrollAdjustment(
                                row.employee.id,
                                month,
                                Math.max(0, Number(e.target.value) || 0),
                                row.otherDeductions - row.employee.salary.otherDeductions
                              )
                            }
                            className="w-22 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-right text-xs font-bold text-emerald-700 outline-none focus:border-blue-500 focus:bg-white"
                          />
                        ) : (
                          <span className="font-semibold text-emerald-700">{formatINR(row.incentives)}</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-medium text-rose-600 whitespace-nowrap">
                        {formatINR(row.pf + row.pt)}
                      </td>
                      <td className="px-3 py-3 text-right font-medium text-rose-600 whitespace-nowrap">
                        {formatINR(row.leaveDeduction)}
                      </td>
                      <td className="px-3 py-3 text-right text-sm font-extrabold text-[#111114] whitespace-nowrap">
                        {formatINR(row.netPay)}
                      </td>
                      <td className="px-3 py-3 text-center whitespace-nowrap">
                        {isCEO ? (
                          <button
                            onClick={() => togglePayrollFinalized(row.employee.id, month, !row.finalized)}
                            className="cursor-pointer"
                            title="Click to toggle Finalized/Draft"
                          >
                            <StatusBadge status={row.finalized ? 'finalized' : 'draft'} />
                          </button>
                        ) : (
                          <StatusBadge status={row.finalized ? 'finalized' : 'draft'} />
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => setSlipModalRow(row)}
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                            title="Preview salary slip"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => handleDownloadSlip(row.employee.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#0d0d10] px-2.5 py-1.5 text-[11px] font-bold text-[#f0c040] hover:bg-[#1f1f26] cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" /> PDF
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Salary Slip Preview Modal */}
      {slipModalRow && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
          onClick={() => setSlipModalRow(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#0d0d10] px-6 py-4 text-white border-b border-[#d4a017]/30">
              <BrandLogo variant="light" />
              <div className="flex items-center gap-3">
                <div className="text-right hidden sm:block">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#f0c040]">Salary Slip</div>
                  <div className="text-xs text-zinc-300">{formatMonthLabel(month)}</div>
                </div>
                <button onClick={() => setSlipModalRow(null)} className="rounded-lg p-1.5 hover:bg-white/10 cursor-pointer">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-xl bg-slate-50 p-4 border border-slate-200 text-xs">
                <div><span className="text-slate-400">Employee</span><div className="font-bold text-slate-900">{slipModalRow.employee.name}</div></div>
                <div><span className="text-slate-400">Code</span><div className="font-bold text-slate-900">{slipModalRow.employee.empCode}</div></div>
                <div><span className="text-slate-400">Division</span><div className="font-bold text-slate-900">{slipModalRow.employee.division}</div></div>
                <div><span className="text-slate-400">Department</span><div className="font-bold text-slate-900">{slipModalRow.employee.department}</div></div>
                <div><span className="text-slate-400">Payable Days</span><div className="font-bold text-emerald-700">{slipModalRow.payableDays} / {slipModalRow.workingDays}</div></div>
                <div><span className="text-slate-400">Status</span><div><StatusBadge status={slipModalRow.finalized ? 'finalized' : 'draft'} /></div></div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  <div className="bg-[#f6f5f0] px-4 py-2 font-bold text-[#111114]">Earnings</div>
                  <div className="p-4 space-y-2">
                    <div className="flex justify-between"><span>Basic Pay</span><strong>{formatINR(slipModalRow.basic)}</strong></div>
                    <div className="flex justify-between"><span>HRA</span><strong>{formatINR(slipModalRow.hra)}</strong></div>
                    <div className="flex justify-between"><span>Incentives / Bonus</span><strong>{formatINR(slipModalRow.incentives)}</strong></div>
                    <div className="flex justify-between border-t border-slate-200 pt-2 font-extrabold text-sm text-[#111114]">
                      <span>Gross</span><span>{formatINR(slipModalRow.grossEarnings)}</span>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  <div className="bg-[#f6f5f0] px-4 py-2 font-bold text-[#111114]">Deductions</div>
                  <div className="p-4 space-y-2">
                    <div className="flex justify-between"><span>Provident Fund (PF)</span><strong>{formatINR(slipModalRow.pf)}</strong></div>
                    <div className="flex justify-between"><span>Professional Tax (PT)</span><strong>{formatINR(slipModalRow.pt)}</strong></div>
                    <div className="flex justify-between"><span>Leave / Absent Ded.</span><strong>{formatINR(slipModalRow.leaveDeduction)}</strong></div>
                    <div className="flex justify-between border-t border-slate-200 pt-2 font-extrabold text-sm text-rose-700">
                      <span>Total Ded.</span><span>{formatINR(slipModalRow.totalDeductions)}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-emerald-800">
                    <CheckCircle2 className="h-4 w-4" /> Net Payable Salary
                  </div>
                  <div className="text-[11px] text-slate-600 mt-0.5">{numberToWordsINR(slipModalRow.netPay)}</div>
                </div>
                <div className="text-2xl font-extrabold text-emerald-700">{formatINR(slipModalRow.netPay)}</div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setSlipModalRow(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Close
                </button>
                <button
                  onClick={() => handleDownloadSlip(slipModalRow.employee.id)}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#d4a017] to-[#f0c040] px-5 py-2.5 text-xs font-bold text-[#0d0d10] hover:brightness-105 cursor-pointer"
                >
                  <Wallet className="h-4 w-4" /> Download PDF Pay Slip
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
