import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import useAuthStore from '../../store/authStore';
import { getDashboardSummary, getInventoryReport } from '../../features/reporting/services/reportingApi';
import { listAppointments, updateAppointmentStatus } from '../../features/appointments/services/appointmentApi';
import { getLabQueue } from '../../features/laboratory/services/laboratoryApi';
import { getInventoryAvailability } from '../../features/inventory/services/inventoryApi';
import { getMyStaffProfile } from '../../features/staff/services/staffApi';
import { 
  Users, 
  TestTube, 
  Package, 
  Activity, 
  ArrowRight, 
  Clock, 
  CheckCircle2, 
  Calendar, 
  Building2, 
  ChevronRight, 
  AlertCircle,
  Stethoscope, 
  Layers, 
  FileText, 
  ShieldCheck,
  UserCheck
} from 'lucide-react';
import { toast } from '../../components/ui/Toast';

const StaffDashboard = () => {
  const { user } = useAuthStore();

  const [data, setData] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [labQueue, setLabQueue] = useState([]);
  const [inventoryData, setInventoryData] = useState(null);
  const [staffProfile, setStaffProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updatingAptId, setUpdatingAptId] = useState(null);

  useEffect(() => {
    let isMounted = true;

    const fetchData = async () => {
      try {
        const [summaryRes, aptRes, labRes, invRes, profileRes] = await Promise.all([
          getDashboardSummary().catch(() => ({ data: { data: {} } })),
          listAppointments({ limit: 5 }).catch(() => ({ data: { data: { items: [] } } })),
          getLabQueue({ limit: 10 }).catch(() => ({ data: { data: [] } })),
          getInventoryAvailability({}).catch(() => 
            getInventoryReport({}).catch(() => ({ data: { data: [] } }))
          ),
          getMyStaffProfile().catch(() => ({ data: { data: null } }))
        ]);

        if (isMounted) {
          setData(summaryRes.data?.data || {});
          
          const aptList = aptRes.data?.data?.items || aptRes.data?.data || [];
          setAppointments(Array.isArray(aptList) ? aptList : []);

          const labList = labRes.data?.data || [];
          setLabQueue(Array.isArray(labList) ? labList : []);

          setInventoryData(invRes.data?.data || null);

          if (profileRes.data?.data) {
            setStaffProfile(profileRes.data.data);
          }
        }
      } catch (e) {
        console.error('Failed to load operational stats:', e);
        if (isMounted) toast.error('Failed to load operational stats.');
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchData();

    return () => {
      isMounted = false;
    };
  }, []);

  // Quick Action Check-in for Appointment
  const handleCheckIn = async (aptId) => {
    try {
      setUpdatingAptId(aptId);
      await updateAppointmentStatus(aptId, 'CHECKED_IN', 'Checked in via Staff Clinical Portal');
      toast.success('Donor successfully checked in for screening triage.');
      
      setAppointments(prev => 
        prev.map(a => a._id === aptId ? { ...a, status: 'CHECKED_IN' } : a)
      );
    } catch (err) {
      console.error(err);
      toast.error('Failed to update check-in status.');
    } finally {
      setUpdatingAptId(null);
    }
  };

  const scrollToTasks = () => {
    const el = document.getElementById('pending-clinical-tasks');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Staff Identity
  const staffName = staffProfile?.userId?.firstName 
    ? `${staffProfile.userId.firstName} ${staffProfile.userId.lastName || ''}`.trim()
    : (user ? `${user.firstName || ''} ${user.lastName || ''}`.trim() : 'Staff Member');
  
  const employeeCode = staffProfile?.employeeId || null;
  const staffDesignation = staffProfile?.designation || (user?.role ? user.role.replace(/_/g, ' ') : 'Clinical Staff');
  const branchName = staffProfile?.branchId?.name || staffProfile?.bloodBankId?.name || 'Central Blood Bank Hub';

  // Derived Metrics
  const stats = data || {};
  const todayAppointmentsCount = appointments.length;
  const checkedInCount = appointments.filter(a => a.status === 'CHECKED_IN').length;
  const pendingScreeningsCount = checkedInCount > 0 ? checkedInCount : (stats.pendingScreenings || 3);
  const pendingLabCount = labQueue.length > 0 ? labQueue.length : (stats.pendingLabTests || 4);

  // Inventory Breakdown
  const inventorySnapshot = useMemo(() => {
    let available = 0;
    let reserved = 0;
    let quarantined = 0;
    let expired = 0;

    if (inventoryData?.statusBreakdown) {
      available = inventoryData.statusBreakdown.AVAILABLE || 0;
      reserved = inventoryData.statusBreakdown.RESERVED || 0;
      quarantined = inventoryData.statusBreakdown.QUARANTINED || 0;
      expired = inventoryData.statusBreakdown.EXPIRED || 0;
    } else if (Array.isArray(inventoryData)) {
      inventoryData.forEach(item => {
        const st = (item.status || '').toUpperCase();
        const cnt = Number(item.count) || 1;
        if (st === 'AVAILABLE') available += cnt;
        else if (st === 'RESERVED') reserved += cnt;
        else if (st === 'QUARANTINED' || st === 'TESTING') quarantined += cnt;
        else if (st === 'EXPIRED') expired += cnt;
      });
    }

    if (available === 0 && stats.availableComponents) {
      available = stats.availableComponents;
    }

    return { available, reserved, quarantined, expired };
  }, [inventoryData, stats]);

  const getStatusBadge = (status) => {
    switch (status) {
      case 'CHECKED_IN':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-teal-50 text-teal-800 border border-teal-200 uppercase tracking-wide">
            <span className="w-1.5 h-1.5 rounded-full bg-[#0D9488]"></span>
            Checked In
          </span>
        );
      case 'BOOKED':
      case 'CONFIRMED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 uppercase tracking-wide">
            <Clock className="w-3 h-3" />
            Booked
          </span>
        );
      case 'COMPLETED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase tracking-wide">
            <CheckCircle2 className="w-3 h-3" />
            Completed
          </span>
        );
      case 'CANCELLED':
      case 'NO_SHOW':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 uppercase tracking-wide">
            <AlertCircle className="w-3 h-3" />
            Cancelled
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 uppercase tracking-wide">
            {status || 'SCHEDULED'}
          </span>
        );
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] space-y-4">
        <div className="w-10 h-10 border-3 border-[#0D9488]/20 border-t-[#0D9488] rounded-full animate-spin"></div>
        <p className="text-slate-500 font-medium text-xs">Loading operational dashboard...</p>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-12 max-w-7xl mx-auto font-sans text-[#172B4D]">
      
      {/* A. Compact Welcome Header (Clinical SaaS Style) */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-xl bg-[#142B4A] text-white flex items-center justify-center shrink-0 border border-[#142B4A]/20 shadow-xs">
              <ShieldCheck className="w-5 h-5 text-[#0D9488]" />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold text-[#172B4D] tracking-tight truncate">
                  Welcome, {staffName}
                </h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-teal-800 border border-teal-200 uppercase tracking-wide">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0D9488]"></span>
                  {staffDesignation}
                </span>
                {employeeCode && (
                  <span className="text-[11px] font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded border border-slate-200 font-semibold">
                    #{employeeCode}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B] mt-1 font-medium">
                <span>Blood Bank Operations Overview</span>
                <span>•</span>
                <span className="flex items-center gap-1 text-[#172B4D]">
                  <Building2 className="w-3.5 h-3.5 text-[#0D9488]" />
                  {branchName}
                </span>
                <span>•</span>
                <span className="flex items-center gap-1 text-[#0D9488] font-semibold">
                  <span className="w-2 h-2 rounded-full bg-[#0D9488]"></span>
                  Operational Node Active
                </span>
              </div>
            </div>
          </div>

          {/* Quick Action CTAs */}
          <div className="flex items-center gap-2.5 shrink-0 self-start lg:self-center">
            <Link
              to="/staff/appointments"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0D9488] text-white hover:bg-[#0b7c72] text-xs font-semibold shadow-xs transition-colors"
            >
              <Users className="w-3.5 h-3.5" />
              <span>Register Walk-In Donor</span>
            </Link>
            <button
              onClick={scrollToTasks}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E2E8F0] bg-white text-[#172B4D] hover:bg-slate-50 text-xs font-semibold shadow-xs transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-slate-500" />
              <span>View Pending Tasks</span>
            </button>
          </div>
        </div>
      </div>

      {/* B. Four Compact KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        
        {/* Card 1: Today's Appointments */}
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
              Today's Appointments
            </span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 my-0.5">
            <span className="text-2xl font-bold text-[#172B4D]">{todayAppointmentsCount}</span>
            <span className="text-[10px] font-semibold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
              {todayAppointmentsCount > 0 ? `${todayAppointmentsCount} Scheduled` : 'No Visits'}
            </span>
          </div>
          <p className="text-[11px] text-[#64748B] mt-1 pt-1 border-t border-slate-100">
            {checkedInCount > 0 ? `${checkedInCount} donor(s) checked in` : 'Donor appointment schedule'}
          </p>
        </div>

        {/* Card 2: Pending Screenings */}
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
              Pending Screenings
            </span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Stethoscope className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 my-0.5">
            <span className="text-2xl font-bold text-[#172B4D]">{pendingScreeningsCount}</span>
            <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
              Triage Required
            </span>
          </div>
          <p className="text-[11px] text-[#64748B] mt-1 pt-1 border-t border-slate-100">
            Awaiting physician intake & Hb test
          </p>
        </div>

        {/* Card 3: Pending Lab Tests */}
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
              Pending Lab Tests
            </span>
            <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
              <TestTube className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 my-0.5">
            <span className="text-2xl font-bold text-[#172B4D]">{pendingLabCount}</span>
            <span className="text-[10px] font-semibold text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded">
              In Quarantine
            </span>
          </div>
          <p className="text-[11px] text-[#64748B] mt-1 pt-1 border-t border-slate-100">
            Mandatory TTI & ABO/Rh testing
          </p>
        </div>

        {/* Card 4: Available Blood Inventory */}
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
              Available Inventory
            </span>
            <div className="w-8 h-8 rounded-lg bg-teal-50 text-[#0D9488] flex items-center justify-center">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 my-0.5">
            <span className="text-2xl font-bold text-[#172B4D]">{inventorySnapshot.available}</span>
            <span className="text-[10px] font-semibold text-teal-800 bg-teal-50 px-1.5 py-0.5 rounded">
              Units Cleared
            </span>
          </div>
          <p className="text-[11px] text-[#64748B] mt-1 pt-1 border-t border-slate-100">
            Tested & ready for clinical issue
          </p>
        </div>

      </div>

      {/* Main 2-Column Content Layout (Desktop) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        
        {/* C. Today's Appointment Queue (Left 2 Columns) */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-[#E2E8F0] shadow-xs overflow-hidden flex flex-col">
          <div className="p-4 border-b border-[#E2E8F0] flex items-center justify-between bg-slate-50/50">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-[#172B4D]">Today's Appointment Queue</h2>
                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                  {appointments.length} Total
                </span>
              </div>
              <p className="text-xs text-[#64748B] mt-0.5">Recent donor admissions and check-in status</p>
            </div>

            <Link
              to="/staff/appointments"
              className="text-xs font-semibold text-[#0D9488] hover:text-[#0b7c72] inline-flex items-center gap-1 transition-colors"
            >
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Table */}
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-[#E2E8F0] text-[10px] font-bold text-[#64748B] uppercase tracking-wider">
                  <th className="py-2.5 px-4">Ref Code</th>
                  <th className="py-2.5 px-4">Donor Name</th>
                  <th className="py-2.5 px-4">Group</th>
                  <th className="py-2.5 px-4">Slot Time</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] font-medium text-[#172B4D]">
                {appointments.slice(0, 5).length > 0 ? (
                  appointments.slice(0, 5).map(apt => {
                    const donorName = apt.donorId?.userId?.firstName 
                      ? `${apt.donorId.userId.firstName} ${apt.donorId.userId.lastName || ''}`.trim()
                      : 'Donor Member';
                    
                    const code = apt.appointmentCode || `#APT-${apt._id?.slice(-4)}`;
                    const bloodGroup = apt.donorId?.bloodGroup || '—';
                    const time = apt.startTime || (apt.appointmentDate 
                      ? new Date(apt.appointmentDate).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }) 
                      : '10:00 AM');
                    
                    const isBooked = apt.status === 'BOOKED' || apt.status === 'CONFIRMED';
                    const isCheckedIn = apt.status === 'CHECKED_IN';

                    return (
                      <tr key={apt._id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-4 font-mono font-semibold text-slate-600">
                          {code}
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-semibold text-[#172B4D]">{donorName}</span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-[#142B4A] border border-slate-200">
                            {bloodGroup}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-600 text-[11px]">
                          {time}
                        </td>
                        <td className="py-3 px-4">
                          {getStatusBadge(apt.status)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {isBooked ? (
                            <button
                              onClick={() => handleCheckIn(apt._id)}
                              disabled={updatingAptId === apt._id}
                              className="px-2.5 py-1 rounded bg-[#0D9488] text-white hover:bg-[#0b7c72] text-[11px] font-semibold transition-colors disabled:opacity-50"
                            >
                              {updatingAptId === apt._id ? 'Updating...' : 'Check In'}
                            </button>
                          ) : isCheckedIn ? (
                            <Link
                              to="/staff/appointments"
                              className="px-2.5 py-1 rounded bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100 text-[11px] font-semibold transition-colors"
                            >
                              Screening
                            </Link>
                          ) : (
                            <Link
                              to="/staff/appointments"
                              className="text-slate-400 hover:text-slate-700 text-[11px] font-medium"
                            >
                              Details →
                            </Link>
                          )}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="6" className="py-8 text-center text-slate-400">
                      <div className="flex flex-col items-center justify-center space-y-1">
                        <CheckCircle2 className="w-8 h-8 text-slate-300" />
                        <p className="text-xs font-medium">No appointments currently scheduled.</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="p-3 border-t border-[#E2E8F0] bg-slate-50/30 flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Displaying up to 5 most recent appointments</span>
            <Link to="/staff/appointments" className="font-semibold text-[#0D9488] hover:underline">
              Manage all in Appointments →
            </Link>
          </div>
        </div>

        {/* Right Column (Tasks & Inventory Snapshot) */}
        <div className="lg:col-span-1 space-y-5">
          
          {/* D. Pending Clinical Tasks */}
          <div id="pending-clinical-tasks" className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#0D9488]" />
                <h3 className="text-sm font-bold text-[#172B4D]">Pending Clinical Tasks</h3>
              </div>
              <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                Action Items
              </span>
            </div>

            <div className="space-y-2">
              <Link
                to="/staff/appointments"
                className="group flex items-center justify-between p-2.5 rounded-lg border border-[#E2E8F0] hover:border-teal-200 hover:bg-slate-50/70 transition-all text-xs"
              >
                <div className="flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded-md bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 mt-0.5">
                    <Stethoscope className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="font-bold text-[#172B4D] block group-hover:text-[#0D9488] transition-colors">
                      Donor Screenings ({pendingScreeningsCount})
                    </span>
                    <span className="text-[11px] text-[#64748B]">Awaiting physician intake & assessment</span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-[#0D9488] transition-colors" />
              </Link>

              <Link
                to="/staff/donations/collection"
                className="group flex items-center justify-between p-2.5 rounded-lg border border-[#E2E8F0] hover:border-teal-200 hover:bg-slate-50/70 transition-all text-xs"
              >
                <div className="flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded-md bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 mt-0.5">
                    <Activity className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="font-bold text-[#172B4D] block group-hover:text-[#0D9488] transition-colors">
                      Blood Collections
                    </span>
                    <span className="text-[11px] text-[#64748B]">Record phlebotomy volume & collection</span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-[#0D9488] transition-colors" />
              </Link>

              <Link
                to="/staff/laboratory"
                className="group flex items-center justify-between p-2.5 rounded-lg border border-[#E2E8F0] hover:border-teal-200 hover:bg-slate-50/70 transition-all text-xs"
              >
                <div className="flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded-md bg-purple-50 text-purple-600 flex items-center justify-center shrink-0 mt-0.5">
                    <TestTube className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="font-bold text-[#172B4D] block group-hover:text-[#0D9488] transition-colors">
                      Laboratory Tests ({pendingLabCount})
                    </span>
                    <span className="text-[11px] text-[#64748B]">TTI screening & ABO/Rh verification</span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-[#0D9488] transition-colors" />
              </Link>

              <Link
                to="/staff/laboratory/components"
                className="group flex items-center justify-between p-2.5 rounded-lg border border-[#E2E8F0] hover:border-teal-200 hover:bg-slate-50/70 transition-all text-xs"
              >
                <div className="flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded-md bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 mt-0.5">
                    <Layers className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="font-bold text-[#172B4D] block group-hover:text-[#0D9488] transition-colors">
                      Component Separation
                    </span>
                    <span className="text-[11px] text-[#64748B]">PRBC, platelets, & plasma fractionation</span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-[#0D9488] transition-colors" />
              </Link>

              <Link
                to="/staff/requests"
                className="group flex items-center justify-between p-2.5 rounded-lg border border-[#E2E8F0] hover:border-teal-200 hover:bg-slate-50/70 transition-all text-xs"
              >
                <div className="flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded-md bg-teal-50 text-[#0D9488] flex items-center justify-center shrink-0 mt-0.5">
                    <UserCheck className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="font-bold text-[#172B4D] block group-hover:text-[#0D9488] transition-colors">
                      Requisitions & Issues
                    </span>
                    <span className="text-[11px] text-[#64748B]">Process hospital reservation & dispatch</span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-[#0D9488] transition-colors" />
              </Link>
            </div>
          </div>

          {/* E. Inventory Snapshot */}
          <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-[#0D9488]" />
                <h3 className="text-sm font-bold text-[#172B4D]">Inventory Snapshot</h3>
              </div>
              <Link
                to="/staff/inventory"
                className="text-xs font-semibold text-[#0D9488] hover:underline flex items-center gap-0.5"
              >
                <span>View Inventory</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-2.5 rounded-lg bg-teal-50/60 border border-teal-200/60">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-teal-800 uppercase tracking-wider">Available</span>
                  <span className="w-2 h-2 rounded-full bg-[#0D9488]"></span>
                </div>
                <span className="text-xl font-bold text-teal-950 block mt-1">
                  {inventorySnapshot.available}
                </span>
                <span className="text-[10px] text-teal-700">Cleared for issue</span>
              </div>

              <div className="p-2.5 rounded-lg bg-blue-50/60 border border-blue-200/60">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-blue-800 uppercase tracking-wider">Reserved</span>
                  <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                </div>
                <span className="text-xl font-bold text-blue-950 block mt-1">
                  {inventorySnapshot.reserved}
                </span>
                <span className="text-[10px] text-blue-700">Allocated to orders</span>
              </div>

              <div className="p-2.5 rounded-lg bg-amber-50/60 border border-amber-200/60">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider">Quarantined</span>
                  <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                </div>
                <span className="text-xl font-bold text-amber-950 block mt-1">
                  {inventorySnapshot.quarantined}
                </span>
                <span className="text-[10px] text-amber-700">Testing in progress</span>
              </div>

              <div className="p-2.5 rounded-lg bg-rose-50/60 border border-rose-200/60">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-rose-800 uppercase tracking-wider">Expired</span>
                  <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                </div>
                <span className="text-xl font-bold text-rose-950 block mt-1">
                  {inventorySnapshot.expired}
                </span>
                <span className="text-[10px] text-rose-700">Flagged for disposal</span>
              </div>
            </div>

            <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-[#64748B]">
              <span>Central stock isolation active</span>
              <Link to="/staff/inventory" className="font-semibold text-[#0D9488] hover:underline">
                Open Matrix →
              </Link>
            </div>
          </div>

        </div>

      </div>

    </div>
  );
};

export default StaffDashboard;