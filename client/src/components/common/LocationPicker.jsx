import React, { useState } from 'react';
import { 
  Navigation, 
  MapPin, 
  Check, 
  Loader2, 
  AlertCircle, 
  X, 
  RotateCcw,
  Compass
} from 'lucide-react';
import { detectCurrentLocation, formatCoordinates } from '../../services/locationService';

/**
 * BloodCare - Reusable Centralized Location Picker & GPS Detector
 * 
 * Supports:
 * - One-click GPS detection with browser permission
 * - Reverse geocoding to city, state, country, PIN code, and coordinates
 * - Preview and explicit user confirmation before applying
 * - Graceful manual entry fallback upon denial or timeout
 * - Adaptable compact or full-featured layout modes
 */
export const LocationPicker = ({
  onLocationConfirmed,
  currentLocation = null, // e.g. { city, state, postalCode, latitude, longitude }
  compact = false,
  buttonLabel = 'Detect My Location',
  className = ''
}) => {
  const [detecting, setDetecting] = useState(false);
  const [detectedLocation, setDetectedLocation] = useState(null);
  const [error, setError] = useState(null);
  const [confirmed, setConfirmed] = useState(false);

  const handleDetect = async () => {
    setError(null);
    setConfirmed(false);
    setDetecting(true);

    try {
      const result = await detectCurrentLocation();
      setDetectedLocation(result);
    } catch (err) {
      console.warn('Geolocation detection failure:', err.message);
      setError(err.message || 'Unable to detect location. Please enter your address manually.');
      setDetectedLocation(null);
    } finally {
      setDetecting(false);
    }
  };

  const handleConfirm = () => {
    if (!detectedLocation) return;
    setConfirmed(true);
    if (onLocationConfirmed) {
      onLocationConfirmed(detectedLocation);
    }
  };

  const handleDismiss = () => {
    setDetectedLocation(null);
    setError(null);
    setConfirmed(false);
  };

  return (
    <div className={`space-y-2.5 ${className}`}>
      {/* 1. Main Action Trigger Button */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleDetect}
          disabled={detecting}
          className={`inline-flex items-center gap-1.5 font-bold transition-all cursor-pointer rounded-xl ${
            compact 
              ? 'text-xs py-1.5 px-3 bg-teal-50 text-[#0D9488] hover:bg-teal-100 border border-teal-200 shadow-2xs' 
              : 'text-xs py-2 px-3.5 bg-white text-[#142B4A] hover:bg-slate-50 border border-[#E2E8F0] shadow-xs'
          } disabled:opacity-60 disabled:cursor-not-allowed`}
          title="Detect GPS coordinates using browser Geolocation"
        >
          {detecting ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0D9488]" />
              <span>Detecting GPS Location...</span>
            </>
          ) : (
            <>
              <Navigation className="w-3.5 h-3.5 text-[#0D9488]" />
              <span>{buttonLabel}</span>
            </>
          )}
        </button>

        {/* Existing coordinates pill if saved */}
        {currentLocation?.latitude && currentLocation?.longitude && !detectedLocation && (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B] bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
            <Compass className="w-3 h-3 text-[#0D9488]" />
            <span>GPS: {formatCoordinates(currentLocation.latitude, currentLocation.longitude)}</span>
          </span>
        )}
      </div>

      {/* 2. Error Message with Manual Fallback Prompt */}
      {error && (
        <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50/80 border border-amber-200 text-amber-800 text-xs animate-in fade-in">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-semibold">{error}</p>
            <p className="text-[11px] text-amber-700 mt-0.5">
              You can comfortably type your location details into the form fields below.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            className="text-amber-600 hover:text-amber-800 p-0.5 rounded"
            title="Dismiss"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 3. Review & Confirmation Card */}
      {detectedLocation && !confirmed && (
        <div className="p-3.5 rounded-xl bg-[#F0FDF4] border border-emerald-200 shadow-2xs space-y-2.5 animate-in slide-in-from-top-1">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <MapPin className="w-3.5 h-3.5" />
              </div>
              <span className="text-xs font-bold text-[#142B4A]">
                Location Detected – Please Confirm
              </span>
            </div>
            <button
              type="button"
              onClick={handleDismiss}
              className="text-slate-400 hover:text-slate-600 p-0.5 rounded"
              title="Cancel detection"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Location Details Breakdown */}
          <div className="bg-white/80 rounded-lg p-2.5 border border-emerald-100 text-xs text-[#172B4D] space-y-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <div>
                <span className="text-[10px] uppercase font-bold text-[#64748B]">City: </span>
                <span className="font-bold">{detectedLocation.city || 'Not detected'}</span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-[#64748B]">State: </span>
                <span className="font-bold">{detectedLocation.state || 'Not detected'}</span>
              </div>
              {detectedLocation.postalCode && (
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#64748B]">PIN: </span>
                  <span className="font-mono font-bold">{detectedLocation.postalCode}</span>
                </div>
              )}
            </div>

            <div className="text-[11px] text-[#64748B] flex items-center gap-1.5 pt-0.5">
              <Compass className="w-3 h-3 text-[#0D9488]" />
              <span>{formatCoordinates(detectedLocation.latitude, detectedLocation.longitude)}</span>
            </div>
          </div>

          {/* Action Confirmation Buttons */}
          <div className="flex items-center justify-between pt-0.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleConfirm}
                className="inline-flex items-center gap-1 text-xs py-1.5 px-3 rounded-lg bg-[#0D9488] hover:bg-[#0b7c72] text-white font-bold transition-colors shadow-2xs cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Confirm & Fill Address</span>
              </button>

              <button
                type="button"
                onClick={handleDismiss}
                className="inline-flex items-center gap-1 text-xs py-1.5 px-2.5 rounded-lg text-[#64748B] hover:text-[#172B4D] hover:bg-slate-100 font-medium transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Enter Manually</span>
              </button>
            </div>

            <span className="text-[10px] text-[#64748B] hidden sm:inline">
              Data © OpenStreetMap contributors
            </span>
          </div>
        </div>
      )}

      {/* 4. Confirmed Status Banner */}
      {confirmed && (
        <div className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-semibold">
              Location confirmed: {detectedLocation?.city}, {detectedLocation?.state}
            </span>
          </div>
          <button
            type="button"
            onClick={handleDetect}
            className="text-[11px] font-bold text-[#0D9488] hover:underline"
          >
            Re-detect
          </button>
        </div>
      )}
    </div>
  );
};

export default LocationPicker;
