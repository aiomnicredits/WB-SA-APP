import type { Employee } from '../types';

/**
 * Structured HTTP-equivalent authorization error (403 Forbidden).
 * Shared RBAC policy module — mirror these exact checks on your backend API
 * before returning any employee/payroll JSON or serving PDF payslips.
 */
export class AuthorizationError extends Error {
  public readonly status = 403;
  public readonly code = 'FORBIDDEN';

  constructor(message = '403 Forbidden: You do not have permission to access this financial record.') {
    super(message);
    this.name = 'AuthorizationError';
  }
}

export function isCEOOrAdmin(actor: Employee | null | undefined): boolean {
  return Boolean(actor && actor.role === 'admin');
}

/**
 * Strict salary / payslip / UPI visibility rule:
 *   1. CEO / Admin (`role === 'admin'`) -> ALL employees
 *   2. Any other role (Manager, IT Staff, Non-IT Staff) -> ONLY own record (`actor.id === targetEmployeeId`)
 */
export function canViewEmployeeFinancials(
  actor: Employee | null | undefined,
  targetEmployeeId: string
): boolean {
  if (!actor) return false;
  if (isCEOOrAdmin(actor)) return true;
  return actor.id === targetEmployeeId;
}

export function assertFinancialAccess(
  actor: Employee | null | undefined,
  targetEmployeeId: string
): void {
  if (!canViewEmployeeFinancials(actor, targetEmployeeId)) {
    throw new AuthorizationError(
      '403 Forbidden: Salary details, UPI info, and payslips are strictly private to the employee and CEO / Admin.'
    );
  }
}

export function assertCompanyPayrollAccess(actor: Employee | null | undefined): void {
  if (!isCEOOrAdmin(actor)) {
    throw new AuthorizationError(
      '403 Forbidden: Company-wide payroll totals and bulk exports are restricted to CEO / Admin only.'
    );
  }
}

/**
 * Strips all sensitive financial fields (`salary`, `upi`) before returning
 * an employee object to an unauthorized viewer.
 */
export type SanitizedEmployee = Omit<Employee, 'salary' | 'upi' | 'password'> & {
  salary?: Employee['salary'];
  upi?: string;
};

export function sanitizeEmployeeForViewer(
  actor: Employee | null | undefined,
  employee: Employee
): SanitizedEmployee {
  const { salary, upi, password: _password, ...publicFields } = employee;
  void _password;
  if (canViewEmployeeFinancials(actor, employee.id)) {
    return { ...publicFields, salary, upi };
  }
  return publicFields;
}

/**
 * Filters payroll rows so non-CEO users strictly receive only their own row.
 */
export function filterAuthorizedPayrollRows<T extends { employee: { id: string } }>(
  actor: Employee | null | undefined,
  rows: T[]
): T[] {
  if (!actor) return [];
  if (isCEOOrAdmin(actor)) return rows;
  return rows.filter((r) => r.employee.id === actor.id);
}
