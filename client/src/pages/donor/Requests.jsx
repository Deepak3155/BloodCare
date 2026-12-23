import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import * as donorApi from '../../features/donor/services/donorApi';
import useAuthStore from '../../store/authStore';
import DonorLiveTrackingCard from '../../components/DonorLiveTrackingCard';
import { 
  Activity, 
  HeartPulse, 
  ShieldCheck, 
  CheckCircle2, 
  Calendar, 
  Droplet,
  ArrowRight
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { toast } from '../../components/ui/Toast';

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

const Requests = () => {
  const { token } = useAuthStore();
  const [requests, setRequests] = useState([]);
  const [stats, setStats] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadRequestsData = useCallback(async () => {
    try {
      setLoading(true);
      const safeInvoke = (fnName) => {
        try {
          const fn = donorApi[fnName];
          if (typeof fn === 'function') return fn();
        } catch {
          // Vitest mock proxy safety
        }
        return Promise.resolve(null);
      };

      const [reqRes, statsRes, profRes] = await Promise.allSettled([
        safeInvoke('getMyRequests'),
        safeInvoke('getMyStats'),
        safeInvoke('getMyProfile')
      ]);

      if (reqRes.status === 'fulfilled' && reqRes.value?.data?.data?.requests) {
        setRequests(reqRes.value.data.data.requests);
      }
      if (statsRes.status === 'fulfilled' && statsRes.value?.data?.data?.stats) {
        setStats(statsRes.value.data.data.stats);
      }
      if (profRes.status === 'fulfilled' && profRes.value?.data?.data?.profile) {
        setProfile(profRes.value.data.data.profile);
      }
    } catch (err) {
      console.error('Failed to load blood requests:', err);
      toast.error('Unable to load blood requests history');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequestsData();
  }, [loadRequestsData]);

  const isEmergencyReady = Boolean(stats?.emergencyAvailability || profile?.emergencyAvailability);
  const donorBloodGroup = profile?.bloodGroup || stats?.bloodGroup || null;
  const formattedBloodGroup = donorBloodGroup ? (FORMAT_BLOOD_GROUP[donorBloodGroup] || donorBloodGroup) : 'Blood Group';

  const totalUnitsRequested = useMemo(() => {
    return requests.reduce((acc, curr) => acc + (curr.unitsRequested || 1), 0);
  }, [requests]);

  const activeRequestsCount = useMemo(() => {
    return requests.filter(r => !['FULFILLED', 'REJECTED', 'CANCELLED', 'EXPIRED', 'CLOSED'].includes(r.status)).length;
  }, [requests]);

  const activeEmergencyDispatch = useMemo(() => {
    if (stats?.activeEmergencyDispatch) return stats.activeEmergencyDispatch;
    if (profile?.activeEmergencyDispatch) return profile.activeEmergencyDispatch;
    return requests.find(
      (r) =>
        (r.urgency === 'CRITICAL' || r.urgency === 'EMERGENCY' || r.isEmergency) &&
        !['FULFILLED', 'REJECTED', 'CANCELLED', 'EXPIRED', 'CLOSED'].includes(r.status)
    ) || null;
  }, [stats, profile, requests]);

  const getAuthHeaders = useCallback(() => {
    const activeToken = token || localStorage.getItem('accessToken') || localStorage.getItem('token');
    return activeToken ? { Authorization: `Bearer ${activeToken}` } : {};
  }, [token]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[360px] p-12">
        <LoadingSpinner size="lg" text="Loading request status & records..." />
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-[1400px] w-full pb-8">
      {/* 1. Header Hero Card matching Dashboard */}
      <div className="rounded-xl bg-white border border-[#E2E8F0] p-4 sm:p-4.5 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-red-50 text-[#F06464] border border-red-100 flex items-center justify-center shrink-0 shadow-xs">
              <Activity className="w-6 h-6" />
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-[#172B4D] tracking-tight">
                  Blood Requests & Broadcasts
                </h1>
                <Badge variant={isEmergencyReady ? 'coral' : 'secondary'} className="text-[10px] py-0.5">
                  {isEmergencyReady ? 'Alerts Active' : 'Alerts Disabled'}
                </Badge>
              </div>
              <p className="text-xs text-[#64748B] mt-0.5 font-medium">
                Personal patient requisitions and urgent regional shortage notification preferences
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link to="/donor">
              <Button variant="outline" size="sm" className="text-xs font-semibold">
                Dashboard
              </Button>
            </Link>
            <Link to="/donor/appointments">
              <Button variant="teal" size="sm" className="gap-1.5 shadow-xs whitespace-nowrap font-bold text-xs">
                <Calendar className="w-3.5 h-3.5" /> Book Donation Slot
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Additive Opt-In Live Tracking Card for active emergency dispatch */}
      {activeEmergencyDispatch && (
        <DonorLiveTrackingCard
          emergency={activeEmergencyDispatch}
          getAuthHeaders={getAuthHeaders}
        />
      )}

      {/* 2. Four Bento Metric Cards matching Dashboard */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Active Requests</span>
            <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#0D9488] flex items-center justify-center">
              <Activity className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="my-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold text-[#172B4D] tracking-tight">{activeRequestsCount}</span>
              <span className="text-xs font-semibold text-[#64748B]">Pending</span>
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">Under clinical processing</p>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Requisition State</span>
            <strong className={`font-bold ${activeRequestsCount > 0 ? 'text-[#0D9488]' : 'text-[#64748B]'}`}>
              {activeRequestsCount > 0 ? 'Processing Active' : 'No Active Requisitions'}
            </strong>
          </div>
        </div>

        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Units Requested</span>
            <div className="w-7 h-7 rounded-lg bg-red-50 text-[#F06464] flex items-center justify-center">
              <Droplet className="w-3.5 h-3.5 fill-[#F06464]" />
            </div>
          </div>
          <div className="my-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold text-[#F06464] tracking-tight">{totalUnitsRequested}</span>
              <span className="text-xs font-semibold text-[#64748B]">Units</span>
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">Cumulative requested blood units</p>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>All History</span>
            <strong className="text-[#142B4A] font-bold">{requests.length} Total Records</strong>
          </div>
        </div>

        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Urgent Alerts</span>
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${isEmergencyReady ? 'bg-red-50 text-[#F06464]' : 'bg-slate-100 text-slate-400'}`}>
              <HeartPulse className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="my-2">
            <div className="flex items-baseline gap-1.5">
              <Badge variant={isEmergencyReady ? 'coral' : 'secondary'} className="text-[11px] py-0.5 px-2">
                {isEmergencyReady ? 'Subscribed' : 'Disabled'}
              </Badge>
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5 truncate">
              {isEmergencyReady ? `Alerts for ${formattedBloodGroup}` : 'Not receiving alerts'}
            </p>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Channel Security</span>
            <strong className="text-[#0D9488] font-bold">SMS & Push Active</strong>
          </div>
        </div>

        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Triage Protocol</span>
            <div className="w-7 h-7 rounded-lg bg-blue-50 text-[#142B4A] flex items-center justify-center">
              <ShieldCheck className="w-3.5 h-3.5 text-[#142B4A]" />
            </div>
          </div>
          <div className="my-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-[#142B4A] tracking-tight">Clinical Triage</span>
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">Hospital verified requisitions</p>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Hospital Priority</span>
            <strong className="text-[#0D9488] font-bold">STAT & Routine</strong>
          </div>
        </div>
      </div>

      {/* 3. PRIMARY: My Submitted Blood Requests Table */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-xs overflow-hidden">
        <div className="p-3.5 border-b border-[#E2E8F0] flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#172B4D]">
              My Submitted Blood Requests
            </h2>
            <p className="text-xs text-[#64748B]">
              Personal patient or family requisitions filed under your donor account
            </p>
          </div>

          <span className="text-[11px] font-semibold text-[#64748B] bg-slate-100 px-2.5 py-0.5 rounded border border-slate-200">
            {requests.length} {requests.length === 1 ? 'Record' : 'Records'}
          </span>
        </div>

        {requests && requests.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-[#64748B] font-bold uppercase tracking-wider bg-slate-50/50">
                  <th className="py-2.5 px-3.5">Request Code</th>
                  <th className="py-2.5 px-3.5">Date</th>
                  <th className="py-2.5 px-3.5">Blood Group</th>
                  <th className="py-2.5 px-3.5 text-center">Units</th>
                  <th className="py-2.5 px-3.5">Urgency</th>
                  <th className="py-2.5 px-3.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {requests.map((req) => (
                  <tr key={req._id || req.requestCode} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-3.5 font-mono font-bold text-[#142B4A]">
                      {req.requestCode || 'REQ-RECORD'}
                    </td>
                    <td className="py-2.5 px-3.5 text-[#64748B]">
                      {req.createdAt ? new Date(req.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
                    </td>
                    <td className="py-2.5 px-3.5 font-bold text-[#172B4D]">
                      {FORMAT_BLOOD_GROUP[req.bloodGroup] || req.bloodGroup || '—'}
                    </td>
                    <td className="py-2.5 px-3.5 text-center font-bold text-[#172B4D]">
                      {req.unitsRequested || 1}
                    </td>
                    <td className="py-2.5 px-3.5">
                      <Badge variant={req.urgency === 'CRITICAL' || req.urgency === 'EMERGENCY' ? 'coral' : 'secondary'} className="text-[10px] py-0.5 px-2">
                        {req.urgency || 'ROUTINE'}
                      </Badge>
                    </td>
                    <td className="py-2.5 px-3.5 text-right">
                      <Badge variant={req.status === 'FULFILLED' ? 'success' : req.status === 'REJECTED' ? 'secondary' : 'warning'} className="text-[10px] py-0.5 px-2">
                        {req.status || 'PENDING'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-8 text-center max-w-sm mx-auto">
            <div className="w-12 h-12 rounded-xl bg-slate-50 text-slate-400 border border-slate-200 flex items-center justify-center mx-auto mb-2 shadow-xs">
              <Droplet className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-[#172B4D]">No Personal Blood Requests</h3>
            <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
              You have not submitted individual patient requisitions. When regional deficits occur, alerts are dispatched to matching voluntary donors.
            </p>
            <div className="mt-3.5">
              <Link to="/donor/appointments">
                <Button variant="teal" size="sm" className="gap-1.5 text-xs shadow-xs">
                  <Calendar className="w-3.5 h-3.5" /> Schedule Voluntary Donation
                </Button>
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* 4. SECONDARY: Clinical Protocol & Emergency Readiness Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs">
        <div className="md:col-span-2 bg-white rounded-xl border border-[#E2E8F0] p-4 flex flex-col justify-between shadow-xs">
          <div>
            <div className="flex items-center gap-2.5 mb-2 text-[#142B4A]">
              <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#0D9488] flex items-center justify-center">
                <ShieldCheck className="w-3.5 h-3.5" />
              </div>
              <h3 className="font-bold text-sm text-[#172B4D]">Hospital Emergency Broadcast Protocol</h3>
            </div>
            <p className="text-[#64748B] leading-relaxed mb-3 text-xs">
              In accordance with national transfusion safety rules, <strong>acute emergency requisitions are initiated strictly by accredited hospital clinical teams</strong>. Automated notifications are dispatched to registered donors matching the requested ABO/Rh group.
            </p>
            <div className="flex items-start gap-2.5 text-[#172B4D] bg-[#F8F9FF] p-2.5 rounded-lg border border-[#E2E8F0]">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#0D9488] shrink-0 mt-0.5" />
              <span className="text-[11px] text-[#172B4D]">Receiving an urgent alert is an invitation to donate. Voluntary participation is subject to on-site screening by the attending medical officer.</span>
            </div>
          </div>

          <div className="pt-2.5 mt-3 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Channel Security: Verified SMS & Push</span>
            <span className="font-bold text-[#0D9488]">National Transfusion Safety</span>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 flex flex-col justify-between shadow-xs">
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Alert Subscription</span>
              <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${isEmergencyReady ? 'bg-red-50 text-[#F06464]' : 'bg-slate-100 text-slate-400'}`}>
                <HeartPulse className="w-3.5 h-3.5" />
              </div>
            </div>

            <h4 className="font-bold text-sm text-[#172B4D] mb-1">
              {isEmergencyReady ? 'Urgent Alerts Active' : 'Alerts Disabled'}
            </h4>
            <p className="text-xs text-[#64748B] leading-relaxed">
              {isEmergencyReady 
                ? `Registered for urgent ${formattedBloodGroup} shortage broadcasts.`
                : 'Not subscribed to urgent shortage alerts.'}
            </p>
          </div>

          <div className="pt-2.5 mt-3 border-t border-[#E2E8F0]">
            <Link to="/donor/profile">
              <Button 
                variant={isEmergencyReady ? 'outline' : 'teal'} 
                size="sm" 
                className="w-full text-xs font-bold h-8.5 gap-1.5 shadow-xs"
              >
                {isEmergencyReady ? 'Manage Preferences' : 'Enable Alerts'}
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Requests;