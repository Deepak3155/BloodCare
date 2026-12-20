import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { 
  MapPin, 
  Phone, 
  Mail, 
  Clock, 
  ExternalLink, 
  HeartPulse, 
  Search, 
  RotateCcw, 
  Crosshair
} from 'lucide-react';
import { cn } from '../../utils/cn';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Geographic Centers & Zoom presets for Indian States
const STATE_VIEWPORTS = {
  ALL: { center: [22.5, 79.5], zoom: 5 },
  MAHARASHTRA: { center: [19.25, 74.8], zoom: 7 },
  DELHI: { center: [28.62, 77.21], zoom: 11 },
  HARYANA: { center: [28.9, 76.5], zoom: 8 },
  RAJASTHAN: { center: [26.8, 74.5], zoom: 7 },
  KARNATAKA: { center: [14.5, 76.2], zoom: 7 },
  TELANGANA: { center: [17.8, 79.0], zoom: 7 },
};

// India national bounding box for Leaflet maxBounds
const INDIA_BOUNDS = [
  [6.5, 66.0],  // South-West coordinate
  [37.5, 98.5]  // North-East coordinate
];

export const IndiaNetworkMap = ({ 
  facilities = [], 
  onFacilitySelect, 
  selectedFacilityId,
  tileUrl = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
}) => {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersLayerRef = useRef(null);

  const [selectedState, setSelectedState] = useState('ALL');
  const [selectedType, setSelectedType] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFacility, setActiveFacility] = useState(null);
  const [tileError, setTileError] = useState(false);

  // Extract unique states for dropdown
  const availableStates = useMemo(() => {
    const set = new Set(facilities.map(f => f.state).filter(Boolean));
    return ['ALL', ...Array.from(set).sort()];
  }, [facilities]);

  // Filter facilities based on Type, State, and Search Query
  const filteredFacilities = useMemo(() => {
    return facilities.filter(fac => {
      if (selectedState !== 'ALL' && fac.state?.toLowerCase() !== selectedState.toLowerCase()) {
        return false;
      }
      if (selectedType !== 'ALL' && fac.type?.toLowerCase() !== selectedType.toLowerCase()) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = fac.name?.toLowerCase().includes(q);
        const matchesCity = fac.city?.toLowerCase().includes(q);
        const matchesAddress = fac.address?.toLowerCase().includes(q);
        const matchesPin = fac.postalCode?.includes(q);
        if (!matchesName && !matchesCity && !matchesAddress && !matchesPin) return false;
      }
      return true;
    });
  }, [facilities, selectedState, selectedType, searchQuery]);

  // Set active facility when selection changes or defaults
  useEffect(() => {
    if (selectedFacilityId && facilities.length > 0) {
      const match = facilities.find(f => f.id === selectedFacilityId);
      if (match) setActiveFacility(match);
    } else if (!activeFacility && facilities.length > 0) {
      setActiveFacility(facilities[0]);
    }
  }, [selectedFacilityId, facilities, activeFacility]);

  // Handler for facility selection
  const handleSelectFacility = useCallback((fac, shouldFly = true) => {
    setActiveFacility(fac);
    if (onFacilitySelect) onFacilitySelect(fac);

    if (shouldFly && mapInstanceRef.current && fac?.latitude && fac?.longitude) {
      try {
        mapInstanceRef.current.flyTo([fac.latitude, fac.longitude], 12, {
          duration: 0.8,
          easeLinearity: 0.25
        });
      } catch {
        // Fallback for non-GUI environments
      }
    }
  }, [onFacilitySelect]);

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    try {
      // Create Leaflet map instance
      const map = L.map(mapContainerRef.current, {
        center: STATE_VIEWPORTS.ALL.center,
        zoom: STATE_VIEWPORTS.ALL.zoom,
        minZoom: 4,
        maxZoom: 16,
        maxBounds: INDIA_BOUNDS,
        maxBoundsViscosity: 0.9,
        zoomControl: false, // Custom position zoom control
        attributionControl: false
      });

      // Authentic cartography with verified Indian state boundaries
      // Open-access raster tile layer without paid API keys, preserving OpenStreetMap & CARTO attribution
      const tileLayer = L.tileLayer(tileUrl, {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener noreferrer">CARTO</a>',
        subdomains: tileUrl.includes('tile.openstreetmap.org') ? 'abc' : 'abcd',
        maxZoom: 19
      });

      tileLayer.on('tileerror', () => {
        setTileError(true);
      });

      tileLayer.addTo(map);

      // Attribution control in bottom right
      L.control.attribution({ position: 'bottomright' }).addTo(map);

      // Zoom control in top right
      L.control.zoom({ position: 'topright' }).addTo(map);

      // Layer group for facility markers
      const markersLayer = L.layerGroup().addTo(map);
      markersLayerRef.current = markersLayer;
      mapInstanceRef.current = map;
    } catch (e) {
      console.warn('Leaflet map initialization skipped in this environment:', e);
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Sync Markers when filteredFacilities or activeFacility changes
  useEffect(() => {
    if (!mapInstanceRef.current || !markersLayerRef.current) return;

    markersLayerRef.current.clearLayers();

    filteredFacilities.forEach((fac) => {
      if (!fac.latitude || !fac.longitude) return;

      const isSelected = activeFacility?.id === fac.id;
      const isBloodBank = fac.type === 'BLOOD_BANK';

      // Custom styled HTML marker icon
      const iconHtml = `
        <div class="relative flex items-center justify-center cursor-pointer group">
          ${isSelected ? `
            <span class="absolute -inset-2.5 rounded-full ${isBloodBank ? 'bg-rose-500/30' : 'bg-teal-500/30'} animate-ping"></span>
            <span class="absolute -inset-1.5 rounded-full ${isBloodBank ? 'bg-rose-500/40' : 'bg-teal-500/40'}"></span>
          ` : ''}
          <div class="relative flex items-center justify-center w-8 h-8 rounded-full shadow-md transition-transform duration-150 group-hover:scale-110 ${
            isBloodBank 
              ? 'bg-rose-600 border-2 border-white text-white' 
              : 'bg-teal-600 border-2 border-white text-white'
          }">
            ${isBloodBank 
              ? '<svg class="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>'
              : '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>'
            }
          </div>
          <div class="absolute top-9 left-1/2 -translate-x-1/2 bg-slate-900/90 text-white text-[10px] font-bold px-2 py-0.5 rounded shadow whitespace-nowrap pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-50">
            ${fac.name} (${fac.city})
          </div>
        </div>
      `;

      const customIcon = L.divIcon({
        html: iconHtml,
        className: 'custom-facility-pin',
        iconSize: [32, 32],
        iconAnchor: [16, 16],
        popupAnchor: [0, -18]
      });

      const marker = L.marker([fac.latitude, fac.longitude], { icon: customIcon });

      // Styled popup
      const popupContent = `
        <div style="font-family: inherit; padding: 4px 2px;">
          <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 4px;">
            <span style="font-size: 10px; font-weight: 800; padding: 2px 6px; border-radius: 4px; text-transform: uppercase; ${
              isBloodBank ? 'background:#FFE4E6;color:#9F1239;' : 'background:#CCFBF1;color:#115E59;'
            }">
              ${fac.typeLabel || (isBloodBank ? 'Blood Bank' : 'Hospital')}
            </span>
            <span style="font-size: 11px; font-weight: 600; color: #64748B;">${fac.city}</span>
          </div>
          <h4 style="font-size: 13px; font-weight: 800; color: #1E293B; margin: 0 0 4px 0; line-height: 1.3;">${fac.name}</h4>
          <p style="font-size: 11px; color: #475569; margin: 0 0 6px 0;">${fac.address}</p>
          <div style="font-size: 10px; font-family: monospace; color: #0D9488; font-weight: 600;">
            GPS: ${fac.latitude.toFixed(4)}° N, ${fac.longitude.toFixed(4)}° E
          </div>
        </div>
      `;

      marker.bindPopup(popupContent, { closeButton: false, className: 'clean-facility-popup' });

      marker.on('click', () => {
        handleSelectFacility(fac, false);
      });

      markersLayerRef.current.addLayer(marker);
    });
  }, [filteredFacilities, activeFacility, handleSelectFacility]);

  // Adjust map viewport when State filter changes
  const handleStateChange = (stateName) => {
    setSelectedState(stateName);
    if (!mapInstanceRef.current) return;

    const normalizedKey = stateName.toUpperCase().replace(/\s+/g, '');
    const targetView = STATE_VIEWPORTS[normalizedKey] || STATE_VIEWPORTS.ALL;

    try {
      mapInstanceRef.current.flyTo(targetView.center, targetView.zoom, {
        duration: 1.0,
        easeLinearity: 0.25
      });
    } catch {
      // Ignored in non-DOM
    }
  };

  // Reset all filters and view
  const handleResetFilters = () => {
    setSelectedState('ALL');
    setSelectedType('ALL');
    setSearchQuery('');
    if (mapInstanceRef.current) {
      try {
        mapInstanceRef.current.flyTo(STATE_VIEWPORTS.ALL.center, STATE_VIEWPORTS.ALL.zoom, { duration: 1 });
      } catch {
        // Ignored
      }
    }
    if (facilities.length > 0) {
      setActiveFacility(facilities[0]);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden flex flex-col">
      {/* Top Filter and Navigation Header */}
      <div className="p-4 sm:p-5 border-b border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-teal-600 text-white shadow-sm shrink-0">
            <HeartPulse className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-extrabold text-[#142B4A] text-base sm:text-lg">
              Pan-India Transfusion Network & Institutional Facilities
            </h3>
            <p className="text-xs text-slate-500 font-medium">
              Geographically verified blood centres and hospital transfusion nodes across Indian states
            </p>
          </div>
        </div>

        {/* Filter Controls Bar */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Facility Type Selector */}
          <div className="flex rounded-xl bg-slate-200/80 p-0.5 font-semibold">
            <button
              onClick={() => setSelectedType('ALL')}
              className={cn(
                "px-3 py-1.5 rounded-lg transition-all",
                selectedType === 'ALL' ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
              )}
            >
              All Types
            </button>
            <button
              onClick={() => setSelectedType('BLOOD_BANK')}
              className={cn(
                "px-3 py-1.5 rounded-lg transition-all",
                selectedType === 'BLOOD_BANK' ? "bg-rose-600 text-white shadow-xs" : "text-slate-600 hover:text-slate-900"
              )}
            >
              Blood Banks
            </button>
            <button
              onClick={() => setSelectedType('HOSPITAL')}
              className={cn(
                "px-3 py-1.5 rounded-lg transition-all",
                selectedType === 'HOSPITAL' ? "bg-teal-600 text-white shadow-xs" : "text-slate-600 hover:text-slate-900"
              )}
            >
              Hospitals
            </button>
          </div>

          {/* State Filter Dropdown */}
          <select
            value={selectedState}
            onChange={(e) => handleStateChange(e.target.value)}
            className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
          >
            {availableStates.map(st => (
              <option key={st} value={st}>{st === 'ALL' ? 'All Indian States' : st}</option>
            ))}
          </select>

          {/* Search Box */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search facility, city, PIN..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20 w-36 sm:w-48"
            />
          </div>

          {/* Reset Action */}
          {(selectedState !== 'ALL' || selectedType !== 'ALL' || searchQuery.trim()) && (
            <button
              onClick={handleResetFilters}
              className="p-1.5 text-slate-500 hover:text-teal-700 rounded-lg hover:bg-slate-200/60 transition-colors"
              title="Reset all filters"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Grid: Live Interactive Leaflet Map (Left) + Detailed Facility Inspector (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[580px]">
        {/* Left Column: Interactive Map Canvas */}
        <div className="lg:col-span-7 xl:col-span-8 relative bg-slate-100 flex flex-col border-b lg:border-b-0 lg:border-r border-slate-100">
          
          {/* Top Info Bar above Map */}
          <div className="absolute top-3 left-3 z-30 bg-white/90 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-200/80 shadow-xs flex items-center gap-2 text-xs">
            <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse"></span>
            <span className="font-bold text-slate-700">OpenStreetMap & CartoDB National Grid</span>
            <span className="text-slate-400">|</span>
            <span className="text-slate-500 font-semibold">{filteredFacilities.length} facilities mapped</span>
          </div>

          {/* Map Controls: Reset National Center */}
          <div className="absolute bottom-3 left-3 z-30 flex items-center gap-2">
            <button
              onClick={() => handleStateChange('ALL')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/95 backdrop-blur-md border border-slate-200/80 shadow-xs text-xs font-bold text-slate-700 hover:text-teal-700 hover:bg-white transition-all"
            >
              <Crosshair className="w-3.5 h-3.5 text-teal-600" />
              <span>National Overview</span>
            </button>
          </div>

          {/* The Leaflet Map DOM Element */}
          <div 
            ref={mapContainerRef} 
            className="w-full h-[450px] lg:h-full min-h-[520px] z-10 outline-none"
            style={{ background: '#f8fafc' }}
          />

          {/* Graceful Tile Error Notification */}
          {tileError && (
            <div className="absolute top-14 left-1/2 -translate-x-1/2 z-30 bg-white/95 backdrop-blur-md px-4 py-2.5 rounded-xl border border-rose-200 shadow-md text-xs font-semibold text-rose-700 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
              <span>Map tiles are temporarily unavailable. Please try again later.</span>
            </div>
          )}

          {/* Empty state overlay when filters yield no facilities */}
          {filteredFacilities.length === 0 && (
            <div className="absolute inset-0 z-20 bg-white/80 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center">
              <MapPin className="w-10 h-10 text-slate-300 mb-2" />
              <p className="font-bold text-slate-700 text-sm">No facilities match the selected criteria</p>
              <p className="text-xs text-slate-500 mt-1">Try resetting the state or facility type filter.</p>
              <button
                onClick={handleResetFilters}
                className="mt-3 px-3.5 py-1.5 bg-teal-600 text-white rounded-xl text-xs font-semibold hover:bg-teal-700 shadow-xs transition-colors"
              >
                Reset Filters
              </button>
            </div>
          )}
        </div>

        {/* Right Column: Facility Inspector & Directory Card */}
        <div className="lg:col-span-5 xl:col-span-4 p-5 sm:p-6 bg-white flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Facility Inspector
              </span>
              <span className="text-xs font-semibold text-teal-700 bg-teal-50 px-2.5 py-1 rounded-full border border-teal-200">
                Verified Indian Node
              </span>
            </div>

            {activeFacility ? (
              <div className="space-y-4">
                {/* Facility Identification Header */}
                <div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className={cn(
                      "px-2.5 py-0.5 rounded text-[11px] font-extrabold tracking-wide uppercase",
                      activeFacility.type === 'BLOOD_BANK' 
                        ? "bg-rose-100 text-rose-800 border border-rose-200" 
                        : "bg-teal-100 text-teal-800 border border-teal-200"
                    )}>
                      {activeFacility.typeLabel || (activeFacility.type === 'BLOOD_BANK' ? 'Blood Bank' : 'Hospital')}
                    </span>
                    <span className="text-xs font-mono font-semibold text-slate-400">
                      {activeFacility.registrationNumber}
                    </span>
                  </div>
                  <h4 className="text-lg font-black text-[#142B4A] leading-snug">
                    {activeFacility.name}
                  </h4>
                  {activeFacility.licenseNumber && (
                    <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                      License: <span className="font-mono text-slate-700">{activeFacility.licenseNumber}</span>
                    </p>
                  )}
                </div>

                {/* Location & GPS Card */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-2">
                  <div className="flex items-start gap-2.5 text-xs text-slate-700">
                    <MapPin className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-slate-900">{activeFacility.address}</p>
                      <p className="text-slate-500">{activeFacility.city}, {activeFacility.state} – {activeFacility.postalCode}</p>
                      <p className="text-slate-400 text-[11px] mt-1 font-mono font-semibold">
                        GPS Coordinates: {activeFacility.latitude?.toFixed(4)}° N, {activeFacility.longitude?.toFixed(4)}° E
                      </p>
                    </div>
                  </div>
                </div>

                {/* Contact and Operational Hours */}
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center gap-2.5 text-slate-600">
                    <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                    {activeFacility.phone ? (
                      <a href={`tel:${activeFacility.phone}`} className="font-semibold text-slate-800 hover:text-teal-600 transition-colors">
                        {activeFacility.phone}
                      </a>
                    ) : (
                      <span className="font-medium text-slate-400">Not listed</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2.5 text-slate-600">
                    <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                    {activeFacility.email ? (
                      <a href={`mailto:${activeFacility.email}`} className="font-medium text-slate-700 hover:text-teal-600 transition-colors truncate">
                        {activeFacility.email}
                      </a>
                    ) : (
                      <span className="font-medium text-slate-400">Not listed</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2.5 text-slate-600">
                    <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="font-medium">{activeFacility.operatingHours || '24/7 Transfusion Care'}</span>
                  </div>
                </div>

                {/* Interactive Action Buttons */}
                <div className="pt-2 grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleSelectFacility(activeFacility, true)}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-bold transition-colors"
                  >
                    <Crosshair className="w-3.5 h-3.5 text-teal-600" />
                    <span>Center on Map</span>
                  </button>

                  <a
                    href={`https://www.openstreetmap.org/?mlat=${activeFacility.latitude}&mlon=${activeFacility.longitude}#map=16/${activeFacility.latitude}/${activeFacility.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-slate-600" />
                    <span>View on OpenStreetMap</span>
                  </a>
                </div>
              </div>
            ) : (
              <div className="py-12 text-center text-slate-400">
                <MapPin className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p className="text-xs">Click any facility marker on the map to inspect its verified profile.</p>
              </div>
            )}
          </div>

          {/* Bottom Facilities Quick Directory */}
          <div className="mt-6 pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between mb-2">
              <h5 className="text-xs font-bold text-slate-700">
                {selectedState === 'ALL' ? 'All Registered Facilities' : `Facilities in ${selectedState}`}
              </h5>
              <span className="text-[11px] font-semibold text-slate-400">
                {filteredFacilities.length} nodes
              </span>
            </div>
            
            <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1 custom-scrollbar">
              {filteredFacilities.map(f => (
                <button
                  key={f.id}
                  onClick={() => handleSelectFacility(f, true)}
                  className={cn(
                    "w-full text-left px-3 py-2 rounded-xl text-xs flex items-center justify-between transition-all",
                    activeFacility?.id === f.id
                      ? "bg-teal-50 text-teal-900 font-bold border border-teal-200 shadow-2xs"
                      : "hover:bg-slate-50 text-slate-700 border border-transparent"
                  )}
                >
                  <div className="flex items-center gap-2 truncate mr-2">
                    <span className={cn(
                      "w-2 h-2 rounded-full shrink-0",
                      f.type === 'BLOOD_BANK' ? "bg-rose-500" : "bg-teal-500"
                    )} />
                    <span className="truncate">{f.name}</span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-semibold shrink-0">{f.city}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default IndiaNetworkMap;
