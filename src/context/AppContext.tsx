import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type {
  AppState,
  AttendanceRecord,
  Employee,
  ExpenseCategory,
  ExpenseClaim,
  ExpenseStatus,
  GeoStamp,
  LeaveDuration,
  LeaveRequest,
  LeaveType,
  OfficeLocation,
  RequestStatus,
  ShiftSettings,
} from '../types';
import { createSeedState } from '../data/seed';
import {
  computeHoursBetween,
  getDaysInMonth,
  getLocalTimeString,
  getLocalTodayString,
  timeStringToMinutes,
} from '../utils/format';
import type { PayrollSummaryRow } from '../utils/pdf';
import {
  AuthorizationError,
  assertCompanyPayrollAccess,
  assertFinancialAccess,
  isCEOOrAdmin,
} from '../utils/rbac';

const STORAGE_KEY = 'world_building_hrm_state_v5';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  type: 'success' | 'error' | 'warning' | 'info';
}

interface AppContextValue {
  state: AppState;
  currentUser: Employee | null;
  todayStr: string;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  notify: (title: string, description?: string, type?: ToastMessage['type']) => void;
  // Auth
  loginWithCredentials: (email: string, password: string) => boolean;
  loginAsEmployee: (employeeId: string) => void;
  logout: () => void;
  // Filters
  setSelectedMonth: (month: string) => void;
  // Attendance
  punchIn: (employeeId: string, selfieDataUrl: string, geo: GeoStamp) => AttendanceRecord;
  punchOut: (employeeId: string, selfieDataUrl: string, geo: GeoStamp) => AttendanceRecord | null;
  // Leaves
  applyLeave: (payload: {
    employeeId: string;
    leaveType: LeaveType;
    duration: LeaveDuration;
    startDate: string;
    endDate: string;
    reason: string;
  }) => void;
  reviewLeave: (leaveId: string, decision: Exclude<RequestStatus, 'pending'>, note?: string) => void;
  // Expenses
  submitExpense: (payload: {
    employeeId: string;
    category: ExpenseCategory;
    amount: number;
    date: string;
    remarks: string;
    receiptImage?: string;
    receiptName?: string;
  }) => void;
  reviewExpense: (expenseId: string, status: Exclude<ExpenseStatus, 'pending'>, note?: string) => void;
  updateExpenseLimit: (category: ExpenseCategory, maxAmount: number) => void;
  // Offices & Shift
  saveOffice: (office: OfficeLocation) => void;
  deleteOffice: (officeId: string) => void;
  updateShiftSettings: (settings: ShiftSettings) => void;
  // Employees
  saveEmployee: (employee: Employee) => void;
  toggleEmployeeActive: (employeeId: string) => void;
  // Payroll
  updatePayrollAdjustment: (employeeId: string, month: string, incentives: number, extraDeductions: number) => void;
  togglePayrollFinalized: (employeeId: string, month: string, finalized: boolean) => void;
  finalizeAllPayroll: (month: string) => void;
  computePayrollRows: (month: string) => PayrollSummaryRow[];
  getPaySlipForEmployee: (employeeId: string, month: string) => PayrollSummaryRow;
  // Reset
  resetDemoData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed && Array.isArray(parsed.employees) && parsed.employees.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage read errors and fall back to seed state
  }
  return createSeedState();
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>(loadInitialState);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const todayStr = getLocalTodayString();

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors (e.g., very large uploaded receipts)
    }
  }, [state]);

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const notify = (title: string, description?: string, type: ToastMessage['type'] = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, description, type }]);
    window.setTimeout(() => {
      dismissToast(id);
    }, 4200);
  };

  const currentUser = useMemo(
    () => state.employees.find((e) => e.id === state.currentUserId) ?? null,
    [state.employees, state.currentUserId]
  );

  const loginWithCredentials = (email: string, password: string) => {
    const match = state.employees.find(
      (e) => e.email.toLowerCase() === email.trim().toLowerCase() && e.password === password
    );
    if (!match) {
      notify('Invalid credentials', 'Check your email/password or use a quick demo role below.', 'error');
      return false;
    }
    setState((prev) => ({ ...prev, currentUserId: match.id }));
    notify(`Welcome back, ${match.name}`, `${match.title} • ${match.division}`, 'success');
    return true;
  };

  const loginAsEmployee = (employeeId: string) => {
    const emp = state.employees.find((e) => e.id === employeeId);
    if (!emp) return;
    setState((prev) => ({ ...prev, currentUserId: employeeId }));
    notify(`Signed in as ${emp.name}`, `${emp.title} (${emp.role.toUpperCase()})`, 'info');
  };

  const logout = () => {
    setState((prev) => ({ ...prev, currentUserId: null }));
  };

  const setSelectedMonth = (month: string) => {
    setState((prev) => ({ ...prev, selectedMonth: month }));
  };

  const punchIn = (employeeId: string, selfieDataUrl: string, geo: GeoStamp): AttendanceRecord => {
    const date = getLocalTodayString();
    const nowTime = getLocalTimeString();
    const cutoffMinutes =
      timeStringToMinutes(state.shiftSettings.shiftStart) + state.shiftSettings.graceMinutes;
    const nowMinutes = timeStringToMinutes(nowTime);
    const isLate = nowMinutes > cutoffMinutes;

    const record: AttendanceRecord = {
      id: `att-${employeeId}-${date}`,
      employeeId,
      date,
      status: isLate ? 'late' : 'present',
      punchInTime: nowTime,
      punchInSelfie: selfieDataUrl,
      punchInGeo: geo,
      notes: isLate ? `Late arrival (after grace cutoff)` : 'On-time check-in',
    };

    setState((prev) => {
      const idx = prev.attendance.findIndex((a) => a.employeeId === employeeId && a.date === date);
      const next = [...prev.attendance];
      if (idx >= 0) {
        next[idx] = { ...next[idx], ...record };
      } else {
        next.push(record);
      }
      return { ...prev, attendance: next };
    });

    notify(
      isLate ? 'Punched In (Marked Late)' : 'Punched In Successfully!',
      `${geo.officeName} • ${geo.distanceMeters}m from center`,
      isLate ? 'warning' : 'success'
    );
    return record;
  };

  const punchOut = (employeeId: string, selfieDataUrl: string, geo: GeoStamp): AttendanceRecord | null => {
    const date = getLocalTodayString();
    const nowTime = getLocalTimeString();
    let updated: AttendanceRecord | null = null;

    setState((prev) => {
      const idx = prev.attendance.findIndex((a) => a.employeeId === employeeId && a.date === date);
      if (idx < 0) return prev;
      const existing = prev.attendance[idx];
      const hours = existing.punchInTime ? computeHoursBetween(existing.punchInTime, nowTime) : 0;
      const status =
        hours > 0 && hours < prev.shiftSettings.halfDayHoursThreshold
          ? 'half-day'
          : existing.status;
      updated = {
        ...existing,
        punchOutTime: nowTime,
        punchOutSelfie: selfieDataUrl,
        punchOutGeo: geo,
        totalHours: hours,
        status,
      };
      const next = [...prev.attendance];
      next[idx] = updated;
      return { ...prev, attendance: next };
    });

    notify('Punched Out Successfully!', `Attendance & total hours recorded at ${geo.officeName}.`, 'success');
    return updated;
  };

  const applyLeave: AppContextValue['applyLeave'] = (payload) => {
    const start = new Date(payload.startDate + 'T00:00:00');
    const end = new Date(payload.endDate + 'T00:00:00');
    let dayCount = 0;
    const cursor = new Date(start);
    while (cursor <= end) {
      if (cursor.getDay() !== 0) dayCount += 1; // exclude Sundays
      cursor.setDate(cursor.getDate() + 1);
    }
    const days = payload.duration === 'Half Day' ? 0.5 : Math.max(1, dayCount);

    const newLeave: LeaveRequest = {
      id: `lv-${Date.now()}`,
      employeeId: payload.employeeId,
      leaveType: payload.leaveType,
      duration: payload.duration,
      startDate: payload.startDate,
      endDate: payload.duration === 'Half Day' ? payload.startDate : payload.endDate,
      days,
      reason: payload.reason.trim(),
      status: 'pending',
      appliedAt: new Date().toISOString(),
    };

    setState((prev) => ({ ...prev, leaves: [newLeave, ...prev.leaves] }));
    notify('Leave Request Submitted', `${payload.leaveType} (${days} day${days === 1 ? '' : 's'}) sent for approval.`);
  };

  const reviewLeave: AppContextValue['reviewLeave'] = (leaveId, decision, note) => {
    const reviewer = currentUser?.name ?? 'Admin';
    setState((prev) => {
      const target = prev.leaves.find((l) => l.id === leaveId);
      if (!target) return prev;

      const updatedLeaves = prev.leaves.map((l) =>
        l.id === leaveId
          ? { ...l, status: decision, reviewedBy: reviewer, reviewedAt: new Date().toISOString(), reviewNote: note }
          : l
      );

      let updatedAttendance = [...prev.attendance];
      if (decision === 'approved') {
        // Sync approved leave automatically into Monthly Attendance Grid
        const d = new Date(target.startDate + 'T00:00:00');
        const end = new Date(target.endDate + 'T00:00:00');
        while (d <= end) {
          if (d.getDay() !== 0) {
            const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
            const existingIdx = updatedAttendance.findIndex(
              (a) => a.employeeId === target.employeeId && a.date === ds
            );
            const leaveEntry: AttendanceRecord = {
              id: `att-${target.employeeId}-${ds}`,
              employeeId: target.employeeId,
              date: ds,
              status: target.duration === 'Half Day' ? 'half-day' : 'leave',
              leaveRequestId: target.id,
              notes: `${target.leaveType}: ${target.reason}`,
            };
            if (existingIdx >= 0) {
              updatedAttendance[existingIdx] = { ...updatedAttendance[existingIdx], ...leaveEntry };
            } else {
              updatedAttendance.push(leaveEntry);
            }
          }
          d.setDate(d.getDate() + 1);
        }
      }

      return { ...prev, leaves: updatedLeaves, attendance: updatedAttendance };
    });

    notify(
      decision === 'approved' ? 'Leave Approved & Synced' : 'Leave Request Rejected',
      decision === 'approved'
        ? 'Monthly Attendance Grid & Payroll updated automatically.'
        : 'Employee has been notified of the rejection.',
      decision === 'approved' ? 'success' : 'warning'
    );
  };

  const submitExpense: AppContextValue['submitExpense'] = (payload) => {
    const limitObj = state.expenseLimits.find((l) => l.category === payload.category);
    const exceedsLimit = limitObj ? payload.amount > limitObj.maxAmount : false;

    const newExpense: ExpenseClaim = {
      id: `exp-${Date.now()}`,
      employeeId: payload.employeeId,
      category: payload.category,
      amount: payload.amount,
      date: payload.date,
      remarks: payload.remarks.trim(),
      receiptImage: payload.receiptImage,
      receiptName: payload.receiptName,
      status: 'pending',
      submittedAt: new Date().toISOString(),
      exceedsLimit,
    };

    setState((prev) => ({ ...prev, expenses: [newExpense, ...prev.expenses] }));
    notify(
      exceedsLimit ? 'Expense Submitted (Above Limit Flagged)' : 'Expense Claim Submitted',
      `${payload.category} • Rs. ${payload.amount.toLocaleString('en-IN')}`,
      exceedsLimit ? 'warning' : 'success'
    );
  };

  const reviewExpense: AppContextValue['reviewExpense'] = (expenseId, status, note) => {
    const reviewer = currentUser?.name ?? 'Admin';
    setState((prev) => ({
      ...prev,
      expenses: prev.expenses.map((ex) =>
        ex.id === expenseId
          ? { ...ex, status, reviewedBy: reviewer, reviewedAt: new Date().toISOString(), reviewNote: note }
          : ex
      ),
    }));
    const labelMap: Record<Exclude<ExpenseStatus, 'pending'>, string> = {
      approved: 'Expense Approved',
      rejected: 'Expense Rejected',
      reimbursed: 'Expense Marked Reimbursed',
    };
    notify(labelMap[status], `Updated by ${reviewer}`, status === 'rejected' ? 'warning' : 'success');
  };

  const updateExpenseLimit = (category: ExpenseCategory, maxAmount: number) => {
    setState((prev) => ({
      ...prev,
      expenseLimits: prev.expenseLimits.map((l) =>
        l.category === category ? { ...l, maxAmount: Math.max(0, maxAmount) } : l
      ),
    }));
    notify('Category Limit Updated', `${category} cap set to Rs. ${maxAmount.toLocaleString('en-IN')}`);
  };

  const saveOffice = (office: OfficeLocation) => {
    const clampedRadius = Math.min(100, Math.max(50, Math.round(office.radiusMeters)));
    const safeOffice = { ...office, radiusMeters: clampedRadius };
    setState((prev) => {
      const exists = prev.offices.some((o) => o.id === safeOffice.id);
      return {
        ...prev,
        offices: exists
          ? prev.offices.map((o) => (o.id === safeOffice.id ? safeOffice : o))
          : [...prev.offices, safeOffice],
      };
    });
    notify('Office Geofence Saved', `${safeOffice.name} • Strict ${clampedRadius}m boundary`);
  };

  const deleteOffice = (officeId: string) => {
    if (state.offices.length <= 1) {
      notify('Cannot delete last office', 'At least one office geofence must remain active.', 'error');
      return;
    }
    setState((prev) => ({
      ...prev,
      offices: prev.offices.filter((o) => o.id !== officeId),
    }));
    notify('Office Location Removed', undefined, 'info');
  };

  const updateShiftSettings = (settings: ShiftSettings) => {
    setState((prev) => ({ ...prev, shiftSettings: settings }));
    notify('Shift Rules Saved', `Start ${settings.shiftStart} • Grace ${settings.graceMinutes}m`);
  };

  const saveEmployee = (employee: Employee) => {
    setState((prev) => {
      const exists = prev.employees.some((e) => e.id === employee.id);
      return {
        ...prev,
        employees: exists
          ? prev.employees.map((e) => (e.id === employee.id ? employee : e))
          : [...prev.employees, employee],
      };
    });
    notify('Employee Profile Saved', `${employee.name} (${employee.department})`);
  };

  const toggleEmployeeActive = (employeeId: string) => {
    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((e) => (e.id === employeeId ? { ...e, active: !e.active } : e)),
    }));
    notify('Employee Status Updated', undefined, 'info');
  };

  const updatePayrollAdjustment = (
    employeeId: string,
    month: string,
    incentives: number,
    extraDeductions: number
  ) => {
    try {
      assertCompanyPayrollAccess(currentUser);
    } catch (err) {
      const msg = err instanceof AuthorizationError ? err.message : '403 Forbidden';
      notify('Access Denied (403)', msg, 'error');
      return;
    }
    setState((prev) => {
      const exists = prev.payrollAdjustments.some(
        (p) => p.employeeId === employeeId && p.month === month
      );
      const next = exists
        ? prev.payrollAdjustments.map((p) =>
            p.employeeId === employeeId && p.month === month
              ? { ...p, incentives, extraDeductions }
              : p
          )
        : [
            ...prev.payrollAdjustments,
            { employeeId, month, incentives, extraDeductions, finalized: false },
          ];
      return { ...prev, payrollAdjustments: next };
    });
  };

  const togglePayrollFinalized = (employeeId: string, month: string, finalized: boolean) => {
    try {
      assertCompanyPayrollAccess(currentUser);
    } catch (err) {
      const msg = err instanceof AuthorizationError ? err.message : '403 Forbidden';
      notify('Access Denied (403)', msg, 'error');
      return;
    }
    setState((prev) => {
      const exists = prev.payrollAdjustments.some(
        (p) => p.employeeId === employeeId && p.month === month
      );
      const next = exists
        ? prev.payrollAdjustments.map((p) =>
            p.employeeId === employeeId && p.month === month
              ? { ...p, finalized, paidAt: finalized ? new Date().toISOString() : undefined }
              : p
          )
        : [
            ...prev.payrollAdjustments,
            {
              employeeId,
              month,
              incentives: 0,
              extraDeductions: 0,
              finalized,
              paidAt: finalized ? new Date().toISOString() : undefined,
            },
          ];
      return { ...prev, payrollAdjustments: next };
    });
    notify(finalized ? 'Payroll Finalized' : 'Reverted to Draft', undefined, finalized ? 'success' : 'info');
  };

  const finalizeAllPayroll = (month: string) => {
    try {
      assertCompanyPayrollAccess(currentUser);
    } catch (err) {
      const msg = err instanceof AuthorizationError ? err.message : '403 Forbidden';
      notify('Access Denied (403)', msg, 'error');
      return;
    }
    setState((prev) => {
      const existingMap = new Map(
        prev.payrollAdjustments.filter((p) => p.month === month).map((p) => [p.employeeId, p])
      );
      const others = prev.payrollAdjustments.filter((p) => p.month !== month);
      const now = new Date().toISOString();
      const updated = prev.employees.map((e) => {
        const cur = existingMap.get(e.id);
        return {
          employeeId: e.id,
          month,
          incentives: cur?.incentives ?? 0,
          extraDeductions: cur?.extraDeductions ?? 0,
          finalized: true,
          paidAt: now,
        };
      });
      return { ...prev, payrollAdjustments: [...others, ...updated] };
    });
    notify('Monthly Payroll Finalized', 'All salary slips are locked and ready for PDF download.');
  };

  const computeSinglePayrollRow = (emp: Employee, month: string): PayrollSummaryRow => {
    const totalDaysInMonth = getDaysInMonth(month);
    let workingDays = 0;
    for (let d = 1; d <= totalDaysInMonth; d++) {
      const dow = new Date(`${month}-${String(d).padStart(2, '0')}T00:00:00`).getDay();
      if (dow !== 0) workingDays += 1;
    }

    const records = state.attendance.filter(
      (a) => a.employeeId === emp.id && a.date.startsWith(month)
    );
    const empLeaves = state.leaves.filter(
      (l) => l.employeeId === emp.id && l.status === 'approved' && l.startDate.startsWith(month)
    );

    let presentDays = 0;
    let lateCount = 0;
    let halfDays = 0;
    let absentDays = 0;
    let leaveDaysOnGrid = 0;

    for (const r of records) {
      if (r.status === 'present') presentDays += 1;
      else if (r.status === 'late') {
        presentDays += 1;
        lateCount += 1;
      } else if (r.status === 'half-day') halfDays += 1;
      else if (r.status === 'absent') absentDays += 1;
      else if (r.status === 'leave') leaveDaysOnGrid += 1;
    }

    const unpaidLeaveDays = empLeaves
      .filter((l) => l.leaveType === 'Unpaid Leave')
      .reduce((s, l) => s + l.days, 0);
    const paidLeaveDays = Math.max(0, leaveDaysOnGrid - Math.floor(unpaidLeaveDays));

    const adj = state.payrollAdjustments.find(
      (p) => p.employeeId === emp.id && p.month === month
    );
    const incentives = adj?.incentives ?? 0;
    const otherDeductions = emp.salary.otherDeductions + (adj?.extraDeductions ?? 0);

    const monthlyBase = emp.salary.basic + emp.salary.hra;
    const perDaySalary = workingDays > 0 ? monthlyBase / workingDays : 0;

    const lopDays = absentDays + unpaidLeaveDays + halfDays * 0.5;
    const payableDays = Math.max(0, Number((workingDays - lopDays).toFixed(1)));
    const leaveDeduction = Math.round(lopDays * perDaySalary);

    const grossEarnings = emp.salary.basic + emp.salary.hra + incentives;
    const totalDeductions = emp.salary.pf + emp.salary.pt + leaveDeduction + otherDeductions;
    const netPay = Math.max(0, Math.round(grossEarnings - totalDeductions));

    return {
      employee: emp,
      workingDays,
      presentDays,
      lateCount,
      halfDays,
      paidLeaveDays,
      unpaidLeaveDays,
      absentDays,
      payableDays,
      basic: emp.salary.basic,
      hra: emp.salary.hra,
      incentives,
      grossEarnings,
      pf: emp.salary.pf,
      pt: emp.salary.pt,
      leaveDeduction,
      otherDeductions,
      totalDeductions,
      netPay,
      finalized: adj?.finalized ?? false,
      paidAt: adj?.paidAt,
    };
  };

  /**
   * RBAC-enforced payroll query:
   *  - CEO / Admin -> receives all employees' payroll records.
   *  - Manager / IT Staff / Non-IT Staff -> receives STRICTLY their own record only.
   */
  const computePayrollRows = (month: string): PayrollSummaryRow[] => {
    if (!currentUser) return [];
    const authorizedEmployees = isCEOOrAdmin(currentUser)
      ? state.employees
      : state.employees.filter((e) => e.id === currentUser.id);
    return authorizedEmployees.map((emp) => computeSinglePayrollRow(emp, month));
  };

  /**
   * Throws 403 Forbidden if a non-CEO user attempts to fetch another employee's payslip.
   */
  const getPaySlipForEmployee = (employeeId: string, month: string): PayrollSummaryRow => {
    assertFinancialAccess(currentUser, employeeId);
    const emp = state.employees.find((e) => e.id === employeeId);
    if (!emp) {
      throw new Error('Employee not found.');
    }
    return computeSinglePayrollRow(emp, month);
  };

  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    const fresh = createSeedState();
    setState({ ...fresh, currentUserId: state.currentUserId });
    notify('Demo Data Restored', 'All logs, leaves, expenses, and geofences reset to defaults.', 'info');
  };

  return (
    <AppContext.Provider
      value={{
        state,
        currentUser,
        todayStr,
        toasts,
        dismissToast,
        notify,
        loginWithCredentials,
        loginAsEmployee,
        logout,
        setSelectedMonth,
        punchIn,
        punchOut,
        applyLeave,
        reviewLeave,
        submitExpense,
        reviewExpense,
        updateExpenseLimit,
        saveOffice,
        deleteOffice,
        updateShiftSettings,
        saveEmployee,
        toggleEmployeeActive,
        updatePayrollAdjustment,
        togglePayrollFinalized,
        finalizeAllPayroll,
        computePayrollRows,
        getPaySlipForEmployee,
        resetDemoData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
