import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import * as donorApi from '../../features/donor/services/donorApi';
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

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[300px] p-8">
        <LoadingSpinner size="lg" text="Loading request status & records..." />
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-12 max-w-5xl mx-auto">
      {/* 1. Header Banner */}
      <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-red-50 text-[#F06464] flex items-center justify-center shrink-0 border border-red-100">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-[#172B4D] tracking-tight">
                Blood Requests & Broadcasts
              </h1>
              <Badge variant={isEmergencyReady ? 'coral' : 'secondary'} className="text-[10px] py-0 px-2">
                {isEmergencyReady ? 'Alerts Active' : 'Alerts Disabled'}
              </Badge>
            </div>
            <p className="text-xs text-[#64748B] mt-0.5">
              Personal patient requisitions and urgent regional shortage notification preferences
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Link to="/donor">
            <Button variant="outline" size="sm" className="text-xs h-9">
              Dashboard
            </Button>
          </Link>
          <Link to="/donor/appointments">
            <Button variant="teal" size="sm" className="gap-1.5 text-xs font-bold h-9">
              <Calendar className="w-3.5 h-3.5" /> Book Slot
            </Button>
          </Link>
        </div>
      </div>

      {/* 2. PRIMARY: My Submitted Blood Requests */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs overflow-hidden">
        <div className="p-4.5 border-b border-[#E2E8F0] flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#172B4D]">
              My Submitted Blood Requests
            </h2>
            <p className="text-[11px] text-[#64748B]">
              Personal patient or family requisitions filed under your donor account
            </p>
          </div>

          <span className="text-[11px] font-semibold text-[#64748B] bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
            {requests.length} {requests.length === 1 ? 'Record' : 'Records'}
          </span>
        </div>

        {requests && requests.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-[#64748B] font-bold uppercase tracking-wider bg-slate-50/50">
                  <th className="py-2.5 px-4">Request Code</th>
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4">Blood Group</th>
                  <th className="py-2.5 px-4 text-center">Units</th>
                  <th className="py-2.5 px-4">Urgency</th>
                  <th className="py-2.5 px-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {requests.map((req) => (
                  <tr key={req._id || req.requestCode} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-[#142B4A]">
                      {req.requestCode || 'REQ-RECORD'}
                    </td>
                    <td className="py-3 px-4 text-[#64748B]">
                      {req.createdAt ? new Date(req.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}
                    </td>
                    <td className="py-3 px-4 font-bold text-[#172B4D]">
                      {FORMAT_BLOOD_GROUP[req.bloodGroup] || req.bloodGroup || '—'}
                    </td>
                    <td className="py-3 px-4 text-center font-bold text-[#172B4D]">
                      {req.unitsRequested || 1}
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant={req.urgency === 'CRITICAL' || req.urgency === 'EMERGENCY' ? 'coral' : 'secondary'} className="text-[10px] py-0 px-2">
                        {req.urgency || 'ROUTINE'}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Badge variant={req.status === 'FULFILLED' ? 'success' : req.status === 'REJECTED' ? 'secondary' : 'warning'} className="text-[10px] py-0 px-2">
                        {req.status || 'PENDING'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8 text-center max-w-sm mx-auto">
            <div className="w-10 h-10 rounded-xl bg-slate-50 text-slate-400 flex items-center justify-center mx-auto mb-2 border border-slate-200">
              <Droplet className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-[#172B4D]">No Personal Blood Requests</h3>
            <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
              You have not submitted individual patient requisitions. When regional deficits occur, alerts are dispatched to matching voluntary donors.
            </p>
            <div className="mt-3.5">
              <Link to="/donor/appointments">
                <Button variant="teal" size="sm" className="gap-1.5 text-xs h-8">
                  <Calendar className="w-3.5 h-3.5" /> Schedule Voluntary Donation
                </Button>
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* 3. SECONDARY & CONCISE: Clinical Protocol & Emergency Readiness */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        {/* Protocol Policy (2 cols) */}
        <div className="md:col-span-2 bg-[#F8F9FF] rounded-2xl border border-[#E2E8F0] p-4.5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-2 text-[#142B4A]">
              <ShieldCheck className="w-4 h-4 text-[#0D9488]" />
              <h3 className="font-bold text-[#172B4D]">Hospital Emergency Broadcast Protocol</h3>
            </div>
            <p className="text-[#64748B] leading-relaxed mb-3">
              In accordance with national transfusion safety rules, <strong>acute emergency requisitions are initiated strictly by accredited hospital clinical teams</strong>. Automated notifications are dispatched to registered donors matching the requested ABO/Rh group.
            </p>
            <div className="flex items-start gap-2 text-[#172B4D] bg-white p-2.5 rounded-xl border border-[#E2E8F0]">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#0D9488] shrink-0 mt-0.5" />
              <span>Receiving an urgent alert is an invitation to donate. Voluntary participation is subject to on-site screening by the attending medical officer.</span>
            </div>
          </div>

          <div className="pt-3 mt-3 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Channel Security: Verified SMS & Push</span>
            <span className="font-semibold text-[#0D9488]">National Transfusion Safety</span>
          </div>
        </div>

        {/* Donor Alert Status (1 col) */}
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4.5 flex flex-col justify-between shadow-xs">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">Alert Subscription</span>
              <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${isEmergencyReady ? 'bg-red-50 text-[#F06464]' : 'bg-slate-100 text-slate-400'}`}>
                <HeartPulse className="w-4 h-4" />
              </div>
            </div>

            <h4 className="font-bold text-sm text-[#172B4D] mb-1">
              {isEmergencyReady ? 'Urgent Alerts Active' : 'Alerts Disabled'}
            </h4>
            <p className="text-[11px] text-[#64748B] leading-relaxed">
              {isEmergencyReady 
                ? `Registered for urgent ${formattedBloodGroup} shortage broadcasts.`
                : 'Not subscribed to urgent shortage alerts.'}
            </p>
          </div>

          <div className="pt-3 mt-3 border-t border-[#E2E8F0]">
            <Link to="/donor/profile">
              <Button 
                variant={isEmergencyReady ? 'outline' : 'teal'} 
                size="sm" 
                className="w-full text-xs h-8 gap-1"
              >
                {isEmergencyReady ? 'Manage Preferences' : 'Enable Alerts'}
                <ArrowRight className="w-3 h-3" />
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Requests;