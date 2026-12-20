import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { getMyAppointments, getMyProfile } from '../../features/donor/services/donorApi';
import { createAppointment, updateAppointmentStatus } from '../../features/appointments/services/appointmentApi';
import { getBranches } from '../../features/branches/services/branchApi';
import { detectCurrentLocation } from '../../services/locationService';
import { 
  Calendar as CalendarIcon, 
  Clock, 
  MapPin, 
  X, 
  PlusSquare, 
  CalendarCheck, 
  History, 
  Info,
  Calendar,
  Navigation,
  Compass,
  Loader2
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Badge } from '../../components/ui/Badge';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { toast } from '../../components/ui/Toast';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';

const Appointments = () => {
  const [appointments, setAppointments] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showBooking, setShowBooking] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [cancelId, setCancelId] = useState(null);
  const [locating, setLocating] = useState(false);
  const [locationSource, setLocationSource] = useState(null); // 'profile' | 'gps'
  
  const [formData, setFormData] = useState(() => ({
    branchId: '',
    appointmentDate: new Date(Date.now() + 86400000).toISOString().split('T')[0], // Tomorrow
    startTime: '10:00',
    appointmentType: 'WHOLE_BLOOD'
  }));

  const loadData = useCallback(async (customCoords = null) => {
    try {
      setLoading(true);
      const [aptRes, profileRes] = await Promise.all([
        getMyAppointments().catch(() => ({ data: { data: { appointments: [] } } })),
        getMyProfile().catch(() => ({ data: { data: { profile: null } } }))
      ]);
      setAppointments(aptRes.data?.data?.appointments || []);

      const donorProfile = profileRes.data?.data?.profile;
      const targetCoords = customCoords || (donorProfile?.latitude && donorProfile?.longitude ? {
        latitude: donorProfile.latitude,
        longitude: donorProfile.longitude
      } : null);

      if (targetCoords) {
        setLocationSource(customCoords ? 'gps' : 'profile');
      }

      const branchParams = { limit: 100, status: 'ACTIVE' };
      if (targetCoords) {
        branchParams.latitude = targetCoords.latitude;
        branchParams.longitude = targetCoords.longitude;
      }

      const branchRes = await getBranches(branchParams).catch(() => ({ data: { data: { items: [] } } }));
      const loadedBranches = branchRes.data?.data?.items || [];
      setBranches(loadedBranches);
      if (loadedBranches.length > 0) {
        setFormData(prev => ({ ...prev, branchId: loadedBranches[0]._id }));
      }
    } catch (err) { 
      console.error(err); 
      toast.error('Failed to load appointments data');
    } finally {
      setLoading(false);
    }
  }, []);

  const handleDetectGPSCentres = async () => {
    setLocating(true);
    try {
      const loc = await detectCurrentLocation();
      toast.info(`Located near ${loc.city || 'your area'}. Sorting donation centres by proximity...`);
      await loadData({ latitude: loc.latitude, longitude: loc.longitude });
      toast.success('Donation centres sorted by distance to your current GPS position!');
    } catch (err) {
      toast.error(err.message || 'Could not access GPS. Using standard centre list.');
    } finally {
      setLocating(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleBook = async (e) => {
    e.preventDefault();
    if (!formData.branchId) {
      toast.error('Please select a donation center');
      return;
    }
    setBookingLoading(true);
    try {
      await createAppointment({
        ...formData,
        appointmentDate: new Date(formData.appointmentDate).toISOString()
      });
      setShowBooking(false);
      toast.success('Appointment booked successfully!');
      loadData();
    } catch (err) { 
      console.error(err); 
      toast.error(err.response?.data?.message || 'Booking failed');
    } finally {
      setBookingLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!cancelId) return;
    try {
      await updateAppointmentStatus(cancelId, 'CANCELLED', 'Donor requested cancellation');
      toast.success('Appointment cancelled');
      setCancelId(null);
      loadData();
    } catch (err) { 
      console.error(err); 
      toast.error('Cancellation failed');
    }
  };

  // Split appointments into upcoming vs past
  const { upcomingAppointments, pastAppointments } = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    
    const upcoming = [];
    const past = [];

    appointments.forEach(apt => {
      const aptTime = new Date(apt.appointmentDate).getTime();
      const isActiveStatus = ['BOOKED', 'CONFIRMED', 'CHECKED_IN'].includes(apt.status);
      
      if (isActiveStatus && aptTime >= startOfToday) {
        upcoming.push(apt);
      } else {
        past.push(apt);
      }
    });

    upcoming.sort((a, b) => new Date(a.appointmentDate) - new Date(b.appointmentDate));
    past.sort((a, b) => new Date(b.appointmentDate) - new Date(a.appointmentDate));

    return { upcomingAppointments: upcoming, pastAppointments: past };
  }, [appointments]);

  const nextAppointment = upcomingAppointments[0] || null;
  const completedCount = useMemo(() => appointments.filter(a => a.status === 'COMPLETED').length, [appointments]);

  const getStatusBadge = (status) => {
    switch (status) {
      case 'CONFIRMED':
        return <Badge variant="teal" className="text-[10px] py-0 px-2">Confirmed</Badge>;
      case 'BOOKED':
        return <Badge variant="navy" className="text-[10px] py-0 px-2">Booked</Badge>;
      case 'CHECKED_IN':
        return <Badge variant="teal" className="text-[10px] py-0 px-2">Checked In</Badge>;
      case 'COMPLETED':
        return <Badge variant="success" className="text-[10px] py-0 px-2">Completed</Badge>;
      case 'CANCELLED':
        return <Badge variant="secondary" className="text-[10px] py-0 px-2">Cancelled</Badge>;
      case 'NO_SHOW':
        return <Badge variant="secondary" className="text-[10px] py-0 px-2">No Show</Badge>;
      default:
        return <Badge variant="secondary" className="text-[10px] py-0 px-2">{status}</Badge>;
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[360px] p-12">
        <LoadingSpinner size="lg" text="Loading appointments..." />
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-[1400px] w-full pb-8">
      {/* 1. Header Hero Card matching Dashboard */}
      <div className="rounded-xl bg-white border border-[#E2E8F0] p-4 sm:p-4.5 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-teal-50 text-[#0D9488] border border-teal-100 flex items-center justify-center shrink-0 shadow-xs">
              <CalendarIcon className="w-6 h-6 text-[#0D9488]" />
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-[#172B4D] tracking-tight">
                  My Appointments
                </h1>
                <Badge variant="teal" className="text-[10px] py-0.5">
                  Scheduled Visits
                </Badge>
              </div>
              <p className="text-xs text-[#64748B] mt-0.5 font-medium">
                Schedule and manage your voluntary whole blood and platelet donation sessions
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2.5 shrink-0">
            <Button 
              onClick={() => setShowBooking(!showBooking)} 
              variant={showBooking ? 'outline' : 'teal'}
              size="sm"
              className="gap-1.5 shadow-xs whitespace-nowrap font-bold text-xs"
            >
              {showBooking ? (
                <><X className="w-3.5 h-3.5" /> Close Booking Panel</>
              ) : (
                <><PlusSquare className="w-3.5 h-3.5" /> Schedule New Appointment</>
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* 2. Four Bento Metric Cards matching Dashboard */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Metric 1: Next Scheduled Slot */}
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Next Slot</span>
            <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#0D9488] flex items-center justify-center">
              <Calendar className="w-3.5 h-3.5 text-[#0D9488]" />
            </div>
          </div>
          <div className="my-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-[#172B4D] tracking-tight truncate">
                {nextAppointment 
                  ? new Date(nextAppointment.appointmentDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                  : 'None Scheduled'}
              </span>
            </div>
            <p className="text-[11px] text-[#0D9488] font-semibold mt-0.5 truncate">
              {nextAppointment?.startTime ? `At ${nextAppointment.startTime}` : 'Ready for next booking'}
            </p>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Centre Location</span>
            <strong className="text-[#142B4A] font-bold truncate max-w-[150px]">
              {nextAppointment?.branchId?.name || nextAppointment?.bloodBankId?.name || 'Local Blood Bank'}
            </strong>
          </div>
        </div>

        {/* Metric 2: Active Bookings */}
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Active Bookings</span>
            <div className="w-7 h-7 rounded-lg bg-blue-50 text-[#142B4A] flex items-center justify-center">
              <CalendarCheck className="w-3.5 h-3.5 text-[#142B4A]" />
            </div>
          </div>
          <div className="my-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold text-[#142B4A] tracking-tight">{upcomingAppointments.length}</span>
              <span className="text-xs font-semibold text-[#64748B]">Active</span>
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">Upcoming reservation(s)</p>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Booking Status</span>
            <strong className={`font-bold ${upcomingAppointments.length > 0 ? 'text-[#0D9488]' : 'text-[#64748B]'}`}>
              {upcomingAppointments.length > 0 ? 'Confirmed in system' : 'No pending visits'}
            </strong>
          </div>
        </div>

        {/* Metric 3: Completed Visits */}
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Completed Visits</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Clock className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="my-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold text-[#172B4D] tracking-tight">{completedCount}</span>
              <span className="text-xs font-semibold text-[#64748B]">Sessions</span>
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">Attended donation sessions</p>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Clinical Verification</span>
            <strong className="text-emerald-600 font-bold">Verified on File</strong>
          </div>
        </div>

        {/* Metric 4: Total Bookings */}
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Total Bookings</span>
            <div className="w-7 h-7 rounded-lg bg-slate-100 text-[#142B4A] flex items-center justify-center">
              <History className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="my-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold text-[#172B4D] tracking-tight">{appointments.length}</span>
              <span className="text-xs font-semibold text-[#64748B]">Total</span>
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">Lifetime slot reservations</p>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Donor Account</span>
            <strong className="text-[#142B4A] font-bold">Registered Donor</strong>
          </div>
        </div>
      </div>

      {/* 3. Booking Form Panel (Crisp & Polished) */}
      {showBooking && (
        <div className="bg-white rounded-xl border border-[#0D9488]/30 p-4 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between pb-3.5 border-b border-[#E2E8F0] mb-5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-teal-50 text-[#0D9488] flex items-center justify-center">
                <PlusSquare className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold text-[#172B4D]">Book Donation Slot</h3>
            </div>
            <button 
              type="button" 
              onClick={() => setShowBooking(false)}
              className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleBook} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
              <div className="md:col-span-2">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="font-bold text-[#172B4D]">
                    Donation Center / Branch *
                  </label>
                  <button
                    type="button"
                    onClick={handleDetectGPSCentres}
                    disabled={locating}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0D9488] hover:text-[#0b7c72] hover:underline cursor-pointer"
                    title="Find centres nearest to your real-time GPS coordinates"
                  >
                    {locating ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Navigation className="w-3 h-3" />
                    )}
                    <span>{locationSource ? 'Re-sort by GPS' : 'Sort by Nearest GPS'}</span>
                  </button>
                </div>
                <Select 
                  required
                  value={formData.branchId} 
                  onChange={e => setFormData({...formData, branchId: e.target.value})}
                  className="rounded-xl border-[#E2E8F0] py-2 text-xs bg-white w-full"
                >
                  <option value="" disabled>Select a donation centre</option>
                  {branches.map(b => (
                    <option key={b._id} value={b._id}>
                      {b.name} {b.city ? `(${b.city})` : ''} {b.distanceKm != null ? `• ${b.distanceKm} km away` : ''}
                    </option>
                  ))}
                </Select>
                {locationSource && (
                  <p className="text-[10px] text-[#0D9488] font-medium mt-1 flex items-center gap-1">
                    <Compass className="w-3 h-3" />
                    <span>Centres sorted by proximity using your {locationSource === 'gps' ? 'current browser GPS' : 'profile location'}</span>
                  </p>
                )}
              </div>

              <div>
                <label className="block font-bold text-[#172B4D] mb-1.5">
                  Appointment Date *
                </label>
                <Input 
                  required 
                  type="date" 
                  min={new Date().toISOString().split('T')[0]}
                  value={formData.appointmentDate} 
                  onChange={e => setFormData({...formData, appointmentDate: e.target.value})} 
                  className="rounded-xl border-[#E2E8F0] py-2 text-xs bg-white w-full"
                />
              </div>

              <div>
                <label className="block font-bold text-[#172B4D] mb-1.5">
                  Time Slot *
                </label>
                <Input 
                  required 
                  type="time" 
                  value={formData.startTime} 
                  onChange={e => setFormData({...formData, startTime: e.target.value})} 
                  className="rounded-xl border-[#E2E8F0] py-2 text-xs bg-white w-full"
                />
              </div>
            </div>

            <div className="pt-4 flex justify-end gap-3 border-t border-[#E2E8F0]">
              <Button 
                type="button" 
                variant="outline" 
                size="sm"
                onClick={() => setShowBooking(false)} 
                className="text-xs h-9 px-4 font-semibold"
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                variant="teal"
                size="sm"
                isLoading={bookingLoading} 
                className="text-xs font-bold h-9 px-5 shadow-xs"
              >
                Confirm Reservation
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* 4. Upcoming Appointments Card */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs">
        <div className="flex items-center justify-between pb-3.5 border-b border-[#E2E8F0] mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-50 text-[#0D9488] flex items-center justify-center">
              <CalendarCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#172B4D]">Upcoming Appointments</h3>
              <p className="text-xs text-[#64748B]">Active slots scheduled for today and future dates</p>
            </div>
          </div>
          <Badge variant={upcomingAppointments.length > 0 ? 'teal' : 'secondary'} className="text-[10px] py-0.5 px-2.5">
            {upcomingAppointments.length} Active
          </Badge>
        </div>

        {upcomingAppointments.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {upcomingAppointments.map((apt) => (
              <div 
                key={apt._id} 
                className="p-4 rounded-xl border border-teal-100 bg-[#F8F9FF] flex flex-col justify-between text-xs shadow-2xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    {getStatusBadge(apt.status)}
                    {apt.appointmentCode && (
                      <span className="font-mono text-[10px] font-bold text-[#142B4A] bg-white border border-[#E2E8F0] px-2 py-0.5 rounded">
                        #{apt.appointmentCode}
                      </span>
                    )}
                  </div>

                  <div className="my-2">
                    <p className="font-bold text-base text-[#172B4D]">
                      {new Date(apt.appointmentDate).toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}
                    </p>
                    <p className="text-[#0D9488] font-semibold flex items-center gap-1 mt-0.5 text-xs">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{apt.startTime || '10:00 AM'} {apt.endTime ? `– ${apt.endTime}` : ''}</span>
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-[#E2E8F0] text-[#64748B] flex items-start gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#0D9488] shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-[#172B4D] block truncate">{apt.branchId?.name || apt.bloodBankId?.name || 'Blood Centre'}</strong>
                      <span className="text-[11px]">{apt.branchId?.city ? `${apt.branchId.city}, ${apt.branchId.state || ''}` : 'Location on file'}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 mt-3 border-t border-[#E2E8F0] flex items-center justify-between text-[11px]">
                  <span className="text-[#64748B]">
                    Type: <strong className="text-[#172B4D]">{apt.appointmentType || 'Whole Blood'}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setCancelId(apt._id)}
                    className="text-red-600 hover:text-red-700 font-bold hover:underline cursor-pointer"
                  >
                    Cancel Slot
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-8 text-center max-w-sm mx-auto">
            <div className="w-12 h-12 rounded-xl bg-slate-50 text-slate-400 border border-slate-200 flex items-center justify-center mx-auto mb-2">
              <Calendar className="w-6 h-6 text-slate-400" />
            </div>
            <p className="text-sm font-bold text-[#172B4D]">No upcoming donation sessions scheduled</p>
            <p className="text-xs text-[#64748B] mt-0.5">Select a convenient center and time slot to book your visit.</p>
            <Button 
              onClick={() => setShowBooking(true)} 
              variant="teal" 
              size="sm" 
              className="mt-4 gap-1.5 text-xs shadow-xs"
            >
              <PlusSquare className="w-3.5 h-3.5" /> Schedule Your Slot
            </Button>
          </div>
        )}
      </div>

      {/* 5. Past Appointment History */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-xs overflow-hidden">
        <div className="p-3.5 border-b border-[#E2E8F0] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#142B4A]" />
            <h3 className="text-base font-bold text-[#172B4D]">Past Appointment History</h3>
          </div>
          <span className="text-[11px] font-semibold text-[#64748B] bg-slate-100 px-2.5 py-0.5 rounded border border-slate-200">
            {pastAppointments.length} Records
          </span>
        </div>

        {pastAppointments.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-[#64748B] font-bold uppercase tracking-wider bg-slate-50/50">
                  <th className="py-3 px-4">Slot Code</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Center</th>
                  <th className="py-3 px-4">Time</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {pastAppointments.map((apt) => (
                  <tr key={apt._id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-[#142B4A]">
                      {apt.appointmentCode ? `#${apt.appointmentCode}` : '—'}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#172B4D]">
                      {new Date(apt.appointmentDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="py-3 px-4 text-[#64748B]">
                      {apt.branchId?.name || apt.bloodBankId?.name || 'Blood Centre'}
                    </td>
                    <td className="py-3 px-4 text-[#64748B]">
                      {apt.startTime || '—'}
                    </td>
                    <td className="py-3 px-4">
                      <span className="text-[11px] text-[#172B4D] font-medium">
                        {apt.appointmentType || 'Whole Blood'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {getStatusBadge(apt.status)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-8 text-center text-xs text-[#64748B]">
            No past appointment records on file.
          </div>
        )}
      </div>

      {/* 6. Preparation Checklist (Compact Clinical 4-Column Grid) */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs">
        <div className="flex items-center gap-2 mb-3 text-[#142B4A]">
          <Info className="w-4 h-4 text-[#0D9488]" />
          <h4 className="text-base font-bold text-[#172B4D]">Pre-Donation Safety Checklist</h4>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs text-[#64748B]">
          <div className="bg-[#F8F9FF] p-3.5 rounded-xl border border-[#E2E8F0]">
            <strong className="text-[#172B4D] block mb-1">7-8 Hours Rest</strong>
            Sleep adequately prior to donation.
          </div>
          <div className="bg-[#F8F9FF] p-3.5 rounded-xl border border-[#E2E8F0]">
            <strong className="text-[#172B4D] block mb-1">Hydration</strong>
            Drink 500 mL water before procedure.
          </div>
          <div className="bg-[#F8F9FF] p-3.5 rounded-xl border border-[#E2E8F0]">
            <strong className="text-[#172B4D] block mb-1">Nutritious Meal</strong>
            Eat a healthy meal 2-3h beforehand.
          </div>
          <div className="bg-[#F8F9FF] p-3.5 rounded-xl border border-[#E2E8F0]">
            <strong className="text-[#172B4D] block mb-1">Valid Photo ID</strong>
            Carry government ID & donor code.
          </div>
        </div>
      </div>

      {/* Cancellation Confirmation Dialog */}
      <ConfirmDialog 
        isOpen={!!cancelId}
        onClose={() => setCancelId(null)}
        onConfirm={handleCancel}
        title="Cancel Appointment"
        description="Are you sure you want to cancel this appointment reservation? The slot will be released back to the centre for other voluntary donors."
        confirmText="Yes, Cancel Booking"
        cancelText="Keep Booking"
      />
    </div>
  );
};

export default Appointments;
