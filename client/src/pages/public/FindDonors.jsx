import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { searchDonors } from '../../features/donor/services/donorApi';
import api from '../../services/api';
import { mlService } from '../../services/ml.service';
import useAuthStore from '../../store/authStore';
import DonorMatchBadge from '../../components/DonorMatchBadge';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { 
  Search, 
  MapPin, 
  Droplet, 
  ShieldCheck, 
  CheckCircle2, 
  Zap, 
  RotateCcw, 
  X, 
  ChevronRight, 
  ChevronLeft,
  Heart, 
  Lock, 
  Building2,
  SlidersHorizontal,
  Clock,
  Navigation,
  Loader2,
  Check,
  AlertCircle,
  Sparkles
} from 'lucide-react';
import { detectCurrentLocation } from '../../services/locationService';

const BLOOD_GROUPS = [
  { code: 'ALL', label: 'All Groups', value: '' },
  { code: 'O-', label: 'O-', value: 'O_NEGATIVE' },
  { code: 'O+', label: 'O+', value: 'O_POSITIVE' },
  { code: 'A+', label: 'A+', value: 'A_POSITIVE' },
  { code: 'A-', label: 'A-', value: 'A_NEGATIVE' },
  { code: 'B+', label: 'B+', value: 'B_POSITIVE' },
  { code: 'B-', label: 'B-', value: 'B_NEGATIVE' },
  { code: 'AB+', label: 'AB+', value: 'AB_POSITIVE' },
  { code: 'AB-', label: 'AB-', value: 'AB_NEGATIVE' },
];

const NORMALIZE_BLOOD_GROUP = {
  'A+': 'A_POSITIVE',
  'A-': 'A_NEGATIVE',
  'B+': 'B_POSITIVE',
  'B-': 'B_NEGATIVE',
  'O+': 'O_POSITIVE',
  'O-': 'O_NEGATIVE',
  'AB+': 'AB_POSITIVE',
  'AB-': 'AB_NEGATIVE',
  'A_POSITIVE': 'A_POSITIVE',
  'A_NEGATIVE': 'A_NEGATIVE',
  'B_POSITIVE': 'B_POSITIVE',
  'B_NEGATIVE': 'B_NEGATIVE',
  'O_POSITIVE': 'O_POSITIVE',
  'O_NEGATIVE': 'O_NEGATIVE',
  'AB_POSITIVE': 'AB_POSITIVE',
  'AB_NEGATIVE': 'AB_NEGATIVE',
};

const FORMAT_BLOOD_GROUP = {
  'A_POSITIVE': 'A+',
  'A_NEGATIVE': 'A-',
  'B_POSITIVE': 'B+',
  'B_NEGATIVE': 'B-',
  'O_POSITIVE': 'O+',
  'O_NEGATIVE': 'O-',
  'AB_POSITIVE': 'AB+',
  'AB_NEGATIVE': 'AB-',
};

const COMPATIBLE_DONORS = {
  'O-': ['O-'],
  'O+': ['O-', 'O+'],
  'A-': ['O-', 'A-'],
  'A+': ['O-', 'O+', 'A-', 'A+'],
  'B-': ['O-', 'B-'],
  'B+': ['O-', 'O+', 'B-', 'B+'],
  'AB-': ['O-', 'A-', 'B-', 'AB-'],
  'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
};

const monthsSince = (dateValue, totalDonations) => {
  if (dateValue) {
    const months =
      (Date.now() - new Date(dateValue).getTime()) / (1000 * 60 * 60 * 24 * 30.4375);
    if (Number.isFinite(months) && months >= 0) {
      return Number(months.toFixed(1));
    }
  }
  return totalDonations > 0 ? 4.0 : 12.0;
};

