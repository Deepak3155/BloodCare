import React from 'react';
import { useLiveDonorTracking } from '../hooks/useLiveDonorTracking';

export function DonorLiveTrackingCard({ emergency, getAuthHeaders }) {
  const emergencyId = emergency?._id || emergency?.id;
  const { isSharing, status, error, lastPing, startSharing, stopSharing } = useLiveDonorTracking({
    emergencyId,
    getAuthHeaders,
  });

  if (!emergencyId) return null;

  return (
    <div className="rounded-xl border border-rose-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-rose-600">
            Scoped Emergency Tracking · {emergency?.code || emergencyId}
          </p>
          <h4 className="text-sm font-semibold text-slate-900">
            Share Live Location (Opt-In)
          </h4>
          <p className="text-xs text-slate-600">
            Auto-stops when the request closes or expires.
          </p>
        </div>

        <button
          type="button"
          onClick={isSharing ? () => stopSharing('MANUAL_STOP') : startSharing}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold text-white ${
            isSharing ? 'bg-slate-800 hover:bg-slate-900' : 'bg-rose-600 hover:bg-rose-700'
          }`}
        >
          {isSharing ? 'Stop Sharing' : 'Enable Live Share'}
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-600">
        <span>Status: <strong>{status}</strong></span>
        {lastPing?.accuracyMeters != null && (
          <span>Accuracy: ±{Math.round(lastPing.accuracyMeters)}m</span>
        )}
        {lastPing?.updatedAt && (
          <span>Last ping: {new Date(lastPing.updatedAt).toLocaleTimeString()}</span>
        )}
      </div>

      {error && (
        <p className="mt-2 text-xs font-medium text-rose-700">{error}</p>
      )}
    </div>
  );
}

export default DonorLiveTrackingCard;