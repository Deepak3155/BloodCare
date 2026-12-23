import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Droplet,
  Building2,
  Navigation,
  ShieldCheck,
  AlertCircle,
  Radio,
} from 'lucide-react';
import { useLiveDonorTracking } from '../hooks/useLiveDonorTracking';

const BLOOD_GROUP_LABELS = {
  A_POSITIVE: 'A+',
  A_NEGATIVE: 'A-',
  B_POSITIVE: 'B+',
  B_NEGATIVE: 'B-',
  O_POSITIVE: 'O+',
  O_NEGATIVE: 'O-',
  AB_POSITIVE: 'AB+',
  AB_NEGATIVE: 'AB-',
};

const COMPONENT_LABELS = {
  PACKED_RED_BLOOD_CELLS: 'PRBC',
  RED_BLOOD_CELLS: 'PRBC',
  WHOLE_BLOOD: 'Whole Blood',
  PLATELETS: 'Platelets',
  FRESH_FROZEN_PLASMA: 'FFP',
  PLASMA: 'Plasma',
  CRYOPRECIPITATE: 'Cryo',
};

function formatBloodGroup(bg) {
  if (!bg) return 'O+';
  return (
    BLOOD_GROUP_LABELS[bg] ||
    String(bg).replace('_POSITIVE', '+').replace('_NEGATIVE', '-')
  );
}

function formatComponent(comp) {
  if (!comp) return 'PRBC';
  return COMPONENT_LABELS[comp] || String(comp).replace(/_/g, ' ');
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatFreshness(updatedAt, nowMs) {
  if (!updatedAt) return null;
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(updatedAt).getTime()) / 1000));
  if (diffSec < 60) return `Fresh (${diffSec}s ago)`;
  const diffMin = Math.floor(diffSec / 60);
  return `${diffMin}m ago`;
}

