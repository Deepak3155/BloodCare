import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { 
  Building2, 
  Hospital, 
  Users, 
  Activity, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  Search, 
  ChevronLeft, 
  ChevronRight, 
  ArrowRight, 
  ShieldCheck, 
  FileText, 
  Settings, 
  Layers, 
  RefreshCw, 
  ShieldAlert,
  Flame
} from 'lucide-react';
import { getDashboardSummary } from '../../features/reporting/services/reportingApi';
import { getBloodBanks } from '../../features/bloodBanks/services/bloodBankApi';
import { toast } from '../../components/ui/Toast';
import useAuthStore from '../../store/authStore';
import api from '../../services/api';
import MlInsightsCard from '../../components/MlInsightsCard';

const AdminDashboard = () => {
  const { user } = useAuthStore();
  const [stats, setStats] = useState(null);
  const [loadingStats, setLoadingStats] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorStats, setErrorStats] = useState(null);
  const [lastRefreshed, setLastRefreshed] = useState(new Date());

  // Blood Banks Table state
  const [bloodBanks, setBloodBanks] = useState([]);
  const [bbPagination, setBbPagination] = useState({ page: 1, limit: 5, total: 0, totalPages: 1 });
  const [bbSearch, setBbSearch] = useState('');
  const [bbLoading, setBbLoading] = useState(true);
  const [bbError, setBbError] = useState(null);

  const fetchSummary = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoadingStats(true);
    setErrorStats(null);
    try {
      const res = await getDashboardSummary();
      setStats(res.data?.data || {});
      setLastRefreshed(new Date());
    } catch (err) {
      console.error('Failed to load dashboard summary:', err);
      setErrorStats('Failed to load summary records. Please retry.');
      toast.error('Failed to load dashboard summary');
    } finally {
      setLoadingStats(false);
      setRefreshing(false);
    }
  }, []);

  const fetchBloodBanks = useCallback(async (page = 1, search = '') => {
    setBbLoading(true);
    setBbError(null);
    try {
      const res = await getBloodBanks({ page, limit: 5, search: search.trim() || undefined });
      const data = res.data?.data || {};
      setBloodBanks(Array.isArray(data.bloodBanks) ? data.bloodBanks : []);
      if (data.pagination) {
        setBbPagination(data.pagination);
      }
    } catch (err) {
      console.error('Failed to load blood banks network:', err);
      setBbError('Unable to load blood bank network records.');
    } finally {
      setBbLoading(false);
    }
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        fetchSummary(true),
        fetchBloodBanks(bbPagination.page, bbSearch)
      ]);
      setLastRefreshed(new Date());
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  useEffect(() => {
    if (!bbSearch) {
      fetchBloodBanks(bbPagination.page, '');
      return;
    }
    const timer = setTimeout(() => {
      fetchBloodBanks(bbPagination.page, bbSearch);
    }, 250);
    return () => clearTimeout(timer);
  }, [bbPagination.page, bbSearch, fetchBloodBanks]);

  const handleSearchChange = (e) => {
    setBbSearch(e.target.value);
    setBbPagination(prev => ({ ...prev, page: 1 }));
  };

  const totalPages = Math.max(
    Number(bbPagination.totalPages || bbPagination.pages) || 
    (bbPagination.total ? Math.ceil(bbPagination.total / (bbPagination.limit || 5)) : 1), 
    1
  );

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setBbPagination(prev => ({ ...prev, page: newPage }));
    }
  };

  const formatDateTime = (dateStr) => {
    if (!dateStr) return 'N/A';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });
    } catch {
      return 'N/A';
    }
  };

  const formatActivityTime = (dateStr) => {
    if (!dateStr) return 'Just now';
    try {
      const d = new Date(dateStr);
      return d.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
    } catch {
      return 'N/A';
    }
  };

  const getActorLabel = (actor) => {
    if (!actor) return 'Automated / System';
    if (actor.firstName || actor.lastName) {
      return `${actor.firstName || ''} ${actor.lastName || ''}`.trim();
    }
    if (actor.email) return actor.email;
    return `User #${String(actor._id || actor).slice(-6)}`;
  };

  const requestBreakdown = stats?.requestBreakdown || {
    pending: 0,
    approvedReserved: 0,
    fulfilled: 0,
    emergency: 0
  };

  const hospitalsList = stats?.hospitalsOverview || [];
  const recentLogs = stats?.recentActivity || [];

  // Derive Control Tower ML context from active network facilities & current calendar window
  const primaryHospitalCode = hospitalsList[0]?.hospitalCode || bloodBanks[0]?.registrationNumber;
  const primaryArea = hospitalsList[0]?.city || bloodBanks[0]?.city;

  const mlContext = useMemo(() => {
    const now = new Date();
    return {
      ...(primaryHospitalCode ? { hospital_id: primaryHospitalCode } : {}),
      ...(primaryArea ? { area: primaryArea } : {}),
      month: now.toLocaleString('en-US', { month: 'long' }),
      dayofweek: (now.getDay() + 6) % 7,
    };
  }, [primaryHospitalCode, primaryArea]);

  return (
    <div className="space-y-6 pb-12 font-sans">
      {/* 1. Header Context Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#142B4A]/5 border border-[#142B4A]/10 px-4 py-2.5 rounded-xl text-xs">
        <div className="flex items-center gap-2 text-[#142B4A] font-medium min-w-0">
          <ShieldCheck className="w-4 h-4 text-[#0D9488] shrink-0" />
          <span className="truncate">
            BloodCare Central Administration & Statewide Registry
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="w-2 h-2 rounded-full bg-[#0D9488]"></span>
          <span className="font-semibold text-[#142B4A] tracking-wider uppercase">SUPER ADMIN CONSOLE</span>
        </div>
      </div>

      {/* Hero Welcome Bar */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#E2E8F0] shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="px-2.5 py-0.5 rounded-full bg-[#142B4A]/10 text-[#142B4A] text-xs font-bold uppercase tracking-wider">
              Super Admin
            </span>
            <span className="text-xs text-[#64748B]">
              Last updated: {lastRefreshed ? lastRefreshed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : 'Live'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#172B4D] tracking-tight">
            Welcome back, {user?.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : 'Super Admin'}
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Central administrative oversight across registered blood banks, hospitals, and blood requisition queues.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#E2E8F0] text-[#172B4D] hover:bg-slate-50 font-medium text-sm transition-colors shadow-sm disabled:opacity-50"
            title="Fetch latest database records"
          >
            <RefreshCw className={`w-4 h-4 text-[#0D9488] ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh Data'}</span>
          </button>
          <Link
            to="/admin/reports"
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#142B4A] hover:bg-[#0B1C30] text-white font-medium text-sm transition-colors shadow-sm"
          >
            <FileText className="w-4 h-4 text-[#0D9488]" />
            <span>Audit Reports</span>
          </Link>
        </div>
      </div>

      {errorStats && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-red-600" />
            <span className="text-sm font-medium">{errorStats}</span>
          </div>
          <button
            onClick={() => fetchSummary()}
            className="text-xs font-bold underline hover:no-underline ml-4"
          >
            Retry
          </button>
        </div>
      )}

      {/* 2. SECTION A: KPI Cards (Genuine Backend Data) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {/* Metric 1: Registered Blood Banks */}
        <div className="bg-white p-5 rounded-2xl border border-[#E2E8F0] shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-1">
                Registered Blood Banks
              </p>
              <h3 className="text-3xl font-extrabold text-[#172B4D] tracking-tight">
                {loadingStats ? (
                  <span className="inline-block w-16 h-8 bg-slate-200 rounded animate-pulse" />
                ) : (
                  stats?.registeredBloodBanks ?? 0
                )}
              </h3>
            </div>
            <div className="p-3 bg-[#142B4A]/5 text-[#142B4A] rounded-xl group-hover:scale-105 transition-transform">
              <Building2 className="w-6 h-6" />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-[#64748B]">
            <span className="text-[#0D9488] font-semibold flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" /> Registered Facilities
            </span>
            <Link to="/admin/blood-banks" className="hover:text-[#142B4A] font-medium flex items-center gap-0.5">
              Manage <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* Metric 2: Registered Hospitals */}
        <div className="bg-white p-5 rounded-2xl border border-[#E2E8F0] shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-1">
                Registered Hospitals
              </p>
              <h3 className="text-3xl font-extrabold text-[#172B4D] tracking-tight">
                {loadingStats ? (
                  <span className="inline-block w-16 h-8 bg-slate-200 rounded animate-pulse" />
                ) : (
                  stats?.registeredHospitals ?? 0
                )}
              </h3>
            </div>
            <div className="p-3 bg-[#0D9488]/10 text-[#0D9488] rounded-xl group-hover:scale-105 transition-transform">
              <Hospital className="w-6 h-6" />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-[#64748B]">
            <span className="text-[#0D9488] font-semibold flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> Clinical Network
            </span>
            <Link to="/admin/hospitals" className="hover:text-[#142B4A] font-medium flex items-center gap-0.5">
              Review <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* Metric 3: Registered Donors */}
        <div className="bg-white p-5 rounded-2xl border border-[#E2E8F0] shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-1">
                Registered Donors
              </p>
              <h3 className="text-3xl font-extrabold text-[#172B4D] tracking-tight">
                {loadingStats ? (
                  <span className="inline-block w-16 h-8 bg-slate-200 rounded animate-pulse" />
                ) : (
                  stats?.registeredDonors ?? 0
                )}
              </h3>
            </div>
            <div className="p-3 bg-blue-50 text-blue-700 rounded-xl group-hover:scale-105 transition-transform">
              <Users className="w-6 h-6" />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-[#64748B]">
            <span className="text-slate-600 font-medium">Voluntary Registry</span>
            <Link to="/admin/donors" className="hover:text-[#142B4A] font-medium flex items-center gap-0.5">
              Registry <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* Metric 4: Active Blood Requests */}
        <div className="bg-white p-5 rounded-2xl border border-[#E2E8F0] shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-1">
                Active Blood Requests
              </p>
              <h3 className="text-3xl font-extrabold text-[#172B4D] tracking-tight">
                {loadingStats ? (
                  <span className="inline-block w-16 h-8 bg-slate-200 rounded animate-pulse" />
                ) : (
                  stats?.activeBloodRequests ?? 0
                )}
              </h3>
            </div>
            <div className="p-3 bg-amber-50 text-amber-700 rounded-xl group-hover:scale-105 transition-transform">
              <Activity className="w-6 h-6" />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-[#64748B]">
            <span className="text-amber-700 font-semibold flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> Triage Queue
            </span>
            <Link to="/admin/requests" className="hover:text-[#142B4A] font-medium flex items-center gap-0.5">
              Monitor <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>
      </div>

      {/* 3. SECTION D: Blood Request Status Overview (4 Cards Status Breakdown) */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#E2E8F0] shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
          <div>
            <div className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-[#0D9488]" />
              <h2 className="text-lg font-bold text-[#172B4D]">Blood Requisition Pipeline</h2>
            </div>
            <p className="text-xs text-[#64748B]">
              Real-time clinical triage statuses across all participating healthcare facilities
            </p>
          </div>
          <Link
            to="/admin/requests"
            className="text-xs font-semibold text-[#0D9488] hover:text-[#0b7c72] flex items-center gap-1"
          >
            Detailed Requisitions <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Pending */}
          <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200/70">
            <div className="flex items-center justify-between text-amber-800 mb-1.5">
              <span className="text-xs font-bold uppercase tracking-wider">Pending Review</span>
              <Clock className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-2xl font-black text-amber-900 tracking-tight">
              {loadingStats ? '...' : requestBreakdown.pending}
            </div>
            <p className="text-xs text-amber-700 mt-1">Awaiting clinical approval & stock matching</p>
          </div>

          {/* Approved & Reserved */}
          <div className="p-4 rounded-xl bg-teal-50/60 border border-teal-200/70">
            <div className="flex items-center justify-between text-teal-800 mb-1.5">
              <span className="text-xs font-bold uppercase tracking-wider">Approved & Reserved</span>
              <CheckCircle2 className="w-4 h-4 text-[#0D9488]" />
            </div>
            <div className="text-2xl font-black text-teal-900 tracking-tight">
              {loadingStats ? '...' : requestBreakdown.approvedReserved}
            </div>
            <p className="text-xs text-teal-700 mt-1">Units reserved for approved hospital requests</p>
          </div>

          {/* Fulfilled */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex items-center justify-between text-slate-700 mb-1.5">
              <span className="text-xs font-bold uppercase tracking-wider">Fulfilled Complete</span>
              <ShieldCheck className="w-4 h-4 text-slate-600" />
            </div>
            <div className="text-2xl font-black text-slate-800 tracking-tight">
              {loadingStats ? '...' : requestBreakdown.fulfilled}
            </div>
            <p className="text-xs text-slate-500 mt-1">Dispatched & successfully transferred</p>
          </div>

          {/* Emergency Priority Highlight (Coral) */}
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 relative overflow-hidden">
            <div className="flex items-center justify-between text-rose-800 mb-1.5">
              <span className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#F06464] animate-ping" />
                Emergency STAT
              </span>
              <Flame className="w-4 h-4 text-[#F06464]" />
            </div>
            <div className="text-2xl font-black text-[#F06464] tracking-tight">
              {loadingStats ? '...' : requestBreakdown.emergency}
            </div>
            <p className="text-xs text-rose-700 mt-1 font-medium">Urgent emergency blood requests</p>
          </div>
        </div>
      </div>

      {/* 4. SECTION B & C: Blood Bank Network Table & Hospital Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* SECTION B: Blood Bank Network Table (7 cols) */}
        <div className="lg:col-span-7 bg-white p-5 sm:p-6 rounded-2xl border border-[#E2E8F0] shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-[#142B4A]" />
                  <h2 className="text-lg font-bold text-[#172B4D]">Blood Bank Network</h2>
                </div>
                <p className="text-xs text-[#64748B]">Statewide regional facilities and associated branches</p>
              </div>

              {/* Search Bar */}
              <div className="relative w-full sm:w-56">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={bbSearch}
                  onChange={handleSearchChange}
                  placeholder="Search blood banks..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                />
              </div>
            </div>

            {bbError ? (
              <div className="p-4 rounded-xl bg-red-50 text-red-700 text-xs flex items-center justify-between">
                <span>{bbError}</span>
                <button
                  onClick={() => fetchBloodBanks(bbPagination.page, bbSearch)}
                  className="font-bold underline ml-2"
                >
                  Retry
                </button>
              </div>
            ) : bbLoading ? (
              <div className="space-y-3 py-4">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
                ))}
              </div>
            ) : bloodBanks.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                <Building2 className="w-10 h-10 mx-auto mb-2 opacity-30" />
                <p className="font-medium text-slate-600">No blood banks found</p>
                <p className="text-slate-400 mt-1">Try adjusting your search criteria</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/60 text-[#64748B] font-semibold uppercase tracking-wider">
                      <th className="py-2.5 px-3 rounded-l-lg">Name & Code</th>
                      <th className="py-2.5 px-3">Location</th>
                      <th className="py-2.5 px-2 text-center">Branches</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 rounded-r-lg text-right">Enrolled</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bloodBanks.map((bb) => (
                      <tr key={bb._id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-3">
                          <div className="font-semibold text-[#172B4D]">{bb.name}</div>
                          <div className="text-[11px] text-[#64748B] font-mono">
                            {bb.registrationNumber || 'REG-STD'}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-[#64748B]">
                          {bb.city ? `${bb.city}, ${bb.state || ''}` : 'Regional Hub'}
                        </td>
                        <td className="py-3 px-2 text-center">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold text-[11px]">
                            {bb.branchCount ?? 0}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              bb.status === 'ACTIVE'
                                ? 'bg-teal-50 text-[#0D9488] border border-teal-200'
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}
                          >
                            {bb.status || 'ACTIVE'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right text-[#64748B]">
                          {formatDateTime(bb.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Table Footer Pagination */}
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-[#64748B]">
            <span>
              Showing {bloodBanks.length} of {bbPagination.total || 0} blood banks
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => handlePageChange(bbPagination.page - 1)}
                disabled={bbPagination.page <= 1 || bbLoading}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                title="Previous Page"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-medium text-[#172B4D]">
                Page {bbPagination.page || 1} of {totalPages}
              </span>
              <button
                onClick={() => handlePageChange((bbPagination.page || 1) + 1)}
                disabled={(bbPagination.page || 1) >= totalPages || bbLoading}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                title="Next Page"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* SECTION C: Hospital Network Overview (5 cols) */}
        <div className="lg:col-span-5 bg-white p-5 sm:p-6 rounded-2xl border border-[#E2E8F0] shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <Hospital className="w-5 h-5 text-[#0D9488]" />
                  <h2 className="text-lg font-bold text-[#172B4D]">Hospital Network</h2>
                </div>
                <p className="text-xs text-[#64748B]">Enrolled hospitals & healthcare facilities</p>
              </div>
              <Link
                to="/admin/hospitals"
                className="text-xs font-semibold text-[#0D9488] hover:text-[#0b7c72] flex items-center gap-0.5"
              >
                All Hospitals <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {loadingStats ? (
              <div className="space-y-3 py-2">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-16 bg-slate-100 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : hospitalsList.length === 0 ? (
              <div className="py-10 text-center text-slate-400 text-xs">
                <Hospital className="w-10 h-10 mx-auto mb-2 opacity-30" />
                <p className="font-medium text-slate-600">No registered hospitals yet</p>
                <p className="text-slate-400 mt-1">New institutional enrollments will appear here</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {hospitalsList.slice(0, 5).map((hosp) => (
                  <div
                    key={hosp._id}
                    className="p-3 rounded-xl bg-slate-50/80 border border-slate-200/80 flex items-center justify-between hover:bg-slate-100/60 transition-colors"
                  >
                    <div className="min-w-0 pr-2">
                      <h4 className="font-semibold text-xs text-[#172B4D] truncate">
                        {hosp.displayName || hosp.legalName || 'Healthcare Facility'}
                      </h4>
                      <p className="text-[11px] text-[#64748B] flex items-center gap-2 mt-0.5">
                        <span className="font-mono text-slate-500">{hosp.hospitalCode || 'HSP-DIR'}</span>
                        <span>•</span>
                        <span>{hosp.city ? `${hosp.city}, ${hosp.state || ''}` : 'Regional Facility'}</span>
                      </p>
                    </div>
                    <div className="shrink-0 flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          hosp.verificationStatus === 'VERIFIED'
                            ? 'bg-teal-50 text-[#0D9488] border border-teal-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                      >
                        {hosp.verificationStatus || 'PENDING'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-[#64748B]">
            <span>Enrolled Facilities Directory</span>
            <Link
              to="/admin/hospitals"
              className="text-[#142B4A] hover:text-[#0D9488] font-semibold flex items-center gap-1"
            >
              Verify Facilities →
            </Link>
          </div>
        </div>
      </div>

      {/* 5. SECTION E: Platform Activity (Security Audit Ledger) */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#E2E8F0] shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-[#142B4A]" />
              <h2 className="text-lg font-bold text-[#172B4D]">Security Audit Ledger & System Activity</h2>
            </div>
            <p className="text-xs text-[#64748B]">
              Standard system audit log stream capturing user and administrative actions
            </p>
          </div>
          <span className="text-[11px] text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full font-mono">
            Persisted Audit Stream
          </span>
        </div>

        {loadingStats ? (
          <div className="space-y-3 py-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-10 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : recentLogs.length === 0 ? (
          <div className="py-10 text-center text-slate-400 text-xs">
            <ShieldCheck className="w-10 h-10 mx-auto mb-2 opacity-30 text-[#0D9488]" />
            <p className="font-medium text-slate-600">No recent security events recorded</p>
            <p className="text-slate-400 mt-1">Audit events will be logged automatically upon administrative actions</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-[#64748B] font-semibold uppercase tracking-wider">
                  <th className="py-2.5 px-3 rounded-l-lg">Timestamp</th>
                  <th className="py-2.5 px-3">Actor & Role</th>
                  <th className="py-2.5 px-3">Action Type</th>
                  <th className="py-2.5 px-3">Target Entity</th>
                  <th className="py-2.5 px-3 rounded-r-lg text-right">Integrity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentLogs.map((log) => (
                  <tr key={log._id} className="hover:bg-slate-50/60 transition-colors font-mono text-[11px]">
                    <td className="py-3 px-3 text-[#64748B]">
                      {formatActivityTime(log.timestamp)}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-[#172B4D] font-sans">
                        {getActorLabel(log.actorUserId)}
                      </div>
                      <div className="text-[10px] text-[#64748B]">
                        {log.actorUserId?.role || 'SYSTEM'}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-sans font-medium text-[#172B4D]">
                      {log.action?.replace(/_/g, ' ') || 'SYSTEM_ACTION'}
                    </td>
                    <td className="py-3 px-3 text-[#64748B]">
                      <span className="font-semibold text-slate-700">{log.entityType || 'ENTITY'}</span>
                      {log.entityId && (
                        <span className="text-slate-400 ml-1">
                          #{String(log.entityId).slice(-6).toUpperCase()}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <span className="inline-flex items-center px-2 py-0.5 rounded bg-teal-50 text-[#0D9488] font-bold text-[10px] border border-teal-200 font-sans">
                        LOGGED
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 6. SECTION F: Quick Actions (Administrative Modules) */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#E2E8F0] shadow-sm">
        <h2 className="text-sm font-bold text-[#64748B] uppercase tracking-wider mb-4">
          Super Admin Operations & Management Modules
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          <Link
            to="/admin/hospitals"
            className="p-4 rounded-xl border border-slate-200/80 hover:border-[#0D9488]/40 hover:bg-teal-50/30 transition-all flex items-center justify-between group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#0D9488]/10 text-[#0D9488] flex items-center justify-center group-hover:scale-105 transition-transform">
                <Hospital className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-[#172B4D] group-hover:text-[#0D9488] transition-colors">
                  Hospital Management
                </h4>
                <p className="text-xs text-[#64748B]">Verify & manage registered hospitals</p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#0D9488] group-hover:translate-x-0.5 transition-all" />
          </Link>

          <Link
            to="/admin/staff"
            className="p-4 rounded-xl border border-slate-200/80 hover:border-[#142B4A]/40 hover:bg-slate-50 transition-all flex items-center justify-between group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#142B4A]/10 text-[#142B4A] flex items-center justify-center group-hover:scale-105 transition-transform">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-[#172B4D] group-hover:text-[#142B4A] transition-colors">
                  Staff Management
                </h4>
                <p className="text-xs text-[#64748B]">User accounts & branch assignments</p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#142B4A] group-hover:translate-x-0.5 transition-all" />
          </Link>

          <Link
            to="/admin/donors"
            className="p-4 rounded-xl border border-slate-200/80 hover:border-blue-400/40 hover:bg-blue-50/30 transition-all flex items-center justify-between group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center group-hover:scale-105 transition-transform">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-[#172B4D] group-hover:text-blue-700 transition-colors">
                  Donor Registry
                </h4>
                <p className="text-xs text-[#64748B]">Registered voluntary blood donors</p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-700 group-hover:translate-x-0.5 transition-all" />
          </Link>

          <Link
            to="/staff/inventory"
            className="p-4 rounded-xl border border-slate-200/80 hover:border-emerald-400/40 hover:bg-emerald-50/30 transition-all flex items-center justify-between group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center group-hover:scale-105 transition-transform">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-[#172B4D] group-hover:text-emerald-700 transition-colors">
                  Central Inventory
                </h4>
                <p className="text-xs text-[#64748B]">Central blood bank inventory & components</p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-700 group-hover:translate-x-0.5 transition-all" />
          </Link>

          <Link
            to="/admin/reports"
            className="p-4 rounded-xl border border-slate-200/80 hover:border-purple-400/40 hover:bg-purple-50/30 transition-all flex items-center justify-between group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center group-hover:scale-105 transition-transform">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-[#172B4D] group-hover:text-purple-700 transition-colors">
                  Reports & Analytics
                </h4>
                <p className="text-xs text-[#64748B]">Platform Reports & Analytics</p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-purple-700 group-hover:translate-x-0.5 transition-all" />
          </Link>

          <Link
            to="/admin/settings"
            className="p-4 rounded-xl border border-slate-200/80 hover:border-slate-400/40 hover:bg-slate-50 transition-all flex items-center justify-between group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center group-hover:scale-105 transition-transform">
                <Settings className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-[#172B4D] group-hover:text-slate-900 transition-colors">
                  System Settings
                </h4>
                <p className="text-xs text-[#64748B]">Security rules & platform controls</p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-slate-900 group-hover:translate-x-0.5 transition-all" />
          </Link>
        </div>
      </div>

      {/* 7. SECTION G: Additive ML Control Tower & Model Telemetry */}
      <div data-testid="admin-ml-insights">
        <MlInsightsCard
          apiClient={api}
          title="ML Operations Control Tower & Model Telemetry"
          showModelTelemetry={true}
          context={mlContext}
        />
      </div>
    </div>
  );
};

export default AdminDashboard;