import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  LocateFixed,
  MapPin,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { Employee, GeoStamp, OfficeLocation, SimulatedLocationPreset } from '../types';
import { evaluateGeofence, type GeofenceCheckResult, offsetCoordinates } from '../utils/geo';
import { getLocalTimeString } from '../utils/format';

interface SelfieCameraModalProps {
  mode: 'in' | 'out';
  employee: Employee;
  offices: OfficeLocation[];
  onClose: () => void;
  onConfirm: (selfieDataUrl: string, geo: GeoStamp) => void;
}

export const SelfieCameraModal: React.FC<SelfieCameraModalProps> = ({
  mode,
  employee,
  offices,
  onClose,
  onConfirm,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraState, setCameraState] = useState<'initializing' | 'live' | 'fallback'>('initializing');
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [liveTime, setLiveTime] = useState(getLocalTimeString());
  const [selectedPresetId, setSelectedPresetId] = useState<string>('preset-inside-emp');
  const [liveCoords, setLiveCoords] = useState<{ latitude: number; longitude: number; accuracy: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string>('Using test office GPS preset');

  const empOffice = offices.find((o) => o.id === employee.officeId) ?? offices[0];
  const otherOffice = offices.find((o) => o.id !== empOffice.id) ?? offices[0];

  const presets: SimulatedLocationPreset[] = [
    {
      id: 'preset-inside-emp',
      label: `Inside ${empOffice.name}`,
      subtitle: 'Approx. 22m from office pin',
      ...offsetCoordinates(empOffice.latitude, empOffice.longitude, 16, 15),
    },
    ...(otherOffice.id !== empOffice.id
      ? [
          {
            id: 'preset-inside-other',
            label: `Inside ${otherOffice.name}`,
            subtitle: 'Approx. 34m from branch pin',
            ...offsetCoordinates(otherOffice.latitude, otherOffice.longitude, -24, 24),
          },
        ]
      : []),
    {
      id: 'preset-outside',
      label: 'Outside Boundary (Blocked)',
      subtitle: 'Approx. 320m away from office',
      ...offsetCoordinates(empOffice.latitude, empOffice.longitude, 240, 210),
    },
    {
      id: 'preset-live-gps',
      label: 'Use Device Live GPS',
      subtitle: 'Read browser geolocation',
      latitude: empOffice.latitude,
      longitude: empOffice.longitude,
      isLive: true,
    },
  ];

  // Clock tick
  useEffect(() => {
    const id = window.setInterval(() => setLiveTime(getLocalTimeString()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Initialize webcam (with graceful fallback)
  useEffect(() => {
    let cancelled = false;
    async function startCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        if (!cancelled) setCameraState('fallback');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 480 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setCameraState('live');
      } catch {
        if (!cancelled) setCameraState('fallback');
      }
    }
    startCamera();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  const handleSelectPreset = (preset: SimulatedLocationPreset) => {
    setSelectedPresetId(preset.id);
    setCapturedImage(null); // Ensure selfie watermark always matches active GPS preset
    if (!preset.isLive) {
      setLiveCoords(null);
      setGpsStatus(`Simulated check at ${preset.label}`);
      return;
    }
    if (!navigator.geolocation) {
      setGpsStatus('Geolocation unavailable on this device.');
      return;
    }
    setGpsStatus('Acquiring satellite GPS lock...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLiveCoords({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
        setGpsStatus(`Live GPS locked (±${Math.round(pos.coords.accuracy)}m)`);
      },
      () => {
        setGpsStatus('Location permission denied. Switch to an office preset to test.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const activePreset = presets.find((p) => p.id === selectedPresetId) ?? presets[0];
  const currentLat = selectedPresetId === 'preset-live-gps' && liveCoords ? liveCoords.latitude : activePreset.latitude;
  const currentLng = selectedPresetId === 'preset-live-gps' && liveCoords ? liveCoords.longitude : activePreset.longitude;
  const currentAcc = selectedPresetId === 'preset-live-gps' && liveCoords ? liveCoords.accuracy : 9;

  const geoResult: GeofenceCheckResult = evaluateGeofence(currentLat, currentLng, offices, currentAcc);

  const captureSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = 480;
    canvas.height = 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (cameraState === 'live' && videoRef.current && videoRef.current.readyState >= 2) {
      const vw = videoRef.current.videoWidth;
      const vh = videoRef.current.videoHeight;
      const side = Math.min(vw, vh);
      const sx = (vw - side) / 2;
      const sy = (vh - side) / 2;
      ctx.save();
      ctx.translate(480, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(videoRef.current, sx, sy, side, side, 0, 0, 480, 480);
      ctx.restore();
    } else {
      // Polished simulated face-scan frame
      const grad = ctx.createLinearGradient(0, 0, 480, 480);
      grad.addColorStop(0, '#0d0d10');
      grad.addColorStop(1, employee.avatarColor);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 480, 480);

      // Avatar silhouette
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.arc(240, 185, 76, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(240, 395, 130, 110, 0, Math.PI, 0);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 58px Inter, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(employee.initials, 240, 188);
    }

    // Watermark badge
    ctx.fillStyle = mode === 'in' ? '#10b981' : '#2563eb';
    ctx.beginPath();
    ctx.roundRect(22, 22, 165, 42, 21);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(mode === 'in' ? 'CHECK-IN' : 'CHECK-OUT', 104, 43);

    // Bottom stamp bar
    ctx.fillStyle = 'rgba(7, 20, 38, 0.84)';
    ctx.fillRect(0, 378, 480, 102);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px Inter, Arial, sans-serif';
    ctx.fillText(employee.name, 22, 410);
    ctx.fillStyle = '#93c5fd';
    ctx.font = '16px Inter, Arial, sans-serif';
    ctx.fillText(`${geoResult.geoStamp.officeName}  •  ${liveTime}`, 22, 438);
    ctx.fillStyle = '#6ee7b7';
    ctx.font = 'bold 14px Inter, Arial, sans-serif';
    ctx.fillText(
      `GPS: ${currentLat.toFixed(5)}, ${currentLng.toFixed(5)} (${geoResult.distanceMeters}m)`,
      22,
      462
    );

    setCapturedImage(canvas.toDataURL('image/jpeg', 0.86));
  };

  const handleConfirm = () => {
    if (!geoResult.allowed) return;
    if (!capturedImage) {
      captureSnapshot();
      return;
    }
    onConfirm(capturedImage, geoResult.geoStamp);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg max-h-[94vh] overflow-y-auto rounded-2xl bg-white shadow-2xl border border-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between bg-[#0d0d10] px-5 py-4 text-white border-b border-[#d4a017]/30">
          <div className="flex items-center gap-3">
            <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${mode === 'in' ? 'bg-emerald-500' : 'bg-blue-500'}`}>
              <Camera className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold leading-tight">
                {mode === 'in' ? 'Selfie Punch-In Verification' : 'Selfie Punch-Out Verification'}
              </h3>
              <p className="text-xs text-[#f0c040]">World Building • Face-Scan &amp; Strict GPS Check</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-white/75 hover:bg-white/10 hover:text-white cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Camera Preview / Captured Frame */}
          <div className="relative mx-auto aspect-square max-w-[300px] overflow-hidden rounded-2xl bg-[#0d0d10] ring-4 ring-stone-100 shadow-inner">
            <canvas ref={canvasRef} className="hidden" />
            {capturedImage ? (
              <img src={capturedImage} alt="Captured selfie" className="h-full w-full object-cover" />
            ) : cameraState === 'live' ? (
              <video ref={videoRef} playsInline muted className="h-full w-full object-cover -scale-x-100" />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center text-white"
                   style={{ background: `linear-gradient(135deg, #0d0d10 0%, ${employee.avatarColor} 100%)` }}>
                <div className="flex h-24 w-24 items-center justify-center rounded-full bg-white/20 text-3xl font-extrabold ring-4 ring-white/40">
                  {employee.initials}
                </div>
                <div className="mt-4 text-sm font-semibold">{employee.name}</div>
                <div className="mt-1 rounded-full bg-black/30 px-3 py-1 text-[11px] text-blue-100">
                  {cameraState === 'initializing' ? 'Starting camera...' : 'Face-Scan Simulation Ready'}
                </div>
              </div>
            )}

            {/* Live overlays only before capture so baked-in selfie stamp never overlaps */}
            {!capturedImage && (
              <>
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="h-[68%] w-[62%] rounded-[48%] border-2 border-dashed border-emerald-300/80 shadow-[0_0_0_9999px_rgba(7,20,38,0.28)]" />
                </div>
                <div className="animate-scan-line pointer-events-none absolute left-[18%] right-[18%] h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_12px_#34d399]" />
                <div className="absolute left-3 top-3 rounded-full bg-slate-950/75 px-2.5 py-1 text-[11px] font-mono font-semibold text-white backdrop-blur">
                  {liveTime}
                </div>
                <div className={`absolute right-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase text-white ${geoResult.allowed ? 'bg-emerald-500' : 'bg-rose-500'}`}>
                  {geoResult.allowed ? 'GPS Verified' : 'Out of Range'}
                </div>
              </>
            )}
          </div>

          {/* Geofence Status Banner */}
          <div
            className={`flex items-start gap-3 rounded-xl border p-3.5 ${
              geoResult.allowed
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-rose-200 bg-rose-50 text-rose-900'
            }`}
          >
            {geoResult.allowed ? (
              <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <ShieldAlert className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
            )}
            <div className="min-w-0 flex-1 text-xs">
              <div className="font-bold text-sm">
                {geoResult.allowed
                  ? `Inside ${geoResult.nearestOffice.name}`
                  : `Blocked: Outside ${geoResult.nearestOffice.name} Boundary`}
              </div>
              <div className="mt-0.5 opacity-85">
                Distance: <strong>{geoResult.distanceMeters}m</strong> • Allowed Radius:{' '}
                <strong>{geoResult.nearestOffice.radiusMeters}m</strong> • Coords: {currentLat.toFixed(5)},{' '}
                {currentLng.toFixed(5)}
              </div>
              {!geoResult.allowed && (
                <div className="mt-1 flex items-center gap-1 font-semibold text-rose-700">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Attendance cannot be marked outside the designated GPS boundary.
                </div>
              )}
            </div>
          </div>

          {/* GPS Location Switcher (for testing strict boundary & live GPS) */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                <LocateFixed className="h-3.5 w-3.5 text-blue-600" />
                GPS Location Check
              </span>
              <span className="text-[11px] text-slate-500">{gpsStatus}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {presets.map((p) => {
                const active = p.id === selectedPresetId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectPreset(p)}
                    className={`flex items-start gap-2 rounded-lg border p-2 text-left transition cursor-pointer ${
                      active
                        ? 'border-blue-500 bg-white ring-2 ring-blue-500/15'
                        : 'border-slate-200 bg-white/70 hover:bg-white'
                    }`}
                  >
                    <MapPin className={`h-4 w-4 shrink-0 mt-0.5 ${p.id === 'preset-outside' ? 'text-rose-500' : 'text-emerald-600'}`} />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-slate-800">{p.label}</div>
                      <div className="truncate text-[10px] text-slate-500">{p.subtitle}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            {!capturedImage ? (
              <button
                type="button"
                disabled={!geoResult.allowed}
                onClick={captureSnapshot}
                className={`flex-1 flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold transition ${
                  geoResult.allowed
                    ? 'bg-[#0d0d10] text-[#f0c040] hover:bg-[#1f1f26] cursor-pointer'
                    : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                }`}
              >
                {geoResult.allowed ? (
                  <>
                    <Camera className="h-4.5 w-4.5" />
                    Capture Live Selfie
                  </>
                ) : (
                  <>
                    <ShieldAlert className="h-4.5 w-4.5" />
                    Blocked — Outside Geofence
                  </>
                )}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setCapturedImage(null)}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <RefreshCw className="h-4 w-4" />
                  Retake
                </button>
                <button
                  type="button"
                  disabled={!geoResult.allowed}
                  onClick={handleConfirm}
                  className={`flex-1 flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-white transition ${
                    geoResult.allowed
                      ? mode === 'in'
                        ? 'bg-emerald-600 hover:bg-emerald-700 cursor-pointer'
                        : 'bg-blue-600 hover:bg-blue-700 cursor-pointer'
                      : 'bg-slate-300 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <CheckCircle2 className="h-4.5 w-4.5" />
                  {geoResult.allowed
                    ? `Confirm Punch ${mode === 'in' ? 'In' : 'Out'}`
                    : 'Blocked (Outside Geofence)'}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