const FindDonors = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const auth = useAuthStore();
  const isAuthenticated = Boolean(
    auth?.accessToken || auth?.token || auth?.isAuthenticated || auth?.user
  );

  // Parse initial query params safely
  const initialParams = useMemo(() => {
    const rawBg = searchParams.get('bloodGroup') || '';
    const normalizedBg = NORMALIZE_BLOOD_GROUP[rawBg.trim().toUpperCase()] || NORMALIZE_BLOOD_GROUP[rawBg.trim()] || '';
    const rawCity = searchParams.get('city') || '';
    return {
      bloodGroup: normalizedBg,
      city: rawCity
    };
  }, [searchParams]);

  const [bloodGroup, setBloodGroup] = useState(initialParams.bloodGroup);
  const [cityInput, setCityInput] = useState(initialParams.city);
  const [emergencyOnly, setEmergencyOnly] = useState(false);
  const [availabilityFilter, setAvailabilityFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  
  // GPS Location States
  const [detectingLocation, setDetectingLocation] = useState(false);
  const [detectedCoords, setDetectedCoords] = useState(null); // { latitude, longitude, city, state, country }
  const [locationError, setLocationError] = useState(null);
  const [sortByDistance, setSortByDistance] = useState(false);

  const [results, setResults] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalDonor, setModalDonor] = useState(null);

  // ML Ranking State (authenticated sessions only)
  const [mlRanking, setMlRanking] = useState({
    loading: false,
    fallback: false,
    scoresById: {},
  });
  const [sortByMl, setSortByMl] = useState(false);

  // Active request ref to prevent race conditions from overlapping updates
  const activeRequestRef = useRef(0);

  // Execute server-side search with all active filters and pagination
  const executeSearch = useCallback(async (overrides = {}) => {
    const requestId = ++activeRequestRef.current;
    setLoading(true);
    setError('');

    const targetBg = overrides.bloodGroup !== undefined ? overrides.bloodGroup : bloodGroup;
    const targetCity = overrides.city !== undefined ? overrides.city : cityInput;
    const targetEmergency = overrides.emergencyOnly !== undefined ? overrides.emergencyOnly : emergencyOnly;
    const targetAvailability = overrides.availabilityFilter !== undefined ? overrides.availabilityFilter : availabilityFilter;
    const targetPage = overrides.page !== undefined ? overrides.page : page;
    const targetCoords = overrides.coords !== undefined ? overrides.coords : detectedCoords;
    const targetSortBy = overrides.sortBy !== undefined ? overrides.sortBy : (sortByDistance ? 'distance' : undefined);

    try {
      const cleanParams = { page: targetPage, limit: 20 };
      if (targetBg) cleanParams.bloodGroup = targetBg;
      if (targetCity?.trim()) cleanParams.city = targetCity.trim();
      if (targetEmergency) cleanParams.emergencyAvailability = true;
      if (targetAvailability && targetAvailability !== 'ALL') cleanParams.availabilityStatus = targetAvailability;
      if (targetCoords?.latitude !== undefined && targetCoords?.longitude !== undefined) {
        cleanParams.latitude = targetCoords.latitude;
        cleanParams.longitude = targetCoords.longitude;
        if (targetSortBy) cleanParams.sortBy = targetSortBy;
      }

      const res = await searchDonors(cleanParams);
      if (requestId === activeRequestRef.current) {
        const items = res?.data?.data?.items || [];
        const pag = res?.data?.data?.pagination || { page: targetPage, limit: 20, total: items.length, pages: 1 };
        setResults(items);
        setPagination(pag);
        setPage(pag.page);
      }
    } catch (err) {
      if (requestId === activeRequestRef.current) {
        console.error('Failed to fetch donors:', err);
        setError('Unable to load voluntary donors at this time. Please verify your network connection and try again.');
        setResults([]);
        setPagination({ page: 1, limit: 20, total: 0, pages: 1 });
      }
    } finally {
      if (requestId === activeRequestRef.current) {
        setLoading(false);
      }
    }
  }, [bloodGroup, cityInput, emergencyOnly, availabilityFilter, page, detectedCoords, sortByDistance]);

  // Sync state with URL params on initial mount
  useEffect(() => {
    const { bloodGroup: bg, city: ct } = initialParams;
    setBloodGroup(bg);
    setCityInput(ct);
    setPage(1);
    executeSearch({ bloodGroup: bg, city: ct, page: 1 });
  }, [initialParams, executeSearch]);

  // Formatted blood group code helper
  const getDisplayGroup = useCallback((groupCode) => {
    return FORMAT_BLOOD_GROUP[groupCode] || groupCode?.replace('_POSITIVE', '+').replace('_NEGATIVE', '-') || '—';
  }, []);

  // Rank visible donors via ML proxy when user is authenticated
  useEffect(() => {
    let active = true;

    async function rankResults() {
      if (!isAuthenticated || !results.length) {
        setMlRanking({ loading: false, fallback: false, scoresById: {} });
        return;
      }

      setMlRanking((prev) => ({ ...prev, loading: true }));
      try {
        const selectedRecipientBg = bloodGroup ? getDisplayGroup(bloodGroup) : null;
        const candidates = results.map((donor) => {
          const donorBg = donor.bloodGroup ? getDisplayGroup(donor.bloodGroup) : 'O+';
          const recipientBg = selectedRecipientBg || donorBg;
          const totalDonations = Number(donor.totalDonations || 0);
          const isCompatible = selectedRecipientBg
            ? (COMPATIBLE_DONORS[recipientBg] || [recipientBg]).includes(donorBg)
            : true;

          return {
            donor_id: String(donor.id || donor._id),
            donor_blood_group: donorBg,
            recipient_blood_group: recipientBg,
            donor_age_years: Number(donor.age || 28),
            hemoglobin_g_dl: Number(donor.hemoglobin || 14.0),
            recency_months: monthsSince(donor.lastDonationDate, totalDonations),
            frequency_total_donations: totalDonations,
            distance_km:
              typeof donor.approximateDistanceKm === 'number'
                ? Number(donor.approximateDistanceKm)
                : 5.0,
            eligible_by_sample_rule: donor.availabilityStatus === 'AVAILABLE' ? 1 : 0,
            blood_group_compatible: isCompatible ? 1 : 0,
          };
        });

        const maxDist = candidates.reduce((m, c) => Math.max(m, c.distance_km || 0), 25);

        const res = await mlService.rankDonors(api, {
          max_radius_km: Math.max(50, Math.ceil(maxDist) + 10),
          top_k: candidates.length,
          donors: candidates,
        });

        if (!active) return;

        const rankedList =
          res?.data?.ranked_donors ||
          res?.data?.donors ||
          res?.data?.items ||
          (Array.isArray(res?.data) ? res.data : []);

        const scoresById = {};
        rankedList.forEach((item) => {
          const id = String(item.donor_id ?? item.id ?? item._id ?? '');
          if (!id) return;
          scoresById[id] = {
            availabilityProbability:
              typeof item.availability_probability === 'number'
                ? item.availability_probability
                : typeof item.availabilityProbability === 'number'
                  ? item.availabilityProbability
                  : typeof item.probability === 'number'
                    ? item.probability
                    : null,
            combinedScore:
              typeof item.combined_score === 'number'
                ? item.combined_score
                : typeof item.combinedScore === 'number'
                  ? item.combinedScore
                  : typeof item.score === 'number'
                    ? item.score
                    : null,
          };
        });

        setMlRanking({
          loading: false,
          fallback: Boolean(res?.fallback),
          scoresById,
        });
      } catch {
        if (!active) return;
        setMlRanking({ loading: false, fallback: true, scoresById: {} });
      }
    }

    rankResults();
    return () => {
      active = false;
    };
  }, [results, bloodGroup, isAuthenticated, getDisplayGroup]);

  const displayedResults = useMemo(() => {
    if (!sortByMl || !isAuthenticated) return results;
    return [...results].sort((a, b) => {
      const scoreA =
        mlRanking.scoresById[String(a.id || a._id)]?.combinedScore ??
        mlRanking.scoresById[String(a.id || a._id)]?.availabilityProbability ??
        -1;
      const scoreB =
        mlRanking.scoresById[String(b.id || b._id)]?.combinedScore ??
        mlRanking.scoresById[String(b.id || b._id)]?.availabilityProbability ??
        -1;
      return scoreB - scoreA;
    });
  }, [results, sortByMl, isAuthenticated, mlRanking.scoresById]);

  const hasMlScores = Object.keys(mlRanking.scoresById).length > 0;

  // Handle Blood Group Selection (resets to page 1)
  const handleBloodGroupSelect = (groupValue) => {
    setBloodGroup(groupValue);
    setPage(1);
    const newParams = new URLSearchParams(searchParams);
    if (groupValue) {
      newParams.set('bloodGroup', groupValue);
    } else {
      newParams.delete('bloodGroup');
    }
    setSearchParams(newParams);
    executeSearch({ bloodGroup: groupValue, page: 1 });
  };

  // Handle Form Submission (resets to page 1)
  const handleSearchSubmit = (e) => {
    if (e) e.preventDefault();
    setPage(1);
    const newParams = new URLSearchParams(searchParams);
    if (bloodGroup) newParams.set('bloodGroup', bloodGroup);
    else newParams.delete('bloodGroup');
    if (cityInput.trim()) newParams.set('city', cityInput.trim());
    else newParams.delete('city');
    setSearchParams(newParams);
    executeSearch({ bloodGroup, city: cityInput, page: 1 });
  };

  // Handle Emergency Toggle (resets to page 1)
  const handleEmergencyToggle = (e) => {
    const nextVal = e.target.checked;
    setEmergencyOnly(nextVal);
    setPage(1);
    executeSearch({ emergencyOnly: nextVal, page: 1 });
  };

  // Handle Availability Status Change (resets to page 1)
  const handleAvailabilityChange = (e) => {
    const nextVal = e.target.value;
    setAvailabilityFilter(nextVal);
    setPage(1);
    executeSearch({ availabilityFilter: nextVal, page: 1 });
  };

  // Handle Page Navigation (preserves existing filters)
  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > pagination.pages || newPage === page || loading) return;
    setPage(newPage);
    executeSearch({ page: newPage });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Handle GPS detection using centralized location service
  const handleDetectLocation = async () => {
    setLocationError(null);
    setDetectingLocation(true);

    try {
      const loc = await detectCurrentLocation();
      const coords = {
        latitude: loc.latitude,
        longitude: loc.longitude,
        city: loc.city || '',
        state: loc.state || '',
        country: loc.country || 'India'
      };
      setDetectedCoords(coords);
      setSortByDistance(true);

      const cityToUse = loc.city || cityInput;
      if (loc.city) {
        setCityInput(loc.city);
      }

      setPage(1);
      const newParams = new URLSearchParams(searchParams);
      if (bloodGroup) newParams.set('bloodGroup', bloodGroup);
      if (cityToUse) newParams.set('city', cityToUse);
      setSearchParams(newParams);

      executeSearch({
        city: cityToUse,
        coords,
        sortBy: 'distance',
        page: 1
      });
    } catch (err) {
      console.warn('Geolocation detection failure:', err.message);
      setLocationError(err.message || 'Unable to detect location. Please enter your location manually.');
    } finally {
      setDetectingLocation(false);
    }
  };

  // Clear GPS coordinates
  const handleClearGps = () => {
    setDetectedCoords(null);
    setSortByDistance(false);
    setLocationError(null);
    setPage(1);
    executeSearch({
      coords: null,
      sortBy: undefined,
      page: 1
    });
  };

  // Reset all filters and pagination
  const handleResetFilters = () => {
    setBloodGroup('');
    setCityInput('');
    setEmergencyOnly(false);
    setAvailabilityFilter('ALL');
    setDetectedCoords(null);
    setSortByDistance(false);
    setSortByMl(false);
    setLocationError(null);
    setPage(1);
    setSearchParams(new URLSearchParams());
    executeSearch({ 
      bloodGroup: '', 
      city: '', 
      emergencyOnly: false, 
      availabilityFilter: 'ALL', 
      coords: null,
      sortBy: undefined,
      page: 1 
    });
  };

  // Reset only availability filters (Case B empty state)
  const handleResetAvailabilityOnly = () => {
    setEmergencyOnly(false);
    setAvailabilityFilter('ALL');
    setPage(1);
    executeSearch({ 
      emergencyOnly: false, 
      availabilityFilter: 'ALL', 
      page: 1 
    });
  };

  const hasAvailabilityFilters = emergencyOnly || availabilityFilter !== 'ALL';

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#172B4D] pb-16">
      {/* Breadcrumb & Hero Header */}
      <div className="bg-white border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
          <nav className="flex items-center gap-2 text-xs font-semibold text-[#64748B] mb-4">
            <Link to="/" className="hover:text-[#142B4A] transition-colors">Home</Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-[#172B4D]">Find Donors</span>
          </nav>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0D9488]/10 text-[#0D9488] border border-[#0D9488]/20 text-xs font-bold uppercase tracking-wider mb-3">
                <span className="w-2 h-2 rounded-full bg-[#0D9488] animate-pulse"></span>
                Community Lifeline Network
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold text-[#172B4D] tracking-tight">
                Find Voluntary Blood Donors
              </h1>
              <p className="mt-2 text-sm sm:text-base text-[#64748B] font-medium max-w-2xl leading-relaxed">
                Search registered voluntary donors by blood group and geographic location.
              </p>
            </div>

            {/* Quick Stats Banner / Reassurance */}
            <div className="shrink-0 flex items-center gap-3 p-3.5 rounded-xl bg-[#F8F9FF] border border-[#E2E8F0]">
              <div className="w-10 h-10 rounded-lg bg-[#142B4A]/10 text-[#142B4A] flex items-center justify-center font-bold">
                <ShieldCheck className="w-5 h-5 text-[#0D9488]" />
              </div>
              <div className="text-xs">
                <div className="font-bold text-[#172B4D]">Privacy-Protected Directory</div>
                <div className="text-[#64748B]">Direct donor contact details protected</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Donor Privacy Notice Banner */}
        <div className="mb-6 p-4 rounded-xl bg-teal-50/70 border border-teal-200/60 flex items-start sm:items-center justify-between gap-4 text-xs text-teal-900">
          <div className="flex items-center gap-2.5">
            <Lock className="w-4 h-4 text-[#0D9488] shrink-0" />
            <span>
              <strong>Voluntary Donor Privacy Protection:</strong> Direct telephone numbers and residential addresses are not published on the directory. Blood requests are coordinated through authorized blood bank and clinical facilities.
            </span>
          </div>
          <Link 
            to="/auth/register" 
            className="shrink-0 font-bold text-[#0D9488] hover:underline flex items-center gap-1"
          >
            Register as Donor <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Search & Filter Control Panel */}
        <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs p-5 sm:p-6 mb-8">
          {/* Blood Group Quick-Select Bar */}
          <div className="mb-5">
            <label className="block text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2.5">
              Select Blood Group
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {BLOOD_GROUPS.map((group) => {
                const isSelected = bloodGroup === group.value;
                return (
                  <button
                    key={group.code}
                    type="button"
                    onClick={() => handleBloodGroupSelect(group.value)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#142B4A] text-white shadow-sm ring-2 ring-[#142B4A]/20 scale-105'
                        : 'bg-[#F5F7FA] text-[#172B4D] hover:bg-slate-200/80 border border-[#E2E8F0]'
                    }`}
                  >
                    {group.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Location & Controls Form */}
          <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
            {/* City / District Input with GPS Detection */}
            <div className="md:col-span-5">
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="city-input" className="block text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  City / District
                </label>
                <button
                  type="button"
                  onClick={handleDetectLocation}
                  disabled={detectingLocation}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0D9488] hover:text-[#0b766c] cursor-pointer transition-colors disabled:opacity-60"
                  title="Detect current location via browser GPS"
                >
                  {detectingLocation ? (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span>Detecting...</span>
                    </>
                  ) : (
                    <>
                      <Navigation className="w-3 h-3" />
                      <span>Use My Location</span>
                    </>
                  )}
                </button>
              </div>
              <div className="relative">
                <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
                <input
                  id="city-input"
                  type="text"
                  placeholder="e.g. Gurugram, Mumbai, Bengaluru..."
                  value={cityInput}
                  onChange={(e) => setCityInput(e.target.value)}
                  className="w-full h-11 pl-10 pr-9 rounded-xl border border-[#E2E8F0] bg-[#F8F9FF] text-sm text-[#172B4D] placeholder-[#94A3B8] font-medium focus:outline-none focus:ring-2 focus:ring-[#0D9488] focus:border-transparent transition-all"
                />
                {cityInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setCityInput('');
                      setPage(1);
                      const newParams = new URLSearchParams(searchParams);
                      newParams.delete('city');
                      setSearchParams(newParams);
                      executeSearch({ city: '', page: 1 });
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#172B4D] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Detected Location Confirmation & Status */}
              {detectedCoords && (
                <div className="mt-1.5 flex items-center justify-between text-[11px] bg-teal-50 text-teal-800 px-2.5 py-1 rounded-lg border border-teal-200">
                  <span className="flex items-center gap-1 font-medium truncate">
                    <Check className="w-3 h-3 text-[#0D9488] shrink-0" />
                    <span>GPS Active: <strong>{detectedCoords.city}{detectedCoords.state ? `, ${detectedCoords.state}` : ''}</strong></span>
                    <span className="text-teal-600">({detectedCoords.country || 'India'})</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleClearGps}
                    className="text-teal-600 hover:text-teal-900 font-bold ml-2 cursor-pointer shrink-0"
                    title="Clear GPS location"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}

              {/* Geolocation Error / Manual Fallback Message */}
              {locationError && (
                <div className="mt-1.5 text-[11px] text-amber-800 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>{locationError}</span>
                  </div>
                  <button 
                    type="button" 
                    onClick={() => setLocationError(null)} 
                    className="ml-2 text-amber-600 hover:text-amber-900 cursor-pointer shrink-0"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>

            {/* Availability Status Filter */}
            <div className="md:col-span-3">
              <label htmlFor="availability-filter" className="block text-xs font-bold uppercase tracking-wider text-[#64748B] mb-1.5">
                Availability Status
              </label>
              <select
                id="availability-filter"
                value={availabilityFilter}
                onChange={handleAvailabilityChange}
                className="w-full h-11 px-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8F9FF] text-sm text-[#172B4D] font-medium focus:outline-none focus:ring-2 focus:ring-[#0D9488] focus:border-transparent transition-all cursor-pointer"
              >
                <option value="ALL">All Statuses</option>
                <option value="AVAILABLE">Available to Donate</option>
                <option value="UNAVAILABLE">Temporarily Unavailable</option>
              </select>
            </div>

            {/* Emergency Readiness Quick Checkbox */}
            <div className="md:col-span-2 flex items-center h-11">
              <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-bold text-[#172B4D]">
                <input
                  type="checkbox"
                  checked={emergencyOnly}
                  onChange={handleEmergencyToggle}
                  className="w-4 h-4 rounded text-[#F06464] border-[#CBD5E1] focus:ring-[#F06464] cursor-pointer"
                />
                <span className="flex items-center gap-1 text-[#dc3e3e]">
                  <Zap className="w-3.5 h-3.5 fill-[#F06464] text-[#F06464]" />
                  Emergency Ready
                </span>
              </label>
            </div>

            {/* Search & Action Buttons */}
            <div className="md:col-span-2 flex gap-2">
              <Button
                type="submit"
                variant="primary"
                size="md"
                className="flex-1 gap-2"
                disabled={loading}
              >
                <Search className="w-4 h-4" />
                <span>Search</span>
              </Button>

              <button
                type="button"
                onClick={handleResetFilters}
                title="Reset Filters"
                className="h-11 w-11 rounded-xl border border-[#E2E8F0] bg-white text-[#64748B] hover:text-[#172B4D] hover:bg-slate-50 flex items-center justify-center transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </form>

          {/* Active Filters Display */}
          {(bloodGroup || cityInput || emergencyOnly || availabilityFilter !== 'ALL' || detectedCoords) && (
            <div className="mt-4 pt-3.5 border-t border-[#E2E8F0] flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[#64748B] font-semibold flex items-center gap-1">
                <SlidersHorizontal className="w-3 h-3" /> Active Filters:
              </span>
              {detectedCoords && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-100 text-[#0D9488] font-bold">
                  <Navigation className="w-3 h-3" />
                  GPS: Nearest First
                  <button type="button" onClick={handleClearGps} className="cursor-pointer">
                    <X className="w-3 h-3 hover:text-red-600" />
                  </button>
                </span>
              )}
              {bloodGroup && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#142B4A]/10 text-[#142B4A] font-bold">
                  Group: {getDisplayGroup(bloodGroup)}
                  <button type="button" onClick={() => handleBloodGroupSelect('')} className="cursor-pointer">
                    <X className="w-3 h-3 hover:text-red-600" />
                  </button>
                </span>
              )}
              {cityInput && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-[#172B4D] font-bold">
                  City: {cityInput}
                  <button type="button" onClick={() => {
                    setCityInput('');
                    setPage(1);
                    const newParams = new URLSearchParams(searchParams);
                    newParams.delete('city');
                    setSearchParams(newParams);
                    executeSearch({ city: '', page: 1 });
                  }} className="cursor-pointer">
                    <X className="w-3 h-3 hover:text-red-600" />
                  </button>
                </span>
              )}
              {emergencyOnly && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F06464]/10 text-[#dc3e3e] font-bold">
                  Emergency Ready Only
                  <button type="button" onClick={() => {
                    setEmergencyOnly(false);
                    setPage(1);
                    executeSearch({ emergencyOnly: false, page: 1 });
                  }} className="cursor-pointer">
                    <X className="w-3 h-3 hover:text-red-600" />
                  </button>
                </span>
              )}
              {availabilityFilter !== 'ALL' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-[#172B4D] font-bold">
                  {availabilityFilter === 'AVAILABLE' ? 'Available Only' : 'Unavailable Only'}
                  <button type="button" onClick={() => {
                    setAvailabilityFilter('ALL');
                    setPage(1);
                    executeSearch({ availabilityFilter: 'ALL', page: 1 });
                  }} className="cursor-pointer">
                    <X className="w-3 h-3 hover:text-red-600" />
                  </button>
                </span>
              )}
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-[#0D9488] hover:underline font-bold ml-auto cursor-pointer"
              >
                Clear all
              </button>
            </div>
          )}
        </div>

        {/* Results Header with Server-Side Count & Optional ML Match Toggle */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div className="text-sm font-bold text-[#172B4D]">
            {loading ? (
              <span>Searching voluntary donors...</span>
            ) : (
              <span>
                Found <span className="text-[#0D9488] font-extrabold">{pagination.total}</span> {pagination.total === 1 ? 'voluntary donor' : 'voluntary donors'}
                {cityInput ? ` in "${cityInput}"` : ''}
                {pagination.pages > 1 && (
                  <span className="text-xs text-[#64748B] font-normal ml-2">
                    (Page {pagination.page} of {pagination.pages})
                  </span>
                )}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            {isAuthenticated && hasMlScores && !loading && (
              <button
                type="button"
                onClick={() => setSortByMl((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                  sortByMl
                    ? 'bg-[#0D9488] text-white border-[#0D9488]'
                    : 'bg-white text-[#142B4A] border-[#E2E8F0] hover:bg-slate-50'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{sortByMl ? 'AI Match Ranked' : 'Rank by AI Match'}</span>
              </button>
            )}
            {!loading && pagination.total > 0 && (
              <span className="text-xs text-[#64748B] font-medium">
                Showing {((pagination.page - 1) * pagination.limit) + 1}–{Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
              </span>
            )}
          </div>
        </div>

        {/* Results Grid / Loading / Error / Empty States */}
        {loading ? (
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12 text-center shadow-xs">
            <LoadingSpinner size="lg" text="Searching voluntary donors..." />
          </div>
        ) : error ? (
          <ErrorState
            title="Failed to Retrieve Donors"
            message={error}
            onRetry={() => executeSearch({ page })}
            className="my-4"
          />
        ) : results.length === 0 ? (
          /* Empty-state accuracy: distinguish Case A vs Case B */
          hasAvailabilityFilters ? (
            /* Case B: Donors match main search, but none match additional availability filters */
            <EmptyState
              icon={Droplet}
              title="No Matching Donors for Current Availability Filters"
              description="Donors were found, but none match your selected availability filters. Try changing those filters."
              action={
                <div className="flex flex-col sm:flex-row items-center gap-3">
                  <Button
                    variant="teal"
                    onClick={handleResetAvailabilityOnly}
                    className="gap-2"
                  >
                    <RotateCcw className="w-4 h-4" /> Reset Availability Filters
                  </Button>
                  <Button
                    variant="outline"
                    onClick={handleResetFilters}
                    className="gap-2"
                  >
                    Reset All Filters
                  </Button>
                </div>
              }
            />
          ) : (
            /* Case A: No donors match the main database search filters */
            <EmptyState
              icon={Droplet}
              title="No Voluntary Donors Found"
              description="No donors found for your selected blood group or location. Try choosing a different blood group or clearing the location filter."
              action={
                <Button
                  variant="primary"
                  onClick={handleResetFilters}
                  className="gap-2"
                >
                  <RotateCcw className="w-4 h-4" /> Reset All Filters
                </Button>
              }
            />
          )
        ) : (
          <div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {displayedResults.map((donor) => {
                const displayGroup = getDisplayGroup(donor.bloodGroup);
                const isRhNegative = donor.bloodGroup?.includes('NEGATIVE');
                const initial = donor.displayName?.charAt(0)?.toUpperCase() || 'D';
                const mlScore = mlRanking.scoresById[String(donor.id || donor._id)];

                return (
                  <div
                    key={donor.id || donor._id}
                    className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs hover:shadow-md hover:border-slate-300 transition-all p-5 flex flex-col justify-between relative overflow-hidden"
                  >
                    {/* Top Color Accent Line */}
                    <div
                      className={`absolute top-0 left-0 right-0 h-1 ${
                        isRhNegative ? 'bg-[#F06464]' : 'bg-[#0D9488]'
                      }`}
                    />

                    <div>
                      {/* Top Header: Donor Identity & Blood Group Badge */}
                      <div className="flex items-start justify-between gap-3 mb-4">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-xl bg-[#142B4A]/10 text-[#142B4A] font-extrabold flex items-center justify-center text-lg border border-[#142B4A]/15 shrink-0">
                            {initial}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <h3 className="font-bold text-[#172B4D] text-base leading-snug">
                                {donor.displayName || 'Voluntary Donor'}
                              </h3>
                              {donor.bloodGroupVerified && (
                                <span title="Verified Blood Group">
                                  <CheckCircle2 className="w-4 h-4 text-[#0D9488] shrink-0" />
                                </span>
                              )}
                            </div>
                            <div className="flex items-center text-xs text-[#64748B] font-medium mt-0.5 flex-wrap gap-1">
                              <span className="flex items-center">
                                <MapPin className="w-3.5 h-3.5 text-[#0D9488] mr-1 shrink-0" />
                                {donor.city ? `${donor.city}${donor.state ? `, ${donor.state}` : ''}` : 'Location on file'}
                              </span>
                              {donor.approximateDistanceKm !== undefined && donor.approximateDistanceKm !== null && (
                                <span className="text-[#0D9488] font-bold">
                                  • ~{donor.approximateDistanceKm} km away
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Prominent Blood Group Badge */}
                        <div className={`shrink-0 flex flex-col items-center justify-center w-12 h-12 rounded-xl font-black text-sm border shadow-xs ${
                          isRhNegative
                            ? 'bg-[#F06464]/10 text-[#dc3e3e] border-[#F06464]/30'
                            : 'bg-[#142B4A] text-white border-[#142B4A]'
                        }`}>
                          <span>{displayGroup}</span>
                        </div>
                      </div>

                      {/* Donor Badges & Indicators */}
                      <div className="flex flex-wrap items-center gap-2 mb-4">
                        {/* Availability status */}
                        {donor.availabilityStatus === 'AVAILABLE' ? (
                          <Badge variant="success" className="text-[10px] py-0.5">
                            Available to Donate
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[10px] py-0.5">
                            Unavailable
                          </Badge>
                        )}

                        {/* Emergency Readiness Badge */}
                        {donor.emergencyAvailability && (
                          <Badge variant="coral" className="text-[10px] py-0.5 flex items-center gap-1">
                            <Zap className="w-3 h-3 fill-[#F06464]" /> Emergency Ready
                          </Badge>
                        )}

                        {/* Verified Badge */}
                        {donor.bloodGroupVerified && (
                          <Badge variant="teal" className="text-[10px] py-0.5">
                            Lab Verified
                          </Badge>
                        )}

                        {/* Additive ML Match Badge (logged-in sessions) */}
                        {isAuthenticated && mlScore && (
                          <DonorMatchBadge
                            availabilityProbability={mlScore.availabilityProbability}
                            combinedScore={mlScore.combinedScore}
                            fallback={mlRanking.fallback}
                          />
                        )}
                      </div>
                    </div>

                    {/* Donor Footer Stats & Action CTA */}
                    <div className="pt-4 border-t border-[#E2E8F0] flex items-center justify-between text-xs">
                      <div className="text-[#64748B] font-medium flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[#64748B]" />
                        <span>
                          <strong className="text-[#172B4D] font-bold">{donor.totalDonations || 0}</strong> donations
                        </span>
                      </div>

                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setModalDonor(donor)}
                        className="text-xs h-8 px-3 font-bold border-[#E2E8F0] hover:bg-[#F8F9FF] text-[#142B4A]"
                      >
                        Contact Policy
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination Controls */}
            {pagination.pages > 1 && (
              <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t border-[#E2E8F0]">
                <div className="text-xs text-[#64748B] font-medium">
                  Showing page <strong className="text-[#172B4D]">{pagination.page}</strong> of{' '}
                  <strong className="text-[#172B4D]">{pagination.pages}</strong> ({pagination.total} total donors)
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={pagination.page <= 1 || loading}
                    onClick={() => handlePageChange(pagination.page - 1)}
                    className="gap-1 text-xs"
                  >
                    <ChevronLeft className="w-4 h-4" /> Previous
                  </Button>

                  <div className="hidden sm:flex items-center gap-1">
                    {Array.from({ length: pagination.pages }, (_, i) => i + 1)
                      .filter(p => p === 1 || p === pagination.pages || Math.abs(p - pagination.page) <= 1)
                      .map((p, idx, arr) => {
                        const prev = arr[idx - 1];
                        return (
                          <React.Fragment key={p}>
                            {prev && p - prev > 1 && (
                              <span className="px-1 text-xs text-[#64748B]">...</span>
                            )}
                            <button
                              type="button"
                              onClick={() => handlePageChange(p)}
                              className={`w-8 h-8 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                pagination.page === p
                                  ? 'bg-[#142B4A] text-white shadow-xs'
                                  : 'bg-white text-[#172B4D] hover:bg-slate-100 border border-[#E2E8F0]'
                              }`}
                            >
                              {p}
                            </button>
                          </React.Fragment>
                        );
                      })}
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    disabled={pagination.page >= pagination.pages || loading}
                    onClick={() => handlePageChange(pagination.page + 1)}
                    className="gap-1 text-xs"
                  >
                    Next <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Bottom Call to Action Card */}
        <div className="mt-12 rounded-2xl bg-gradient-to-r from-[#142B4A] to-[#1E3A5F] p-8 text-white shadow-sm flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-white border border-white/15 text-xs font-bold uppercase tracking-wider mb-2">
              <Heart className="w-3.5 h-3.5 text-[#F06464] fill-[#F06464]" />
              Become a Voluntary Hero
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
              Are you an eligible voluntary blood donor?
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-slate-300 leading-relaxed font-normal">
              Register your profile with BloodCare. Update your donation readiness, receive notifications for blood drives, and help save lives.
            </p>
          </div>

          <div className="shrink-0 flex flex-col sm:flex-row gap-3 w-full md:w-auto">
            <Link
              to="/auth/register"
              className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-[#0D9488] hover:bg-[#0f766e] text-white font-bold text-xs uppercase tracking-wider shadow-sm transition-all text-center"
            >
              Register as Donor
            </Link>
            <Link
              to="/auth/login"
              className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs uppercase tracking-wider border border-white/20 transition-all text-center"
            >
              Sign In
            </Link>
          </div>
        </div>
      </div>

      {/* Donor Contact Policy Modal */}
      {modalDonor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xl max-w-md w-full p-6 animate-in zoom-in-95">
            {/* Modal Header */}
            <div className="flex items-start justify-between mb-4 pb-3 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#142B4A]/10 text-[#142B4A] flex items-center justify-center">
                  <Lock className="w-5 h-5 text-[#0D9488]" />
                </div>
                <div>
                  <h3 className="font-extrabold text-[#172B4D] text-base">
                    Donor Privacy Notice
                  </h3>
                  <p className="text-xs text-[#64748B]">Direct Contact Policy</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalDonor(null)}
                className="text-[#94A3B8] hover:text-[#172B4D] p-1 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Selected Donor Cardlet */}
            <div className="p-3.5 rounded-xl bg-[#F8F9FF] border border-[#E2E8F0] mb-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#142B4A] text-white font-bold flex items-center justify-center text-sm">
                  {modalDonor.displayName?.charAt(0) || 'D'}
                </div>
                <div>
                  <div className="font-bold text-xs text-[#172B4D]">{modalDonor.displayName}</div>
                  <div className="text-[11px] text-[#64748B] flex items-center gap-1 flex-wrap">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-[#0D9488]" />
                      {modalDonor.city ? `${modalDonor.city}${modalDonor.state ? `, ${modalDonor.state}` : ''}` : 'Location on file'}
                    </span>
                    {modalDonor.approximateDistanceKm !== undefined && modalDonor.approximateDistanceKm !== null && (
                      <span className="text-[#0D9488] font-bold">
                        • ~{modalDonor.approximateDistanceKm} km away
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <Badge variant="navy" className="font-black text-xs">
                {getDisplayGroup(modalDonor.bloodGroup)}
              </Badge>
            </div>

            {/* Informational Guidance */}
            <div className="space-y-3 text-xs text-[#64748B] leading-relaxed mb-6">
              <div className="p-3 rounded-lg bg-slate-50 border border-[#E2E8F0] text-[#172B4D] text-xs">
                <strong>Notice:</strong> No contact request has been sent. This directory does not provide direct public donor messaging or emergency dispatch services.
              </div>
              <p>
                To protect voluntary donors from unsolicited contact, <strong>telephone numbers and residential addresses are not published on the directory</strong>.
              </p>
              <div className="p-3 rounded-lg bg-[#F8F9FF] border border-[#E2E8F0] text-[#172B4D] text-[11px] flex items-start gap-2">
                <Building2 className="w-4 h-4 text-[#142B4A] shrink-0 mt-0.5" />
                <span>
                  <strong>Authorized Healthcare Facilities:</strong> Blood requests must be processed by registered hospitals or authorized blood bank staff through their respective portals.
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col gap-2">
              <Link
                to="/auth/login"
                className="w-full py-2.5 px-4 rounded-xl bg-[#142B4A] hover:bg-[#1f3b64] text-white font-bold text-xs text-center transition-colors shadow-xs"
              >
                Sign In to Portal
              </Link>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setModalDonor(null)}
                className="w-full font-bold text-xs"
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FindDonors;