import React, { useState } from 'react';
import {
  Clock,
  ExternalLink,
  MapPin,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { OfficeLocation } from '../types';
import { useApp } from '../context/AppContext';
import { formatTime12h, timeStringToMinutes } from '../utils/format';
import { getGoogleMapsUrl } from '../utils/geo';

export const SettingsView: React.FC = () => {
  const { state, saveOffice, deleteOffice, updateShiftSettings, updateExpenseLimit, resetDemoData } = useApp();

  const [shiftDraft, setShiftDraft] = useState(state.shiftSettings);
  const [selectedOfficeId, setSelectedOfficeId] = useState<string>(state.offices[0]?.id ?? '');
  const [newOffice, setNewOffice] = useState<OfficeLocation | null>(null);

  const selectedOffice = state.offices.find((o) => o.id === selectedOfficeId) ?? state.offices[0];

  const cutoffMinutes =
    timeStringToMinutes(shiftDraft.shiftStart) + (Number(shiftDraft.graceMinutes) || 0);
  const cutoffStr = `${String(Math.floor(cutoffMinutes / 60)).padStart(2, '0')}:${String(cutoffMinutes % 60).padStart(2, '0')}`;

  const handleAddOffice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOffice || !newOffice.name.trim()) return;
    saveOffice(newOffice);
    setSelectedOfficeId(newOffice.id);
    setNewOffice(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-extrabold text-[#111114]">Geofence, Shift &amp; Policy Settings</h2>
          <p className="text-sm text-slate-500">
            Configure strict 50m–100m GPS boundaries for Ongole offices, shift grace timings, and expense limits.
          </p>
        </div>
        <button
          onClick={resetDemoData}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Reset Demo Data
        </button>
      </div>

      {/* Geofencing Setup */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="card-elevated p-5 xl:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MapPin className="h-5 w-5 text-[#b8860b]" />
              <h3 className="text-base font-bold text-[#111114]">Office Geofence Locations</h3>
            </div>
            <button
              onClick={() =>
                setNewOffice({
                  id: `off-${Date.now()}`,
                  name: 'Ongole 3 (Branch)',
                  address: 'Addanki Bus Stand Road, Ongole, AP',
                  latitude: 15.5021,
                  longitude: 80.0445,
                  radiusMeters: 70,
                  active: true,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0d0d10] px-3 py-1.5 text-xs font-bold text-[#f0c040] hover:bg-[#1f1f26] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Add Office
            </button>
          </div>

          {newOffice && (
            <form onSubmit={handleAddOffice} className="rounded-xl border border-[#d4a017]/40 bg-[#fef9e7] p-4 space-y-3 text-xs">
              <div className="font-bold text-[#111114]">New Geofenced Office</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Office Name"
                  value={newOffice.name}
                  onChange={(e) => setNewOffice({ ...newOffice, name: e.target.value })}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 outline-none focus:border-blue-500"
                />
                <input
                  required
                  placeholder="Address"
                  value={newOffice.address}
                  onChange={(e) => setNewOffice({ ...newOffice, address: e.target.value })}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 outline-none focus:border-blue-500"
                />
                <input
                  type="number"
                  step="0.000001"
                  required
                  placeholder="Latitude"
                  value={newOffice.latitude}
                  onChange={(e) => setNewOffice({ ...newOffice, latitude: Number(e.target.value) })}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 outline-none focus:border-blue-500"
                />
                <input
                  type="number"
                  step="0.000001"
                  required
                  placeholder="Longitude"
                  value={newOffice.longitude}
                  onChange={(e) => setNewOffice({ ...newOffice, longitude: Number(e.target.value) })}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 outline-none focus:border-blue-500"
                />
              </div>
              <div className="flex items-center justify-between gap-4">
                <label className="font-semibold text-slate-700">
                  Strict Radius: <strong>{newOffice.radiusMeters}m</strong>
                </label>
                <input
                  type="range"
                  min={50}
                  max={100}
                  value={newOffice.radiusMeters}
                  onChange={(e) => setNewOffice({ ...newOffice, radiusMeters: Number(e.target.value) })}
                  className="flex-1 accent-blue-600"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setNewOffice(null)} className="rounded-lg px-3 py-1.5 font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="rounded-lg bg-[#0d0d10] px-4 py-1.5 font-bold text-[#f0c040] cursor-pointer">
                  Save Branch
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {state.offices.map((office) => {
              const selected = office.id === selectedOffice?.id;
              return (
                <div
                  key={office.id}
                  onClick={() => setSelectedOfficeId(office.id)}
                  className={`rounded-xl border p-4 transition cursor-pointer ${
                    selected
                      ? 'border-[#d4a017] bg-[#fef9e7]/60 ring-2 ring-[#d4a017]/20'
                      : 'border-stone-200 bg-white hover:border-stone-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-[#111114]">{office.name}</span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          <ShieldCheck className="h-3 w-3" /> {office.radiusMeters}m Lock
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">{office.address}</div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] font-mono text-slate-600">
                        <span>Lat: {office.latitude.toFixed(6)}</span>
                        <span>Lng: {office.longitude.toFixed(6)}</span>
                        <a
                          href={getGoogleMapsUrl(office.latitude, office.longitude)}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 font-sans font-semibold text-blue-600 hover:underline"
                        >
                          Google Maps <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>
                    {state.offices.length > 1 && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteOffice(office.id);
                        }}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        title="Remove office"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {/* Strict 50m - 100m Slider */}
                  <div className="mt-3 pt-3 border-t border-slate-200/70 flex items-center gap-3">
                    <span className="text-[11px] font-semibold text-slate-600 whitespace-nowrap">
                      Boundary (50m–100m):
                    </span>
                    <input
                      type="range"
                      min={50}
                      max={100}
                      step={5}
                      value={office.radiusMeters}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => saveOffice({ ...office, radiusMeters: Number(e.target.value) })}
                      className="flex-1 accent-blue-600"
                    />
                    <span className="w-12 text-right text-xs font-extrabold text-[#111114]">
                      {office.radiusMeters}m
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Interactive Geofence Radar Preview */}
        <div className="card-elevated p-5 xl:col-span-5 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-[#111114]">Live Geofence Radar Preview</h3>
            <p className="text-xs text-slate-500">
              Visualizing strict check-in zone for <strong>{selectedOffice?.name}</strong>
            </p>
          </div>

          <div className="my-4 flex items-center justify-center">
            <svg viewBox="0 0 280 280" className="w-full max-w-[280px] rounded-2xl bg-[#0d0d10] p-2 shadow-inner ring-1 ring-[#d4a017]/25">
              {/* Subtle grid rings */}
              <circle cx="140" cy="140" r="120" fill="none" stroke="rgba(148,163,184,0.18)" strokeDasharray="4 4" />
              <circle cx="140" cy="140" r="90" fill="none" stroke="rgba(148,163,184,0.22)" />
              <circle cx="140" cy="140" r="60" fill="none" stroke="rgba(148,163,184,0.18)" strokeDasharray="3 3" />
              <line x1="20" y1="140" x2="260" y2="140" stroke="rgba(148,163,184,0.14)" />
              <line x1="140" y1="20" x2="140" y2="260" stroke="rgba(148,163,184,0.14)" />

              {/* Dynamic Geofence Zone (scaled from 50m-100m) */}
              {selectedOffice && (
                <>
                  <circle
                    cx="140"
                    cy="140"
                    r={selectedOffice.radiusMeters * 1.15}
                    fill="rgba(16,185,129,0.18)"
                    stroke="#10b981"
                    strokeWidth="2.5"
                  />
                  <text
                    x="140"
                    y={140 - selectedOffice.radiusMeters * 1.15 - 6}
                    textAnchor="middle"
                    fill="#6ee7b7"
                    fontSize="10"
                    fontWeight="bold"
                  >
                    {selectedOffice.radiusMeters}m ALLOWED ZONE
                  </text>
                </>
              )}

              {/* Sample allowed staff dots */}
              <circle cx="158" cy="126" r="5" fill="#34d399" />
              <circle cx="122" cy="154" r="5" fill="#34d399" />
              {/* Sample blocked outside dot */}
              <circle cx="228" cy="76" r="5.5" fill="#f43f5e" />
              <text x="228" y="66" textAnchor="middle" fill="#fda4af" fontSize="8.5" fontWeight="bold">
                Blocked
              </text>

              {/* Office center pin */}
              <circle cx="140" cy="140" r="8" fill="#f0c040" stroke="#ffffff" strokeWidth="2.5" />
              <text x="140" y="266" textAnchor="middle" fill="#f0c040" fontSize="9.5" fontWeight="bold">
                {selectedOffice?.latitude.toFixed(5)}, {selectedOffice?.longitude.toFixed(5)}
              </text>
            </svg>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-500 rounded-xl bg-slate-50 px-3 py-2 border border-slate-100">
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Inside = Allowed</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Outside = Blocked</span>
          </div>
        </div>
      </div>

      {/* Shift Hours & Grace Period + Expense Caps */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="card-elevated p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-amber-500" />
            <h3 className="text-base font-bold text-[#111114]">Shift Timing &amp; Late Mark Logic</h3>
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <label className="mb-1 block font-semibold text-slate-600">Shift Start Time</label>
              <input
                type="time"
                value={shiftDraft.shiftStart}
                onChange={(e) => setShiftDraft({ ...shiftDraft, shiftStart: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-semibold outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">Shift End Time</label>
              <input
                type="time"
                value={shiftDraft.shiftEnd}
                onChange={(e) => setShiftDraft({ ...shiftDraft, shiftEnd: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-semibold outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">Grace Period (minutes)</label>
              <input
                type="number"
                min={0}
                max={60}
                value={shiftDraft.graceMinutes}
                onChange={(e) => setShiftDraft({ ...shiftDraft, graceMinutes: Number(e.target.value) || 0 })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-semibold outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">Half-Day Threshold (hrs)</label>
              <input
                type="number"
                min={1}
                max={8}
                step={0.5}
                value={shiftDraft.halfDayHoursThreshold}
                onChange={(e) =>
                  setShiftDraft({ ...shiftDraft, halfDayHoursThreshold: Number(e.target.value) || 4 })
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-semibold outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            Any Punch-In after <strong>{formatTime12h(cutoffStr)}</strong> is automatically flagged as <strong>Late</strong>.
          </div>

          <button
            onClick={() => updateShiftSettings(shiftDraft)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0d0d10] px-4 py-2.5 text-xs font-bold text-[#f0c040] hover:bg-[#1f1f26] cursor-pointer"
          >
            <Save className="h-4 w-4" /> Save Shift Rules
          </button>
        </div>

        <div className="card-elevated p-5 space-y-4">
          <h3 className="text-base font-bold text-[#111114]">Expense Category Max Limits</h3>
          <div className="space-y-2.5">
            {state.expenseLimits.map((lim) => (
              <div key={lim.category} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <span className="text-xs font-bold text-slate-700">{lim.category}</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-slate-400">Rs.</span>
                  <input
                    type="number"
                    min={0}
                    step={100}
                    defaultValue={lim.maxAmount}
                    onBlur={(e) => updateExpenseLimit(lim.category, Number(e.target.value) || 0)}
                    className="w-24 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-right text-xs font-bold text-[#111114] outline-none focus:border-[#d4a017]"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
