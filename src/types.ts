export type Division = 'IT Team' | 'Non-IT Team';

export type Department =
  | 'Software Development'
  | 'Web & App Development'
  | 'AI Calling'
  | 'IT Telecallers'
  | 'Internships'
  | 'Non-IT Telecallers'
  | 'Video & Photo Editors';

export const DIVISION_DEPARTMENTS: Record<Division, Department[]> = {
  'IT Team': ['Software Development', 'Web & App Development', 'AI Calling', 'IT Telecallers', 'Internships'],
  'Non-IT Team': ['Non-IT Telecallers', 'Video & Photo Editors'],
};

export type UserRole = 'admin' | 'manager' | 'staff';

export type AttendanceStatus = 'present' | 'late' | 'absent' | 'leave' | 'half-day' | 'weekend' | 'upcoming';

export type LeaveType = 'Casual Leave' | 'Sick Leave' | 'Paid Leave' | 'Unpaid Leave' | 'Emergency Leave';
export type LeaveDuration = 'Full Day' | 'Half Day';
export type RequestStatus = 'pending' | 'approved' | 'rejected';

export type ExpenseCategory = 'Travel' | 'Client Meeting' | 'Food & Tea' | 'Internet & Mobile' | 'Equipment' | 'Other';
export type ExpenseStatus = 'pending' | 'approved' | 'rejected' | 'reimbursed';

export type NavSection =
  | 'dashboard'
  | 'attendance'
  | 'leave'
  | 'expense'
  | 'payroll'
  | 'directory'
  | 'settings'
  | 'reports';

export interface SalaryStructure {
  basic: number;
  hra: number;
  pf: number;
  pt: number;
  otherDeductions: number;
}

export interface Employee {
  id: string;
  empCode: string;
  name: string;
  nickname?: string;
  email: string;
  password: string;
  phone: string;
  bloodGroup?: string;
  upi?: string;
  address?: string;
  dob?: string;
  role: UserRole;
  title: string;
  division: Division;
  department: Department;
  officeId: string;
  avatarColor: string;
  initials: string;
  joinDate: string;
  salary: SalaryStructure;
  annualLeaveBalance: number;
  sickLeaveBalance: number;
  active: boolean;
}

export interface OfficeLocation {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  radiusMeters: number; // Strict 50m - 100m
  active: boolean;
}

export interface ShiftSettings {
  shiftStart: string; // "09:00"
  graceMinutes: number; // 15 -> 09:15 AM
  shiftEnd: string; // "18:00"
  workingDaysPerMonth: number; // e.g., 26
  halfDayHoursThreshold: number; // 4.5
}

export interface ExpenseLimit {
  category: ExpenseCategory;
  maxAmount: number;
}

export interface GeoStamp {
  latitude: number;
  longitude: number;
  accuracy: number;
  distanceMeters: number;
  officeId: string;
  officeName: string;
  addressLabel: string;
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  punchInTime?: string; // HH:mm:ss
  punchOutTime?: string; // HH:mm:ss
  totalHours?: number;
  punchInSelfie?: string; // data URL
  punchOutSelfie?: string; // data URL
  punchInGeo?: GeoStamp;
  punchOutGeo?: GeoStamp;
  notes?: string;
  leaveRequestId?: string;
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  leaveType: LeaveType;
  duration: LeaveDuration;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  days: number;
  reason: string;
  status: RequestStatus;
  appliedAt: string; // ISO
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNote?: string;
}

export interface ExpenseClaim {
  id: string;
  employeeId: string;
  category: ExpenseCategory;
  amount: number;
  date: string; // YYYY-MM-DD
  remarks: string;
  receiptImage?: string; // data URL
  receiptName?: string;
  status: ExpenseStatus;
  submittedAt: string; // ISO
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNote?: string;
  exceedsLimit?: boolean;
}

export interface PayrollAdjustment {
  employeeId: string;
  month: string; // YYYY-MM
  incentives: number;
  extraDeductions: number;
  finalized: boolean;
  paidAt?: string;
}

export interface SimulatedLocationPreset {
  id: string;
  label: string;
  subtitle: string;
  latitude: number;
  longitude: number;
  isLive?: boolean;
}

export interface AppState {
  currentUserId: string | null;
  employees: Employee[];
  offices: OfficeLocation[];
  shiftSettings: ShiftSettings;
  expenseLimits: ExpenseLimit[];
  attendance: AttendanceRecord[];
  leaves: LeaveRequest[];
  expenses: ExpenseClaim[];
  payrollAdjustments: PayrollAdjustment[];
  selectedMonth: string; // YYYY-MM
}
