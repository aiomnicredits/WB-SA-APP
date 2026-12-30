import React, { useMemo, useState } from 'react';
import { Calendar, Droplet, Mail, MapPin, Pencil, Phone, Plus, Search, UserCheck, UserX, Wallet, X } from 'lucide-react';
import { DIVISION_DEPARTMENTS, type Department, type Division, type Employee, type UserRole } from '../types';
import { useApp } from '../context/AppContext';
import { formatDateShort, formatINR } from '../utils/format';
import { canViewEmployeeFinancials, sanitizeEmployeeForViewer } from '../utils/rbac';

const AVATAR_COLORS = ['#1d4ed8', '#7c3aed', '#0284c7', '#0d9488', '#059669', '#e11d48', '#d97706', '#4f46e5'];

export const StaffDirectoryView: React.FC = () => {
  const { state, currentUser, saveEmployee, toggleEmployeeActive } = useApp();
  const isAdmin = currentUser?.role === 'admin';
  const isManager = currentUser?.role === 'manager';

  const [divisionFilter, setDivisionFilter] = useState<'ALL' | Division>(
    isManager && currentUser ? currentUser.division : 'ALL'
  );
  const [deptFilter, setDeptFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [editing, setEditing] = useState<Employee | null>(null);

  const officeMap = useMemo(() => new Map(state.offices.map((o) => [o.id, o])), [state.offices]);

  const filtered = useMemo(() => {
    return state.employees.filter((e) => {
      if (isManager && currentUser && e.division !== currentUser.division) return false;
      if (divisionFilter !== 'ALL' && e.division !== divisionFilter) return false;
      if (deptFilter !== 'ALL' && e.department !== deptFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          e.name.toLowerCase().includes(q) ||
          (e.nickname?.toLowerCase().includes(q) ?? false) ||
          e.empCode.toLowerCase().includes(q) ||
          e.title.toLowerCase().includes(q) ||
          e.phone.toLowerCase().includes(q) ||
          e.email.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [state.employees, isManager, currentUser, divisionFilter, deptFilter, searchQuery]);

  const startNewEmployee = () => {
    const num = state.employees.length + 1;
    setEditing({
      id: `emp-${Date.now()}`,
      empCode: `WB-${300 + num}`,
      name: '',
      email: '',
      password: 'staff',
      phone: '+91 ',
      role: 'staff',
      title: 'Software Engineer',
      division: 'IT Team',
      department: 'Software Development',
      officeId: state.offices[0]?.id ?? 'off-ongole-1',
      avatarColor: AVATAR_COLORS[num % AVATAR_COLORS.length],
      initials: 'NW',
      joinDate: new Date().toISOString().slice(0, 10),
      salary: { basic: 25000, hra: 10000, pf: 1800, pt: 200, otherDeductions: 0 },
      annualLeaveBalance: 12,
      sickLeaveBalance: 6,
      active: true,
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.name.trim() || !editing.email.trim()) return;
    const initials = editing.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('');
    saveEmployee({ ...editing, initials: initials || 'WB' });
    setEditing(null);
  };

  const deptOptions =
    divisionFilter === 'ALL'
      ? [...DIVISION_DEPARTMENTS['IT Team'], ...DIVISION_DEPARTMENTS['Non-IT Team']]
      : DIVISION_DEPARTMENTS[divisionFilter];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-extrabold text-[#111114]">Staff Directory</h2>
          <p className="text-sm text-slate-500">
            {state.employees.filter((e) => e.active).length} active employees across IT Team &amp; Non-IT Team.
          </p>
        </div>
        {isAdmin && (
          <button
            onClick={startNewEmployee}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0d0d10] px-4 py-2.5 text-xs font-bold text-[#f0c040] shadow-sm hover:bg-[#1f1f26] cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Add Employee
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="card-elevated p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, ID, role or email..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs outline-none focus:border-blue-500 focus:bg-white"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!isManager && (
            <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1">
              {(['ALL', 'IT Team', 'Non-IT Team'] as const).map((div) => (
                <button
                  key={div}
                  onClick={() => {
                    setDivisionFilter(div);
                    setDeptFilter('ALL');
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    divisionFilter === div ? 'bg-[#0d0d10] text-[#f0c040] shadow-xs' : 'text-stone-500'
                  }`}
                >
                  {div === 'ALL' ? 'All' : div}
                </button>
              ))}
            </div>
          )}
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none"
          >
            <option value="ALL">All Departments</option>
            {deptOptions.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Directory Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((rawEmp) => {
          // Strip sensitive financial fields (`salary`, `upi`) for anyone other than CEO/Admin or self
          const emp = sanitizeEmployeeForViewer(currentUser, rawEmp);
          const canSeeFinancials = canViewEmployeeFinancials(currentUser, rawEmp.id);
          const office = officeMap.get(emp.officeId);
          return (
            <div
              key={emp.id}
              className={`card-elevated card-hover p-5 flex flex-col justify-between gap-4 ${
                !emp.active ? 'opacity-65' : ''
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-sm font-extrabold text-white shadow-sm"
                      style={{ backgroundColor: emp.avatarColor }}
                    >
                      {emp.initials}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-base font-bold text-[#111114]">{emp.name}</div>
                      <div className="truncate text-xs font-medium text-slate-500">
                        {emp.title}{emp.nickname ? ` • ${emp.nickname}` : ''}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                          {emp.empCode}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            emp.role === 'admin'
                              ? 'bg-violet-100 text-violet-700'
                              : emp.role === 'manager'
                                ? 'bg-blue-100 text-blue-700'
                                : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {emp.role}
                        </span>
                      </div>
                    </div>
                  </div>
                  {isAdmin && (
                    <button
                      onClick={() => setEditing(rawEmp)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                      title="Edit employee"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-[#fef9e7] border border-[#d4a017]/30 px-2 py-0.5 text-[11px] font-semibold text-[#8a6508]">
                      {emp.division}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                      {emp.department}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 pt-1"><Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" /> <span className="truncate">{emp.email}</span></div>
                  <div className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" /> {emp.phone}</div>
                  {emp.address && (
                    <div className="flex items-start gap-2"><MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" /> <span className="line-clamp-2">{emp.address}</span></div>
                  )}
                  <div className="flex flex-wrap items-center gap-3 pt-0.5 text-[11px] text-slate-500">
                    {emp.dob && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3 text-slate-400" /> DOB: {formatDateShort(emp.dob)}
                      </span>
                    )}
                    {emp.bloodGroup && (
                      <span className="inline-flex items-center gap-1 font-semibold text-rose-600">
                        <Droplet className="h-3 w-3" /> {emp.bloodGroup}
                      </span>
                    )}
                    {canSeeFinancials && emp.upi && (
                      <span className="inline-flex items-center gap-1 font-semibold text-indigo-600">
                        <Wallet className="h-3 w-3" /> {emp.upi}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-slate-400">Branch: {office?.name ?? '—'}</div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                <div>
                  <span className="text-slate-400">Joined {formatDateShort(emp.joinDate)}</span>
                  {canSeeFinancials && emp.salary && (
                    <div className="font-bold text-[#111114]">
                      Gross: {formatINR(emp.salary.basic + emp.salary.hra)}/mo
                    </div>
                  )}
                </div>
                {isAdmin && emp.id !== currentUser?.id && (
                  <button
                    onClick={() => toggleEmployeeActive(emp.id)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                      emp.active
                        ? 'bg-emerald-50 text-emerald-700 hover:bg-rose-50 hover:text-rose-700'
                        : 'bg-rose-50 text-rose-700 hover:bg-emerald-50 hover:text-emerald-700'
                    }`}
                  >
                    {emp.active ? <><UserCheck className="h-3.5 w-3.5" /> Active</> : <><UserX className="h-3.5 w-3.5" /> Inactive</>}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add / Edit Employee Modal */}
      {editing && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSave}
            className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white shadow-2xl border border-slate-200"
          >
            <div className="flex items-center justify-between bg-[#0d0d10] px-5 py-4 text-white border-b border-[#d4a017]/30">
              <h3 className="text-base font-bold">Employee Profile</h3>
              <button type="button" onClick={() => setEditing(null)} className="rounded-lg p-1 hover:bg-white/10 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-600">Full Name</label>
                <input
                  required
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">Nickname / Project Tag</label>
                <input
                  value={editing.nickname ?? ''}
                  onChange={(e) => setEditing({ ...editing, nickname: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">Employee Code</label>
                <input
                  required
                  value={editing.empCode}
                  onChange={(e) => setEditing({ ...editing, empCode: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">Blood Group</label>
                <input
                  placeholder="e.g. O+"
                  value={editing.bloodGroup ?? ''}
                  onChange={(e) => setEditing({ ...editing, bloodGroup: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">Date of Birth</label>
                <input
                  type="date"
                  value={editing.dob ?? ''}
                  onChange={(e) => setEditing({ ...editing, dob: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">UPI / Payment Mode</label>
                <input
                  placeholder="e.g. PhonePe / UPI"
                  value={editing.upi ?? ''}
                  onChange={(e) => setEditing({ ...editing, upi: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-blue-500"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block font-semibold text-slate-600">Address</label>
                <input
                  value={editing.address ?? ''}
                  onChange={(e) => setEditing({ ...editing, address: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">Work Email</label>
                <input
                  type="email"
                  required
                  value={editing.email}
                  onChange={(e) => setEditing({ ...editing, email: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">Phone</label>
                <input
                  value={editing.phone}
                  onChange={(e) => setEditing({ ...editing, phone: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">Designation / Title</label>
                <input
                  required
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">Role</label>
                <select
                  value={editing.role}
                  onChange={(e) => setEditing({ ...editing, role: e.target.value as UserRole })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-blue-500"
                >
                  <option value="staff">Staff</option>
                  <option value="manager">Manager</option>
                  <option value="admin">Admin / Owner</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">Division</label>
                <select
                  value={editing.division}
                  onChange={(e) => {
                    const div = e.target.value as Division;
                    setEditing({ ...editing, division: div, department: DIVISION_DEPARTMENTS[div][0] });
                  }}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-blue-500"
                >
                  <option value="IT Team">IT Team</option>
                  <option value="Non-IT Team">Non-IT Team</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">Department</label>
                <select
                  value={editing.department}
                  onChange={(e) => setEditing({ ...editing, department: e.target.value as Department })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-blue-500"
                >
                  {DIVISION_DEPARTMENTS[editing.division].map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">Assigned Branch</label>
                <select
                  value={editing.officeId}
                  onChange={(e) => setEditing({ ...editing, officeId: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-blue-500"
                >
                  {state.offices.map((o) => (
                    <option key={o.id} value={o.id}>{o.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">Basic Salary (Rs.)</label>
                <input
                  type="number"
                  min={0}
                  value={editing.salary.basic}
                  onChange={(e) =>
                    setEditing({ ...editing, salary: { ...editing.salary, basic: Number(e.target.value) || 0 } })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">HRA (Rs.)</label>
                <input
                  type="number"
                  min={0}
                  value={editing.salary.hra}
                  onChange={(e) =>
                    setEditing({ ...editing, salary: { ...editing.salary, hra: Number(e.target.value) || 0 } })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">PF Deduction (Rs.)</label>
                <input
                  type="number"
                  min={0}
                  value={editing.salary.pf}
                  onChange={(e) =>
                    setEditing({ ...editing, salary: { ...editing.salary, pf: Number(e.target.value) || 0 } })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-blue-500"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3.5">
              <button type="button" onClick={() => setEditing(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="rounded-xl bg-[#0d0d10] px-5 py-2 text-xs font-bold text-[#f0c040] hover:bg-[#1f1f26] cursor-pointer">
                Save Employee
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
