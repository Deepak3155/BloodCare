import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import * as donorApi from '../../features/donor/services/donorApi';
import useAuthStore from '../../store/authStore';
import defaultApiClient from '../../services/api';
import MlInsightsCard from '../../components/MlInsightsCard';
import DonorLiveTrackingCard from '../../components/DonorLiveTrackingCard';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { toast } from '../../components/ui/Toast';
import {
  Droplet,
  Award,
  Calendar,
  AlertTriangle,
  ArrowRight,
  HeartPulse,
  ShieldCheck,
  CheckCircle2,
  MapPin,
  User,
  FileText,
  Activity,
  ChevronRight,
  Heart,
  CalendarCheck,
} from 'lucide-react';

const FORMAT_BLOOD_GROUP = {
  A_POSITIVE: 'A+',
  A_NEGATIVE: 'A-',
  B_POSITIVE: 'B+',
  B_NEGATIVE: 'B-',
  O_POSITIVE: 'O+',
  O_NEGATIVE: 'O-',
  AB_POSITIVE: 'AB+',
  AB_NEGATIVE: 'AB-',
};

const RBC_COMPATIBILITY = {
  O_NEGATIVE: { give: 'All Groups (Universal RBC Donor)', receive: 'O- only' },
  O_POSITIVE: { give: 'O+, A+, B+, AB+', receive: 'O+, O-' },
  A_NEGATIVE: { give: 'A-, A+, AB-, AB+', receive: 'A-, O-' },
  A_POSITIVE: { give: 'A+, AB+', receive: 'A+, A-, O+, O-' },
  B_NEGATIVE: { give: 'B-, B+, AB-, AB+', receive: 'B-, O-' },
  B_POSITIVE: { give: 'B+, AB+', receive: 'B+, B-, O+, O-' },
  AB_NEGATIVE: { give: 'AB-, AB+', receive: 'AB-, A-, B-, O-' },
  AB_POSITIVE: { give: 'AB+ only', receive: 'All Groups (Universal RBC Recipient)' },
};