export function DonorLiveTrackingCard({ emergency, getAuthHeaders }) {
  const emergencyId = emergency?._id || emergency?.id;
  const [arrived, setArrived] = useState(false);
  const [arrivedAt, setArrivedAt] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const { isSharing, status, error, lastPing, startSharing, stopSharing } = useLiveDonorTracking({
    emergencyId,
    getAuthHeaders,
  });

  useEffect(() => {
    if (!lastPing?.updatedAt || arrived) return;
    setNowMs(Date.now());
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [lastPing?.updatedAt, arrived]);

  useEffect(() => {
    setArrived(false);
    setArrivedAt(null);
  }, [emergencyId]);

  const emergencyCode = emergency?.code || emergency?.emergencyCode || emergencyId;
  const bloodLabel = formatBloodGroup(emergency?.bloodGroup);
  const componentLabel = formatComponent(emergency?.componentType);
  const unitsText = emergency?.unitsRequired ? `${emergency.unitsRequired}u` : null;
  const locationText =
    emergency?.hospitalLocation ||
    emergency?.hospitalName ||
    'Assigned Emergency Centre';
  const destinationLabel = emergency?.hospitalName || locationText;

  const hospitalCoords = useMemo(() => {
    const rawLat = emergency?.hospitalLatitude ?? emergency?.latitude;
    const rawLng = emergency?.hospitalLongitude ?? emergency?.longitude;
    if (rawLat == null || rawLng == null || rawLat === '' || rawLng === '') {
      return null;
    }
    const lat = Number(rawLat);
    const lng = Number(rawLng);
    if (Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0)) {
      return { lat, lng };
    }
    return null;
  }, [emergency]);

  const routeMetrics = useMemo(() => {
    if (!lastPing?.coordinates || !hospitalCoords) return null;
    const [donorLng, donorLat] = lastPing.coordinates;
    if (!Number.isFinite(donorLat) || !Number.isFinite(donorLng)) return null;
    const km = haversineKm(donorLat, donorLng, hospitalCoords.lat, hospitalCoords.lng);
    const etaMins = Math.max(1, Math.round((km / 22) * 60));
    return {
      distanceKm: km.toFixed(1),
      etaMins,
    };
  }, [lastPing, hospitalCoords]);

  if (!emergencyId) return null;

  const isStarting = status === 'STARTING';
  const freshnessText = formatFreshness(lastPing?.updatedAt, nowMs);

  const badgeText = arrived
    ? 'ARRIVED AT HOSPITAL'
    : isStarting
    ? 'CONNECTING GPS...'
    : isSharing
    ? 'EN ROUTE (LIVE DISPATCH)'
    : status === 'STOPPED'
    ? 'TRACKING PAUSED'
    : 'STANDBY (OPT-IN READY)';

  const currentStep = arrived ? 4 : isSharing || isStarting ? 3 : 2;

  const handleToggle = () => {
    if (isStarting) return;
    if (isSharing) {
      stopSharing('MANUAL_STOP');
    } else {
      setArrived(false);
      setArrivedAt(null);
      startSharing();
    }
  };

  const handleMarkArrived = async () => {
    if (isStarting) return;
    await stopSharing('ARRIVED');
    setArrived(true);
    setArrivedAt(new Date().toISOString());
  };

  const steps = [
    { id: 1, label: 'Queued' },
    { id: 2, label: 'Accepted' },
    { id: 3, label: isSharing ? 'En Route (Active)' : 'En Route' },
    { id: 4, label: 'Arrived' },
  ];

  return (
    <div className="overflow-hidden rounded-2xl border border-rose-200 bg-white shadow-sm">
      {/* Red Emergency Dispatch Header */}
      <div className="flex items-center justify-between bg-[#C82333] px-4 py-2.5 text-white">
        <span className="text-[11px] font-bold uppercase tracking-wider truncate">
          Emergency Dispatch: {emergencyCode}
        </span>
        {isSharing && (
          <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse" />
            LIVE
          </span>
        )}
      </div>

      <div className="p-4 space-y-3.5">
        {/* Top Summary + Mini Route Preview */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span
              className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${
                arrived
                  ? 'bg-emerald-50 text-emerald-700'
                  : isSharing
                  ? 'bg-teal-50 text-[#0D9488]'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {badgeText}
            </span>
            <h4 className="mt-1.5 text-sm font-extrabold text-[#172B4D] leading-snug">
              {bloodLabel} {componentLabel}
              {unitsText ? ` · ${unitsText}` : ''}
              {emergency?.severity ? ` (${emergency.severity})` : ''}
            </h4>
            <p className="mt-0.5 text-xs text-[#64748B] truncate" title={locationText}>
              at {locationText}
            </p>
            {emergency?.hospitalName && emergency?.hospitalLocation && (
              <p className="text-[11px] font-medium text-[#475569] truncate">
                {emergency.hospitalName}
              </p>
            )}
          </div>

          {/* Stylized Mini-Map Route Preview */}
          <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-[#EEF2F6]">
            <svg viewBox="0 0 120 80" className="h-full w-full">
              <path
                d="M0 24 L120 14 M0 58 L120 48 M34 0 L28 80 M84 0 L92 80"
                stroke="#CBD5E1"
                strokeWidth="2.5"
                fill="none"
              />
              <path d="M10 72 L110 8" stroke="#E2E8F0" strokeWidth="4" fill="none" />
              <path
                d="M 28 52 Q 60 40 94 26"
                fill="none"
                stroke={arrived ? '#059669' : isSharing ? '#0D9488' : '#64748B'}
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={isSharing || arrived ? 'none' : '4 4'}
              />
            </svg>

            <div
              className="absolute bottom-2.5 left-3.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[#DC2626] text-white shadow-xs"
              title="Your live location"
            >
              {isSharing && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-60" />
              )}
              <Droplet className="relative h-3 w-3 fill-white" />
            </div>

            <div
              className="absolute right-2.5 top-2 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[#142B4A] text-white shadow-xs"
              title={locationText}
            >
              <Building2 className="h-3 w-3" />
            </div>
          </div>
        </div>

        {/* Opt-In Live Location Sharing Box */}
        <div
          className={`rounded-xl border p-3 transition-colors ${
            isSharing
              ? 'border-teal-200 bg-teal-50/40'
              : 'border-slate-200 bg-slate-50/70'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-[#172B4D]">
                Opt-In Live Location Sharing
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-[#334155]">
                Share Live Location (Scoped) ·{' '}
                <span className={isSharing ? 'text-[#0D9488]' : 'text-slate-500'}>
                  {isStarting ? 'STARTING' : isSharing ? 'ON' : 'OFF'}
                </span>
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={isSharing}
              aria-label="Toggle scoped live location sharing"
              disabled={isStarting}
              onClick={handleToggle}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-[#0D9488] focus:ring-offset-2 disabled:opacity-50 ${
                isSharing ? 'bg-[#0D9488]' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs transition-transform ${
                  isSharing ? 'translate-x-5.5' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-[#64748B]">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0D9488]" />
            <span>
              Active tracking for this STAT emergency. Auto-stops upon arrival or 2 hours. Privacy protected.
            </span>
          </p>
        </div>

        {/* Telemetry Readout Row */}
        {arrived ? (
          <div className="space-y-1 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-xs text-emerald-800">
            <div className="flex items-center gap-1.5 font-bold">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>Arrival confirmed · Live tracking auto-stopped</span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-emerald-700">
              <Navigation className="h-3 w-3 shrink-0" />
              <span>
                Arrived at <strong>{destinationLabel}</strong>
                {arrivedAt ? ` · ${new Date(arrivedAt).toLocaleTimeString()}` : ''}
              </span>
            </div>
          </div>
        ) : (
          <div className="space-y-1 text-xs text-[#334155]">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="inline-flex items-center gap-1 font-semibold text-[#172B4D]">
                <Radio className={`h-3.5 w-3.5 ${isSharing ? 'text-[#0D9488]' : 'text-slate-400'}`} />
                GPS Accuracy:
              </span>
              <span className="font-bold text-[#172B4D]">
                {lastPing?.accuracyMeters != null ? `±${Math.round(lastPing.accuracyMeters)}m` : '—'}
              </span>
              {freshnessText && (
                <>
                  <span className="text-slate-300">•</span>
                  <span className="font-semibold text-[#0D9488]">{freshnessText}</span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#64748B]">
              <Navigation className="h-3 w-3 text-[#64748B]" />
              {routeMetrics ? (
                <span>
                  Remaining: <strong className="text-[#172B4D]">{routeMetrics.distanceKm} km</strong> · ETA:{' '}
                  <strong className="text-[#172B4D]">{routeMetrics.etaMins} mins</strong>
                </span>
              ) : lastPing?.coordinates ? (
                <span>
                  Live telemetry active · Last ping{' '}
                  <strong className="text-[#172B4D]">
                    {new Date(lastPing.updatedAt).toLocaleTimeString()}
                  </strong>
                </span>
              ) : (
                <span>Toggle ON to start sending scoped GPS updates to dispatch.</span>
              )}
            </div>
          </div>
        )}

        {/* 4-Step Progress Stepper */}
        <div className="pt-1">
          <div className="relative flex items-center justify-between">
            <div className="absolute left-2 right-2 top-2.5 h-0.5 bg-slate-200" />
            <div
              className="absolute left-2 top-2.5 h-0.5 bg-[#0D9488] transition-all duration-300"
              style={{
                width: `${((currentStep - 1) / (steps.length - 1)) * 96}%`,
              }}
            />

            {steps.map((step) => {
              const isCompleted = currentStep > step.id || (arrived && step.id === 4);
              const isActive = currentStep === step.id && !isCompleted;
              return (
                <div key={step.id} className="relative z-10 flex flex-col items-center">
                  <div
                    className={`flex h-5 w-5 items-center justify-center rounded-full border-2 text-[10px] font-bold transition-colors ${
                      isCompleted
                        ? 'border-[#0D9488] bg-[#0D9488] text-white'
                        : isActive
                        ? 'border-[#0D9488] bg-white text-[#0D9488]'
                        : 'border-slate-300 bg-white text-slate-400'
                    }`}
                  >
                    {isCompleted ? (
                      <Check className="h-3 w-3 stroke-[3]" />
                    ) : isActive ? (
                      <span className="h-2 w-2 rounded-full bg-[#0D9488]" />
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-1.5 flex items-center justify-between text-[10px] font-semibold text-[#64748B]">
            {steps.map((step) => {
              const isHighlight = currentStep >= step.id;
              return (
                <span
                  key={step.id}
                  className={isHighlight ? 'text-[#172B4D]' : 'text-slate-400'}
                >
                  {step.label}
                </span>
              );
            })}
          </div>
        </div>

        {/* Error Banner */}
        {error && (
          <div className="flex items-start gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-xs font-medium text-rose-700">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Bottom Action Buttons */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            disabled={isStarting}
            onClick={handleToggle}
            className="rounded-xl border border-rose-300 bg-white px-3 py-2 text-xs font-bold text-[#C82333] transition-colors hover:bg-rose-50 disabled:opacity-50"
          >
            {isStarting ? 'Starting...' : isSharing ? 'Stop Sharing' : 'Start Sharing'}
          </button>

          <button
            type="button"
            disabled={isStarting || arrived}
            onClick={handleMarkArrived}
            className={`rounded-xl px-3 py-2 text-xs font-bold text-white transition-colors disabled:opacity-60 ${
              arrived ? 'bg-emerald-600' : 'bg-[#C82333] hover:bg-[#a71d2a]'
            }`}
          >
            {arrived ? 'Arrived ✓' : 'Mark as Arrived'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default DonorLiveTrackingCard;