import React, { useState } from 'react';
import { ArrowRight, Building2, CheckCircle2, Lock, Mail, MapPin, ShieldCheck, Smartphone, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BrandLogo } from './BrandLogo';

export const LoginView: React.FC = () => {
  const { loginWithCredentials, loginAsEmployee } = useApp();
  const [email, setEmail] = useState('poojiperla@gmail.com');
  const [password, setPassword] = useState('admin');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loginWithCredentials(email, password);
  };

  const quickRoles = [
    {
      id: 'wb-001',
      label: 'CEO / Admin',
      name: 'Perla Poojitha',
      sub: 'Full Dashboard • Geofence • Payroll',
      badge: 'Full Access',
      color: 'from-[#0d0d10] to-[#26262f] text-white border border-[#d4a017]/30',
      subColor: 'text-white/80',
    },
    {
      id: 'wb-002',
      label: 'Manager',
      name: 'Kasa Triveni',
      sub: 'Team Monitoring • Approvals',
      badge: 'Manager',
      color: 'from-[#b8860b] to-[#d4a017] text-[#0d0d10]',
      subColor: 'text-[#0d0d10]/80',
    },
    {
      id: 'wb-004',
      label: 'IT Staff (Mobile)',
      name: 'Shaik Nowrin',
      sub: 'Software Dev, Development & IT Telecalling • Selfie Punch-In • Payslip',
      badge: 'Mobile View',
      color: 'from-emerald-700 to-teal-700 text-white',
      subColor: 'text-white/85',
    },
    {
      id: 'wb-006',
      label: 'Non-IT Staff (Mobile)',
      name: 'Nalamala Subhashini',
      sub: 'Non-IT Telecallers & Editors • Selfie Punch-In • Payslip',
      badge: 'Mobile View',
      color: 'from-rose-700 to-pink-700 text-white',
      subColor: 'text-white/85',
    },
  ];

  return (
    <div className="min-h-screen bg-[#f6f5f0] flex flex-col lg:flex-row">
      {/* Left Brand Showcase Panel */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#070709] via-[#0d0d10] to-[#1f1c14] text-white lg:w-[52%] p-8 lg:p-14 flex flex-col justify-between">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#d4a017]/20 blur-3xl" />
        <div className="pointer-events-none absolute -left-20 bottom-0 h-72 w-72 rounded-full bg-[#f0c040]/12 blur-3xl" />

        <div className="relative z-10">
          <BrandLogo variant="light" />
        </div>

        <div className="relative z-10 my-10 lg:my-0 max-w-xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#d4a017]/15 px-3.5 py-1.5 text-xs font-semibold text-[#f0c040] ring-1 ring-[#d4a017]/35 backdrop-blur">
            <ShieldCheck className="h-3.5 w-3.5 text-[#f0c040]" />
            Smart Attendance, HRM & Payroll Suite
          </div>
          <h1 className="mt-5 text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.12]">
            One workforce hub for <span className="text-[#f0c040]">World Building</span>
          </h1>
          <p className="mt-4 text-sm sm:text-base text-slate-300 leading-relaxed">
            Built for World Building Software &amp; IT Company — track Software Development, Web &amp; App,
            AI Calling, and creative teams across Ongole 1 &amp; Ongole 2 with strict GPS geofencing,
            live selfie verification, leave approvals, expense caps, and one-click PDF pay slips.
          </p>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {[
              { icon: MapPin, title: 'Strict Geofencing', desc: '50m–100m GPS boundary lock' },
              { icon: Smartphone, title: 'Selfie Punch-In/Out', desc: 'Face-scan check with live timer' },
              { icon: Users, title: 'IT & Non-IT Teams', desc: 'Dept filters & live log feed' },
              { icon: Building2, title: 'Automated Payroll', desc: 'Instant PDF salary slips' },
            ].map((f) => (
              <div key={f.title} className="flex items-start gap-3 rounded-xl bg-white/8 p-3.5 ring-1 ring-white/10">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#d4a017]/20 text-[#f0c040]">
                  <f.icon className="h-4.5 w-4.5" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-white">{f.title}</div>
                  <div className="text-xs text-slate-300">{f.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-4 text-xs text-zinc-300">
          <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-[#f0c040]" /> Ongole 1 (HQ)</span>
          <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-[#f0c040]" /> Ongole 2 (Media &amp; AI Hub)</span>
          <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-[#f0c040]" /> 17 Active Employees</span>
        </div>
      </div>

      {/* Right Sign-In Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-12">
        <div className="w-full max-w-md">
          <div className="card-elevated p-6 sm:p-8">
            <h2 className="text-2xl font-extrabold text-[#111114]">Sign in to HRM</h2>
            <p className="mt-1 text-sm text-slate-500">Enter your credentials or launch a demo role directly.</p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Work Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white focus:ring-3 focus:ring-blue-500/15"
                    placeholder="name@worldbuilding.in"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white focus:ring-3 focus:ring-blue-500/15"
                    placeholder="••••••••"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0d0d10] to-[#1f1f26] py-2.5 text-sm font-bold text-[#f0c040] shadow-md shadow-black/20 transition hover:from-[#18181f] hover:to-[#2c2c35] active:scale-[0.99] cursor-pointer border border-[#d4a017]/30"
              >
                Sign In to Workspace <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="my-6 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Quick Demo Access
              </span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              {quickRoles.map((role) => (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => loginAsEmployee(role.id)}
                  className={`group flex items-center justify-between rounded-xl bg-gradient-to-r p-3 text-left shadow-sm transition hover:shadow-md hover:scale-[1.01] active:scale-[0.99] cursor-pointer ${role.color}`}
                >
                  <div className="min-w-0 pr-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold">{role.label}</span>
                      <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold">
                        {role.badge}
                      </span>
                    </div>
                    <div className={`mt-0.5 text-xs leading-snug ${role.subColor}`}>
                      {role.name} • {role.sub}
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 opacity-80 transition group-hover:translate-x-0.5" />
                </button>
              ))}
            </div>
          </div>

          <p className="mt-4 text-center text-xs text-slate-400">
            All attendance, leave, expense &amp; payroll actions persist locally in your browser.
          </p>
        </div>
      </div>
    </div>
  );
};