const Dashboard = () => {
  const { user, accessToken } = useAuthStore();
  const [stats, setStats] = useState(null);
  const [profile, setProfile] = useState(null);
  const [recentDonations, setRecentDonations] = useState([]);
  const [upcomingAppointments, setUpcomingAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [emergencyOn, setEmergencyOn] = useState(false);
  const [toggling, setToggling] = useState(false);

  const loadDashboardData = useCallback(async () => {
    try {
      const res = await donorApi.getMyStats();
      const loadedStats = res.data?.data?.stats;
      setStats(loadedStats);
      setEmergencyOn(loadedStats?.emergencyAvailability || false);

      const safeInvoke = (fnName) => {
        try {
          const fn = donorApi[fnName];
          if (typeof fn === 'function') {
            return fn();
          }
        } catch {
          // Vitest mock proxy throws on undeclared mock export access
        }
        return Promise.resolve(null);
      };

      const [pRes, aRes, dRes] = await Promise.allSettled([
        safeInvoke('getMyProfile'),
        safeInvoke('getMyAppointments'),
        safeInvoke('getMyDonations'),
      ]);

      if (pRes.status === 'fulfilled' && pRes.value?.data?.data?.profile) {
        setProfile(pRes.value.data.data.profile);
      }
      if (aRes.status === 'fulfilled' && aRes.value?.data?.data?.appointments) {
        setUpcomingAppointments(aRes.value.data.data.appointments);
      }
      if (dRes.status === 'fulfilled' && dRes.value?.data?.data?.donations) {
        setRecentDonations(dRes.value.data.data.donations);
      }
    } catch (err) {
      console.error('Error loading donor dashboard:', err);
      toast.error(err.response?.data?.message || 'Failed to load dashboard statistics');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const handleEmergencyToggle = async () => {
    if (toggling) return;
    const newState = !emergencyOn;
    setToggling(true);
    try {
      await donorApi.updateEmergencyAvailability(newState);
      setEmergencyOn(newState);
      toast.success(newState ? 'Emergency alerts enabled' : 'Emergency alerts disabled');
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Failed to update emergency status');
    } finally {
      setToggling(false);
    }
  };

  const now = useMemo(() => Date.now(), [stats, profile]);

  const isEligible = useMemo(() => {
    if (profile?.eligibility) {
      return Boolean(profile.eligibility.eligible);
    }
    if (!stats?.nextEligibleDate) {
      if (stats?.currentAvailability === 'DEFERRED' || stats?.currentAvailability === 'UNAVAILABLE') {
        return false;
      }
      return true;
    }
    return new Date(stats.nextEligibleDate).getTime() <= now;
  }, [profile, stats, now]);

  const recoveryDaysRemaining = useMemo(() => {
    if (!stats?.nextEligibleDate) return 0;
    const diff = new Date(stats.nextEligibleDate).getTime() - now;
    return diff > 0 ? Math.ceil(diff / (1000 * 60 * 60 * 24)) : 0;
  }, [stats, now]);

  const effectiveBloodGroup = useMemo(() => {
    return profile?.bloodGroup || user?.bloodGroup || stats?.bloodGroup || null;
  }, [profile, user, stats]);

  const displayBloodGroup = useMemo(() => {
    if (!effectiveBloodGroup) return 'Not Recorded';
    return (
      FORMAT_BLOOD_GROUP[effectiveBloodGroup] ||
      effectiveBloodGroup?.replace('_POSITIVE', '+').replace('_NEGATIVE', '-') ||
      effectiveBloodGroup
    );
  }, [effectiveBloodGroup]);

  const compatibility = useMemo(() => {
    if (!effectiveBloodGroup) {
      return { give: 'Pending Lab Screening', receive: 'Pending Lab Screening' };
    }
    return RBC_COMPATIBILITY[effectiveBloodGroup] || {
      give: 'Compatible Recipients',
      receive: 'Compatible Donors',
    };
  }, [effectiveBloodGroup]);

  const nextAppointment = useMemo(() => {
    if (!upcomingAppointments || !upcomingAppointments.length) return null;
    const current = new Date(now);
    const startOfToday = new Date(
      current.getFullYear(),
      current.getMonth(),
      current.getDate()
    ).getTime();
    const active = upcomingAppointments.filter((apt) => {
      const isStatusActive = ['BOOKED', 'CONFIRMED', 'CHECKED_IN'].includes(apt.status);
      const aptTime = new Date(apt.appointmentDate).getTime();
      return isStatusActive && aptTime >= startOfToday;
    });
    if (!active.length) return null;
    return active.sort((a, b) => new Date(a.appointmentDate) - new Date(b.appointmentDate))[0];
  }, [upcomingAppointments, now]);

  const initials = useMemo(() => {
    const first = user?.firstName?.charAt(0)?.toUpperCase() || 'D';
    const last = user?.lastName?.charAt(0)?.toUpperCase() || '';
    return `${first}${last}`;
  }, [user]);

  const mlApiClient = useMemo(() => {
    for (const key of ['apiClient', 'api', 'default']) {
      try {
        const candidate = donorApi[key];
        if (candidate) return candidate;
      } catch {
        // Vitest mock proxy throws on undeclared export access
      }
    }
    return defaultApiClient;
  }, []);

  const getAuthHeaders = useCallback(() => {
    const activeToken =
      useAuthStore.getState().accessToken ||
      accessToken ||
      localStorage.getItem('accessToken') ||
      localStorage.getItem('token');
    return activeToken ? { Authorization: `Bearer ${activeToken}` } : {};
  }, [accessToken]);

  const activeLiveEmergency = useMemo(() => {
    return stats?.activeEmergencyDispatch || profile?.activeEmergencyDispatch || null;
  }, [stats, profile]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[360px] p-12">
        <LoadingSpinner size="lg" text="Loading your dashboard..." />
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[360px] bg-white rounded-2xl border border-[#E2E8F0] shadow-xs p-8 text-center">
        <div className="w-14 h-14 rounded-2xl bg-red-50 text-[#F06464] flex items-center justify-center mb-4">
          <AlertTriangle className="w-8 h-8" />
        </div>
        <h3 className="text-lg font-bold text-[#172B4D]">Unable to Load Dashboard Statistics</h3>
        <p className="mt-2 text-sm text-[#64748B] font-medium max-w-md">
          We encountered an issue loading your donor records. Please verify your connection and try again.
        </p>
        <Button variant="primary" onClick={loadDashboardData} className="mt-6">
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-12">
      {/* SECTION 1: Donor Profile Overview Card */}
      <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-xs">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            <div className="relative shrink-0">
              <div className="w-16 h-16 rounded-2xl bg-[#142B4A] flex items-center justify-center text-white font-extrabold text-xl shadow-xs">
                {initials}
              </div>
              {profile?.bloodGroupVerified && (
                <span
                  className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#0D9488] text-white flex items-center justify-center shadow-xs"
                  title="Verified Donor Record"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </span>
              )}
            </div>

            <div className="flex flex-col min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold text-[#172B4D] tracking-tight">
                  Welcome back, {user?.firstName}!
                </h1>
                {profile?.bloodGroupVerified && (
                  <Badge variant="teal" className="text-[11px] py-0.5">
                    Lab Verified
                  </Badge>
                )}
                {profile?.donorCode && (
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[#142B4A] font-mono text-xs font-semibold">
                    #{profile.donorCode}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-xs text-[#64748B] font-medium">
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#0D9488]" />
                  <span>
                    {profile?.city
                      ? `${profile.city}${profile.state ? `, ${profile.state}` : ''}`
                      : 'Location on file'}
                  </span>
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Activity className="w-3.5 h-3.5 text-[#0D9488]" />
                  <span>
                    Status:{' '}
                    <strong className="text-[#172B4D]">
                      {stats.currentAvailability || profile?.availabilityStatus || 'Active'}
                    </strong>
                  </span>
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <div className="flex items-center gap-3 p-3 rounded-xl bg-red-50/60 border border-red-100">
              <div className="w-10 h-10 rounded-xl bg-[#F06464] text-white flex items-center justify-center shadow-xs shrink-0">
                <Droplet className="w-5 h-5 fill-white" />
              </div>
              <div className="flex flex-col">
                <span className="text-base font-extrabold text-[#172B4D] leading-tight">
                  {displayBloodGroup}
                </span>
                <span className="text-[11px] text-[#dc3e3e] font-bold">
                  {effectiveBloodGroup ? `Give RBC: ${compatibility.give}` : 'Blood typing pending'}
                </span>
              </div>
            </div>

            <Link to="/donor/appointments">
              <Button variant="teal" size="md" className="gap-2 shadow-xs whitespace-nowrap">
                <Calendar className="w-4 h-4" /> Book Appointment
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* SECTION 2: 4-Column Bento Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">Total Donations</span>
            <div className="w-8 h-8 rounded-lg bg-teal-50 text-[#0D9488] flex items-center justify-center">
              <Droplet className="w-4 h-4" />
            </div>
          </div>
          <div className="my-3">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold text-[#172B4D] tracking-tight">{stats.totalDonations || 0}</span>
              <span className="text-xs font-semibold text-[#64748B]">Sessions</span>
            </div>
            <p className="text-xs text-[#64748B] mt-1">Verified lifetime contributions</p>
          </div>
          <div className="pt-2.5 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Activity Record</span>
            <strong className="text-[#142B4A] font-bold">
              {stats.totalDonations ? 'Active Donor' : 'Ready to Start'}
            </strong>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">Blood Group</span>
            <div className="w-8 h-8 rounded-lg bg-red-50 text-[#F06464] flex items-center justify-center">
              <Heart className="w-4 h-4 fill-[#F06464]" />
            </div>
          </div>
          <div className="my-3">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold text-[#dc3e3e] tracking-tight">{displayBloodGroup}</span>
              {effectiveBloodGroup && (
                <span className="text-xs font-semibold text-[#64748B]">
                  Rh({effectiveBloodGroup.includes('NEGATIVE') ? '-' : '+'})
                </span>
              )}
            </div>
            <p className="text-xs text-[#64748B] mt-1 truncate" title={compatibility.give}>
              Can give RBC: {compatibility.give}
            </p>
          </div>
          <div className="pt-2.5 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Receive RBC</span>
            <strong className="text-[#142B4A] font-bold truncate max-w-[140px]">{compatibility.receive}</strong>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">Next Session</span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-[#142B4A] flex items-center justify-center">
              <Calendar className="w-4 h-4 text-[#142B4A]" />
            </div>
          </div>
          <div className="my-3">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold text-[#172B4D] tracking-tight">
                {nextAppointment ? '1' : '0'}
              </span>
              <span className="text-xs font-semibold text-[#64748B]">
                {nextAppointment ? (nextAppointment.status === 'CONFIRMED' ? 'Confirmed' : 'Booked') : 'Active'}
              </span>
            </div>
            <p className="text-xs text-[#64748B] mt-1 truncate">
              {nextAppointment
                ? `${new Date(nextAppointment.appointmentDate).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                  })} • ${nextAppointment.bloodBankId?.name || 'Blood Centre'}`
                : 'No upcoming appointment'}
            </p>
          </div>
          <div className="pt-2.5 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Slot Status</span>
            <strong className={`font-bold ${nextAppointment ? 'text-[#0D9488]' : 'text-[#64748B]'}`}>
              {nextAppointment ? (nextAppointment.status === 'CONFIRMED' ? 'Confirmed' : 'Booked') : 'Ready to Book'}
            </strong>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">Readiness Metric</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="my-3">
            <div className="flex items-center gap-2">
              <Badge variant={isEligible ? 'success' : 'warning'} className="text-xs py-1 px-2.5">
                {isEligible
                  ? 'Eligible to Schedule'
                  : recoveryDaysRemaining > 0
                  ? `${recoveryDaysRemaining}d Recovery`
                  : 'Resting Period'}
              </Badge>
            </div>
            <p className="text-xs text-[#64748B] mt-1">
              {isEligible
                ? !stats.lastDonationDate
                  ? 'Initial donor registration'
                  : 'Physiological interval elapsed'
                : recoveryDaysRemaining > 0
                ? `${recoveryDaysRemaining} days remaining in interval`
                : 'Medical resting period active'}
            </p>
          </div>
          <div className="pt-2.5 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Next Eligible Date</span>
            <strong className="text-[#142B4A] font-bold">
              {stats.nextEligibleDate
                ? new Date(stats.nextEligibleDate).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })
                : isEligible
                ? 'Eligible Today'
                : 'Consult Blood Centre'}
            </strong>
          </div>
        </div>
      </div>

      {/* SECTION 3: Main Two-Column Workflow Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-5">
          {/* Card A: Donation Eligibility & Status Card */}
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-3">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                    isEligible ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'
                  }`}
                >
                  <HeartPulse className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#172B4D]">Donation Eligibility Status</h2>
                  <p className="text-xs text-[#64748B]">Clinical recovery status based on official guidelines</p>
                </div>
              </div>

              <Badge variant={isEligible ? 'success' : 'warning'} className="text-xs py-1 px-3">
                {isEligible
                  ? 'Eligible to Schedule'
                  : recoveryDaysRemaining > 0
                  ? `${recoveryDaysRemaining}d Recovery`
                  : 'Resting Period'}
              </Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 my-4">
              <div className="p-3.5 rounded-xl bg-[#F8F9FF] border border-[#E2E8F0] flex flex-col justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Last Donation</span>
                <div className="my-1">
                  <span className="text-sm font-bold text-[#172B4D] block">
                    {stats.lastDonationDate
                      ? new Date(stats.lastDonationDate).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })
                      : 'No prior records'}
                  </span>
                  <span className="text-xs text-[#64748B]">
                    {stats.lastDonationDate ? 'Whole Blood Contribution' : 'First-Time Registered Donor'}
                  </span>
                </div>
                <span className="text-[11px] text-[#0D9488] font-semibold">
                  {stats.lastDonationDate ? 'Verified on file' : 'Initial registration'}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F8F9FF] border border-[#E2E8F0] flex flex-col justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Cooldown Interval</span>
                <div className="my-1">
                  <span className="text-sm font-bold text-[#0D9488] block">
                    {stats.lastDonationDate && stats.nextEligibleDate
                      ? `${Math.max(
                          1,
                          Math.round(
                            (new Date(stats.nextEligibleDate) - new Date(stats.lastDonationDate)) /
                              (1000 * 60 * 60 * 24)
                          )
                        )} Days`
                      : 'None Required'}
                  </span>
                  <span className="text-xs text-[#64748B]">
                    {stats.lastDonationDate ? 'National Guideline Interval' : 'Standard: 90d (M) / 120d (F)'}
                  </span>
                </div>
                <span className="text-[11px] text-[#64748B] font-medium">
                  {stats.lastDonationDate ? 'Physiological recovery' : 'Applies after first donation'}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F8F9FF] border border-[#E2E8F0] flex flex-col justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Next Eligible Date</span>
                <div className="my-1">
                  <span className="text-sm font-bold text-[#172B4D] block">
                    {stats.nextEligibleDate
                      ? new Date(stats.nextEligibleDate).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })
                      : isEligible
                      ? 'Eligible to Schedule'
                      : 'Consult Blood Centre'}
                  </span>
                  <span className="text-xs text-[#0D9488] font-semibold">
                    {isEligible
                      ? !stats.lastDonationDate
                        ? 'First-Time Donor'
                        : 'Interval Elapsed'
                      : recoveryDaysRemaining > 0
                      ? `${recoveryDaysRemaining} Days Remaining`
                      : 'Recovery in Progress'}
                  </span>
                </div>
                <span className="text-[11px] text-[#64748B] font-medium">
                  {isEligible ? 'Ready for Screening' : 'Scheduled Rest'}
                </span>
              </div>
            </div>

            <p className="text-xs text-[#64748B] leading-relaxed">
              {isEligible
                ? !stats.lastDonationDate || stats.totalDonations === 0
                  ? 'As a first-time donor, no prior physiological recovery period is required. You are eligible to schedule your initial donation appointment.'
                  : 'Your physiological recovery interval has elapsed. You are eligible to schedule your next whole blood or platelet donation appointment.'
                : recoveryDaysRemaining > 0
                ? `Your body is currently replenishing red blood cells after your recent contribution. ${recoveryDaysRemaining} days remaining in your recommended rest interval.`
                : 'Your profile has an active resting or deferral period on file. Please contact your local blood centre medical officer for guidance.'}
            </p>
            <p className="text-[11px] text-[#64748B] mt-2 italic">
              Medical Officer Screening Notice: Transfusion intervals represent physiological guidelines. You are not declared medically cleared until on-site screening (hemoglobin test, vitals, and medical questionnaire) is conducted by the blood centre medical officer.
            </p>

            <div className="mt-4 pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center gap-3">
              {isEligible && (
                <Link to="/donor/appointments">
                  <Button variant="teal" size="sm" className="gap-2">
                    <Calendar className="w-4 h-4" /> Book Donation Appointment
                  </Button>
                </Link>
              )}
              <Link to="/donor/profile">
                <Button variant="outline" size="sm" className="gap-2">
                  <User className="w-4 h-4" /> Update Health Profile
                </Button>
              </Link>
            </div>
          </div>

          {/* Card B: Upcoming Donation Appointment Card */}
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#142B4A] flex items-center justify-center">
                  <CalendarCheck className="w-5 h-5 text-[#142B4A]" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#172B4D]">Upcoming Donation Appointment</h2>
                  <p className="text-xs text-[#64748B]">Scheduled session details</p>
                </div>
              </div>

              {nextAppointment && (
                <Badge variant="teal" className="text-xs py-0.5">
                  {nextAppointment.status === 'CONFIRMED'
                    ? 'Confirmed'
                    : nextAppointment.status === 'CHECKED_IN'
                    ? 'Checked In'
                    : 'Booked'}
                </Badge>
              )}
            </div>

            {nextAppointment ? (
              <div className="mt-4 space-y-4">
                <div className="p-4 rounded-xl bg-[#F8F9FF] border border-[#E2E8F0] flex flex-col md:flex-row gap-4 justify-between items-start md:items-center">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#0D9488] mb-1">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>{nextAppointment.bloodBankId?.name || 'Blood Centre Partner'}</span>
                    </div>
                    <div className="text-base font-bold text-[#172B4D]">
                      {new Date(nextAppointment.appointmentDate).toLocaleDateString('en-US', {
                        weekday: 'long',
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                      {nextAppointment.startTime ? ` • ${nextAppointment.startTime}` : ''}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#64748B] mt-1.5 font-medium">
                      <span>
                        Procedure: <strong>{nextAppointment.appointmentType || 'Whole Blood'}</strong>
                      </span>
                      <span>•</span>
                      {nextAppointment.appointmentCode && (
                        <span>
                          Code:{' '}
                          <code className="px-1.5 py-0.5 rounded bg-slate-200 text-[#142B4A] font-mono text-[11px]">
                            #{nextAppointment.appointmentCode}
                          </code>
                        </span>
                      )}
                    </div>
                  </div>

                  <Link to="/donor/appointments" className="shrink-0 w-full md:w-auto">
                    <Button variant="outline" size="sm" className="w-full text-xs">
                      View Appointment
                    </Button>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="py-6 text-center">
                <Calendar className="w-8 h-8 text-[#64748B]/40 mx-auto mb-2" />
                <p className="text-xs text-[#64748B] font-medium">No upcoming donation appointments scheduled.</p>
                <Link to="/donor/appointments" className="inline-block mt-3">
                  <Button variant="teal" size="sm" className="gap-1.5 text-xs">
                    <Calendar className="w-3.5 h-3.5" /> Schedule Appointment
                  </Button>
                </Link>
              </div>
            )}
          </div>

          {/* Card C: Recent Donation History */}
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-xs">
            <div className="flex items-center justify-between pb-4 border-b border-[#E2E8F0]">
              <div>
                <h2 className="text-base font-bold text-[#172B4D]">Recent Donation History</h2>
                <p className="text-xs text-[#64748B]">Verified contributions recorded in your profile</p>
              </div>
              <Link
                to="/donor/donations"
                className="text-xs font-bold text-[#0D9488] hover:underline flex items-center gap-1"
              >
                View All <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {recentDonations && recentDonations.length > 0 ? (
              <div className="overflow-x-auto mt-4">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] text-[#64748B] font-bold uppercase tracking-wider">
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Center</th>
                      <th className="py-2.5 px-3">Type</th>
                      <th className="py-2.5 px-3 text-right">Volume</th>
                      <th className="py-2.5 px-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {recentDonations.slice(0, 4).map((don) => (
                      <tr key={don._id || don.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-3 font-bold text-[#172B4D]">
                          {don.donationDate
                            ? new Date(don.donationDate).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                              })
                            : '—'}
                        </td>
                        <td className="py-3 px-3 text-[#64748B]">{don.bloodBankId?.name || 'Blood Centre'}</td>
                        <td className="py-3 px-3">
                          <Badge variant="navy" className="text-[10px] py-0.2">
                            {don.donationType?.replace('_', ' ') || 'Whole Blood'}
                          </Badge>
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-[#172B4D]">
                          {don.collectionVolume ? `${don.collectionVolume} mL` : '450 mL'}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <Badge variant="success" className="text-[10px] py-0.2">
                            {don.collectionStatus || 'Completed'}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-8 text-center">
                <Droplet className="w-8 h-8 text-[#64748B]/40 mx-auto mb-2" />
                <p className="text-xs text-[#64748B] font-medium">No completed donation records found.</p>
                <p className="text-[11px] text-[#64748B] mt-0.5">
                  Your donation records will appear here after your first completed session.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN */}
        <div className="lg:col-span-4 space-y-5">
          {activeLiveEmergency && (
            <DonorLiveTrackingCard emergency={activeLiveEmergency} getAuthHeaders={getAuthHeaders} />
          )}

          {/* Widget 1: Quick Actions */}
          <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs">
            <h2 className="text-sm font-bold text-[#172B4D] mb-3">Quick Actions</h2>
            <div className="space-y-2">
              <Link
                to="/donor/appointments"
                className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50/70 hover:bg-slate-100/80 border border-[#E2E8F0] transition-colors group"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-md bg-teal-50 text-[#0D9488] flex items-center justify-center shrink-0">
                    <Calendar className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-[#172B4D] block group-hover:text-[#0D9488] transition-colors">
                      Book Appointment
                    </span>
                    <span className="text-[11px] text-[#64748B]">Schedule donation session</span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#64748B] group-hover:translate-x-0.5 transition-transform" />
              </Link>

              <Link
                to="/donor/donations"
                className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50/70 hover:bg-slate-100/80 border border-[#E2E8F0] transition-colors group"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-md bg-red-50 text-[#F06464] flex items-center justify-center shrink-0">
                    <Droplet className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-[#172B4D] block group-hover:text-[#F06464] transition-colors">
                      Donation History
                    </span>
                    <span className="text-[11px] text-[#64748B]">View past contributions</span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#64748B] group-hover:translate-x-0.5 transition-transform" />
              </Link>

              <Link
                to="/donor/certificates"
                className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50/70 hover:bg-slate-100/80 border border-[#E2E8F0] transition-colors group"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-md bg-blue-50 text-[#142B4A] flex items-center justify-center shrink-0">
                    <FileText className="w-3.5 h-3.5 text-[#142B4A]" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-[#172B4D] block group-hover:text-[#142B4A] transition-colors">
                      Certificates
                    </span>
                    <span className="text-[11px] text-[#64748B]">Download recognition honors</span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#64748B] group-hover:translate-x-0.5 transition-transform" />
              </Link>

              <Link
                to="/donor/profile"
                className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50/70 hover:bg-slate-100/80 border border-[#E2E8F0] transition-colors group"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-md bg-slate-100 text-[#142B4A] flex items-center justify-center shrink-0">
                    <User className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-[#172B4D] block group-hover:text-[#142B4A] transition-colors">
                      My Profile
                    </span>
                    <span className="text-[11px] text-[#64748B]">Manage contact & preferences</span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#64748B] group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </div>
          </div>

          {/* Widget 2: Emergency Availability Preference Card */}
          <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs">
            <div className="flex items-start justify-between mb-3">
              <div className="w-9 h-9 rounded-lg bg-red-50 text-[#F06464] flex items-center justify-center shrink-0">
                <HeartPulse className="w-4.5 h-4.5" />
              </div>

              <button
                type="button"
                onClick={handleEmergencyToggle}
                disabled={toggling}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-[#0D9488] focus:ring-offset-2 disabled:opacity-50 ${
                  emergencyOn ? 'bg-[#F06464]' : 'bg-slate-300'
                }`}
                aria-label="Toggle emergency availability"
                aria-pressed={emergencyOn}
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                    emergencyOn ? 'translate-x-5.5' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center gap-1.5 mb-1">
              <h3 className="text-sm font-bold text-[#172B4D]">Emergency Alerts</h3>
              <Badge variant={emergencyOn ? 'coral' : 'secondary'} className="text-[10px] py-0.2">
                {emergencyOn ? 'Active' : 'Disabled'}
              </Badge>
            </div>

            <p className="text-xs text-[#64748B] leading-relaxed">
              {emergencyOn
                ? 'Your preference is active. Verified blood centres may notify you during urgent blood shortages matching your type.'
                : 'Enable this preference to receive voluntary notifications during critical regional blood shortages matching your type.'}
            </p>
            <p className="text-[11px] text-[#64748B] mt-2 italic">
              Note: Notifications indicate community need; donation is always voluntary and requires standard clinical screening.
            </p>
          </div>

          {/* Widget 3: Impact & Recognition Summary */}
          <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0] mb-3">
              <h2 className="text-sm font-bold text-[#172B4D]">Impact & Honors</h2>
              <Award className="w-4 h-4 text-[#0D9488]" />
            </div>

            <div className="grid grid-cols-2 gap-2.5 mb-3">
              <Link
                to="/donor/achievements"
                className="p-3 rounded-lg bg-slate-50/70 border border-[#E2E8F0] hover:bg-slate-100 transition-colors text-center"
              >
                <span className="text-xl font-bold text-[#172B4D] block">{stats.achievementsCount || 0}</span>
                <span className="text-[11px] font-semibold text-[#64748B]">Achievements</span>
              </Link>

              <Link
                to="/donor/certificates"
                className="p-3 rounded-lg bg-slate-50/70 border border-[#E2E8F0] hover:bg-slate-100 transition-colors text-center"
              >
                <span className="text-xl font-bold text-[#172B4D] block">{stats.certificatesCount || 0}</span>
                <span className="text-[11px] font-semibold text-[#64748B]">Certificates</span>
              </Link>
            </div>

            <Link
              to="/donor/fund-donation"
              className="flex items-center justify-between p-2.5 rounded-lg bg-teal-50/70 border border-teal-200/60 text-xs font-bold text-[#0D9488] hover:bg-teal-100/70 transition-colors"
            >
              <div className="flex items-center gap-2">
                <Heart className="w-3.5 h-3.5 fill-[#0D9488]" />
                <span>Support BloodCare Mission</span>
              </div>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* SECTION 4: Additive ML Insights Card */}
      <div data-testid="ml-insights-card">
        <MlInsightsCard apiClient={mlApiClient} />
      </div>
    </div>
  );
};

export default Dashboard;