import React, { useState } from 'react';
import {
  BarChart3,
  Bell,
  CalendarClock,
  CalendarOff,
  LayoutDashboard,
  LogOut,
  Menu,
  ReceiptIndianRupee,
  Settings,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type { NavSection } from '../types';
import { useApp } from '../context/AppContext';
import { BrandLogo } from './BrandLogo';

interface AppShellProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  children: React.ReactNode;
}

interface NavItem {
  id: NavSection;
  label: string;
  icon: React.FC<{ className?: string }>;
  badge?: number;
  adminOnly?: boolean;
  hideForStaff?: boolean;
}

export const AppShell: React.FC<AppShellProps> = ({ activeSection, onSelectSection, children }) => {
  const { state, currentUser, logout, loginAsEmployee, setSelectedMonth } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!currentUser) return null;

  const isStaff = currentUser.role === 'staff';
  const isAdmin = currentUser.role === 'admin';
  const pendingLeaves = state.leaves.filter((l) => l.status === 'pending').length;
  const pendingExpenses = state.expenses.filter((e) => e.status === 'pending').length;

  const allNavItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'attendance', label: 'Attendance', icon: CalendarClock },
    { id: 'leave', label: 'Leave', icon: CalendarOff, badge: isStaff ? 0 : pendingLeaves },
    { id: 'expense', label: 'Expense', icon: ReceiptIndianRupee, badge: isStaff ? 0 : pendingExpenses },
    { id: 'payroll', label: isAdmin ? 'Payroll' : 'My Payslips', icon: Wallet },
    { id: 'directory', label: 'Staff Directory', icon: Users },
    { id: 'reports', label: 'Reports', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings, adminOnly: true },
  ];

  const navItems = allNavItems.filter((item) => {
    if (item.adminOnly && !isAdmin) return false;
    if (item.hideForStaff && isStaff) return false;
    return true;
  });

  const handleNav = (id: NavSection) => {
    onSelectSection(id);
    setMobileMenuOpen(false);
  };

  const roleBadgeLabel =
    currentUser.role === 'admin'
      ? 'Admin / Owner'
      : currentUser.role === 'manager'
        ? 'Manager'
        : 'Staff Mobile';

  const quickSwitchTargets = [
    { id: 'wb-001', label: 'CEO (IT)' },
    { id: 'wb-002', label: 'Manager (IT)' },
    { id: 'wb-004', label: 'IT Staff' },
    { id: 'wb-006', label: 'Non-IT Staff' },
  ];

  return (
    <div className="min-h-screen bg-[#f6f5f0] flex">
      {/* Desktop Obsidian Black Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0d0d10] text-white z-40 shadow-2xl shadow-black/25 border-r border-white/8">
        <div className="flex h-18 items-center border-b border-white/10 px-5">
          <BrandLogo variant="light" />
        </div>

        <div className="px-4 pt-5 pb-2">
          <div className="rounded-xl bg-[#18181f] p-3 ring-1 ring-[#d4a017]/25">
            <div className="flex items-center gap-2.5">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white ring-2 ring-[#f0c040]/50"
                style={{ backgroundColor: currentUser.avatarColor }}
              >
                {currentUser.initials}
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-white">{currentUser.name}</div>
                <div className="truncate text-[11px] font-medium text-[#f0c040]">{roleBadgeLabel}</div>
              </div>
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
          {navItems.map((item) => {
            const active = activeSection === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-[#d4a017] to-[#f0c040] text-[#0d0d10] shadow-md shadow-[#d4a017]/20'
                    : 'text-zinc-300 hover:bg-white/8 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4.5 w-4.5 shrink-0" />
                  {item.label}
                </span>
                {item.badge && item.badge > 0 ? (
                  <span
                    className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-bold ${
                      active ? 'bg-[#0d0d10] text-[#f0c040]' : 'bg-[#f0c040] text-[#0d0d10]'
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-3">
          <button
            onClick={logout}
            className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-zinc-300 hover:bg-rose-500/15 hover:text-rose-200 transition cursor-pointer"
          >
            <LogOut className="h-4.5 w-4.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/65 backdrop-blur-xs" onClick={() => setMobileMenuOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-[#0d0d10] text-white shadow-2xl border-r border-white/10">
            <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
              <BrandLogo variant="light" />
              <button onClick={() => setMobileMenuOpen(false)} className="rounded-lg p-1.5 text-white/75 hover:bg-white/10">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {navItems.map((item) => {
                const active = activeSection === item.id;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNav(item.id)}
                    className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold ${
                      active ? 'bg-gradient-to-r from-[#d4a017] to-[#f0c040] text-[#0d0d10]' : 'text-zinc-300 hover:bg-white/10'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4.5 w-4.5" />
                      {item.label}
                    </span>
                    {item.badge && item.badge > 0 ? (
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${active ? 'bg-[#0d0d10] text-[#f0c040]' : 'bg-[#f0c040] text-[#0d0d10]'}`}>
                        {item.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-white/10 p-3">
              <div className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-wider text-[#f0c040]/80">
                Switch Role Demo
              </div>
              <div className="grid grid-cols-2 gap-1.5 mb-3">
                {quickSwitchTargets.map((q) => (
                  <button
                    key={q.id}
                    onClick={() => {
                      loginAsEmployee(q.id);
                      onSelectSection('dashboard');
                      setMobileMenuOpen(false);
                    }}
                    className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold ${
                      currentUser.id === q.id ? 'bg-[#d4a017] text-[#0d0d10]' : 'bg-white/10 text-zinc-200'
                    }`}
                  >
                    {q.label}
                  </button>
                ))}
              </div>
              <button
                onClick={logout}
                className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-rose-200 hover:bg-rose-500/20"
              >
                <LogOut className="h-4.5 w-4.5" /> Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#e7e5dc] bg-white/95 px-4 sm:px-6 backdrop-blur">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-zinc-700 hover:bg-stone-100 lg:hidden cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="lg:hidden">
              <BrandLogo variant="dark" showSubtitle={false} />
            </div>
            <div className="hidden lg:block min-w-0">
              <h1 className="truncate text-lg font-extrabold tracking-tight text-[#111114] capitalize">
                {activeSection === 'directory'
                  ? 'Staff Directory'
                  : activeSection === 'payroll' && !isAdmin
                    ? 'My Payslips'
                    : activeSection}
              </h1>
              <p className="truncate text-xs text-stone-500">
                World Building • Software &amp; IT Company • {currentUser.division} • {currentUser.department}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Month picker */}
            <input
              type="month"
              value={state.selectedMonth}
              onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
              className="hidden sm:block rounded-lg border border-[#e7e5dc] bg-[#f6f5f0] px-2.5 py-1.5 text-xs font-semibold text-zinc-800 outline-none focus:border-[#d4a017]"
              title="Select payroll / attendance month"
            />

            {/* Role switcher (desktop) */}
            <div className="hidden xl:flex items-center rounded-xl bg-[#f1efe8] p-1 gap-0.5">
              {quickSwitchTargets.map((q) => (
                <button
                  key={q.id}
                  onClick={() => {
                    loginAsEmployee(q.id);
                    if ((q.id === 'wb-004' || q.id === 'wb-006') && activeSection === 'settings') {
                      onSelectSection('dashboard');
                    }
                  }}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                    currentUser.id === q.id
                      ? 'bg-[#0d0d10] text-[#f0c040] shadow-sm'
                      : 'text-stone-600 hover:text-[#111114]'
                  }`}
                >
                  {q.label}
                </button>
              ))}
            </div>

            {!isStaff && (
              <button
                onClick={() => handleNav(pendingLeaves >= pendingExpenses ? 'leave' : 'expense')}
                className="relative rounded-xl border border-[#e7e5dc] bg-white p-2 text-zinc-700 hover:bg-[#fef9e7] hover:border-[#d4a017]/50 cursor-pointer"
                title="Pending approvals"
              >
                <Bell className="h-4.5 w-4.5" />
                {pendingLeaves + pendingExpenses > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                    {pendingLeaves + pendingExpenses}
                  </span>
                )}
              </button>
            )}

            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white ring-2 ring-[#d4a017]/50"
              style={{ backgroundColor: currentUser.avatarColor }}
              title={`${currentUser.name} (${roleBadgeLabel})`}
            >
              {currentUser.initials}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-6 pb-24 lg:pb-8 max-w-[1480px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-40 flex items-center justify-around border-t border-[#e7e5dc] bg-white/95 px-2 py-1.5 backdrop-blur lg:hidden shadow-[0_-4px_20px_rgba(17,17,20,0.06)]">
        {[
          { id: 'dashboard' as NavSection, label: 'Home', icon: LayoutDashboard },
          { id: 'attendance' as NavSection, label: 'Attendance', icon: CalendarClock },
          { id: 'leave' as NavSection, label: 'Leave', icon: CalendarOff },
          { id: 'expense' as NavSection, label: 'Expense', icon: ReceiptIndianRupee },
          { id: 'payroll' as NavSection, label: isAdmin ? 'Payroll' : 'Payslips', icon: Wallet },
        ].map((item) => {
          const active = activeSection === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => handleNav(item.id)}
              className={`flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[10px] font-bold transition cursor-pointer ${
                active ? 'text-[#0d0d10] bg-[#fef9e7] ring-1 ring-[#d4a017]/40' : 'text-stone-500'
              }`}
            >
              <Icon className={`h-5 w-5 ${active ? 'text-[#b8860b]' : ''}`} />
              {item.label}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
