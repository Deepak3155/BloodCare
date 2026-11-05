import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { getMyAppointments } from '../../features/donor/services/donorApi';
import { createAppointment, updateAppointmentStatus } from '../../features/appointments/services/appointmentApi';
import { getBranches } from '../../features/branches/services/branchApi';
import { 
  Calendar as CalendarIcon, 
  Clock, 
  MapPin, 
  X, 
  PlusSquare, 
  CalendarCheck, 
  History, 
  Info 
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
  
  const [formData, setFormData] = useState(() => ({
    branchId: '',
    appointmentDate: new Date(Date.now() + 86400000).toISOString().split('T')[0], // Tomorrow
    startTime: '10:00',
    appointmentType: 'WHOLE_BLOOD'
  }));

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [aptRes, branchRes] = await Promise.all([
        getMyAppointments().catch(() => ({ data: { data: { appointments: [] } } })),
        getBranches({ limit: 100 }).catch(() => ({ data: { data: { items: [] } } }))
      ]);
      setAppointments(aptRes.data?.data?.appointments || []);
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
      <div className="flex flex-col items-center justify-center min-h-[300px] p-8">
        <LoadingSpinner size="lg" text="Loading appointments..." />
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-12 max-w-5xl mx-auto">
      {/* 1. Header Banner */}
      <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#0D9488] flex items-center justify-center shrink-0 border border-teal-100">
            <CalendarIcon className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-[#172B4D] tracking-tight">
              My Appointments
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Schedule and manage your voluntary whole blood and platelet donation sessions
            </p>
          </div>
        </div>
        
        <Button 
          onClick={() => setShowBooking(!showBooking)} 
          variant={showBooking ? 'outline' : 'teal'}
          size="sm"
          className="font-bold gap-1.5 text-xs h-9"
        >
          {showBooking ? (
            <><X className="w-4 h-4" /> Close Booking Panel</>
          ) : (
            <><PlusSquare className="w-4 h-4" /> Schedule New Appointment</>
          )}
        </Button>
      </div>

      {/* 2. Simplified Summary Bento Metrics (Clean, Non-Bulky) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        {/* Next Slot */}
        <div className="bg-white p-3.5 rounded-2xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">Next Slot</span>
          <div className="my-1.5">
            <span className="text-sm font-bold text-[#172B4D] block truncate">
              {nextAppointment 
                ? new Date(nextAppointment.appointmentDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                : 'None Scheduled'}
            </span>
            <span className="text-[11px] text-[#0D9488] font-medium block truncate">
              {nextAppointment?.startTime ? `At ${nextAppointment.startTime}` : 'Ready for next booking'}
            </span>
          </div>
          <span className="text-[10px] text-[#64748B] truncate">
            {nextAppointment?.branchId?.name || nextAppointment?.bloodBankId?.name || 'Local Blood Bank'}
          </span>
        </div>

        {/* Active Bookings */}
        <div className="bg-white p-3.5 rounded-2xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">Active Bookings</span>
          <div className="my-1.5">
            <span className="text-xl font-bold text-[#172B4D] block">{upcomingAppointments.length}</span>
            <span className="text-[11px] text-[#64748B] block">Upcoming reservation(s)</span>
          </div>
          <span className={`text-[10px] font-semibold ${upcomingAppointments.length > 0 ? 'text-[#0D9488]' : 'text-[#64748B]'}`}>
            {upcomingAppointments.length > 0 ? 'Confirmed in system' : 'No pending visits'}
          </span>
        </div>

        {/* Completed Visits */}
        <div className="bg-white p-3.5 rounded-2xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">Completed Visits</span>
          <div className="my-1.5">
            <span className="text-xl font-bold text-[#172B4D] block">{completedCount}</span>
            <span className="text-[11px] text-[#64748B] block">Attended sessions</span>
          </div>
          <span className="text-[10px] text-[#0D9488] font-semibold">Verified clinical history</span>
        </div>

        {/* Lifetime Appointments */}
        <div className="bg-white p-3.5 rounded-2xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">Total Bookings</span>
          <div className="my-1.5">
            <span className="text-xl font-bold text-[#172B4D] block">{appointments.length}</span>
            <span className="text-[11px] text-[#64748B] block">Lifetime reservations</span>
          </div>
          <span className="text-[10px] text-[#142B4A] font-semibold">Registered Donor</span>
        </div>
      </div>

      {/* 3. Booking Form Panel (Crisp & Compact) */}
      {showBooking && (
        <div className="bg-white rounded-2xl border border-teal-200 p-5 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0] mb-4">
            <div className="flex items-center gap-2">
              <PlusSquare className="w-4 h-4 text-[#0D9488]" />
              <h3 className="text-sm font-bold text-[#172B4D]">Book Donation Slot</h3>
            </div>
            <button 
              type="button" 
              onClick={() => setShowBooking(false)}
              className="text-slate-400 hover:text-slate-600 p-1"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleBook} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
              <div className="md:col-span-2">
                <label className="block font-bold text-[#172B4D] mb-1">
                  Donation Center / Branch *
                </label>
                <Select 
                  required
                  value={formData.branchId} 
                  onChange={e => setFormData({...formData, branchId: e.target.value})}
                  className="rounded-xl border-[#E2E8F0] py-2 text-xs bg-white"
                >
                  <option value="" disabled>Select a donation centre</option>
                  {branches.map(b => (
                    <option key={b._id} value={b._id}>
                      {b.name} {b.city ? `(${b.city})` : ''}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <label className="block font-bold text-[#172B4D] mb-1">
                  Appointment Date *
                </label>
                <Input 
                  required 
                  type="date" 
                  min={new Date().toISOString().split('T')[0]}
                  value={formData.appointmentDate} 
                  onChange={e => setFormData({...formData, appointmentDate: e.target.value})} 
                  className="rounded-xl border-[#E2E8F0] py-2 text-xs bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-[#172B4D] mb-1">
                  Time Slot *
                </label>
                <Input 
                  required 
                  type="time" 
                  value={formData.startTime} 
                  onChange={e => setFormData({...formData, startTime: e.target.value})} 
                  className="rounded-xl border-[#E2E8F0] py-2 text-xs bg-white"
                />
              </div>
            </div>

            <div className="pt-3 flex justify-end gap-2.5 border-t border-[#E2E8F0]">
              <Button 
                type="button" 
                variant="outline" 
                size="sm"
                onClick={() => setShowBooking(false)} 
                className="text-xs h-8.5 px-4"
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                variant="teal"
                size="sm"
                isLoading={bookingLoading} 
                className="text-xs font-bold h-8.5 px-5 shadow-xs"
              >
                Confirm Reservation
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* 4. PRIORITIZED: Upcoming Appointments */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-xs">
        <div className="flex items-center justify-between pb-3.5 border-b border-[#E2E8F0] mb-4">
          <div className="flex items-center gap-2">
            <CalendarCheck className="w-4 h-4 text-[#0D9488]" />
            <h3 className="text-sm font-bold text-[#172B4D]">Upcoming Appointments</h3>
          </div>
          <Badge variant={upcomingAppointments.length > 0 ? 'teal' : 'secondary'} className="text-[10px] py-0 px-2">
            {upcomingAppointments.length} Active
          </Badge>
        </div>

        {upcomingAppointments.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {upcomingAppointments.map((apt) => (
              <div 
                key={apt._id} 
                className="p-4 rounded-xl border border-teal-100 bg-[#F8F9FF] flex flex-col justify-between text-xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    {getStatusBadge(apt.status)}
                    {apt.appointmentCode && (
                      <span className="font-mono text-[10px] font-bold text-[#142B4A] bg-white border border-[#E2E8F0] px-1.5 py-0.5 rounded">
                        #{apt.appointmentCode}
                      </span>
                    )}
                  </div>

                  <div className="mb-2">
                    <p className="font-bold text-sm text-[#172B4D]">
                      {new Date(apt.appointmentDate).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                    </p>
                    <p className="text-[#0D9488] font-semibold flex items-center gap-1 mt-0.5">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{apt.startTime || '10:00 AM'} {apt.endTime ? `– ${apt.endTime}` : ''}</span>
                    </p>
                  </div>

                  <div className="pt-2 border-t border-[#E2E8F0] text-[#64748B] flex items-start gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#0D9488] shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-[#172B4D] block truncate">{apt.branchId?.name || apt.bloodBankId?.name || 'Blood Centre'}</strong>
                      <span>{apt.branchId?.city ? `${apt.branchId.city}, ${apt.branchId.state || ''}` : 'Location on file'}</span>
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
                    className="text-red-600 hover:text-red-700 font-semibold hover:underline"
                  >
                    Cancel Slot
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-6 text-center max-w-sm mx-auto">
            <p className="text-xs text-[#64748B]">No upcoming donation sessions scheduled.</p>
            <Button 
              onClick={() => setShowBooking(true)} 
              variant="teal" 
              size="sm" 
              className="mt-3 gap-1.5 text-xs h-8"
            >
              <PlusSquare className="w-3.5 h-3.5" /> Schedule Your Slot
            </Button>
          </div>
        )}
      </div>

      {/* 5. Past Appointment History */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs overflow-hidden">
        <div className="p-4 border-b border-[#E2E8F0] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#142B4A]" />
            <h3 className="text-sm font-bold text-[#172B4D]">Past Appointment History</h3>
          </div>
          <span className="text-[11px] font-semibold text-[#64748B] bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
            {pastAppointments.length} Records
          </span>
        </div>

        {pastAppointments.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-[#64748B] font-bold uppercase tracking-wider bg-slate-50/50">
                  <th className="py-2.5 px-4">Slot Code</th>
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4">Center</th>
                  <th className="py-2.5 px-4">Time</th>
                  <th className="py-2.5 px-4">Type</th>
                  <th className="py-2.5 px-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {pastAppointments.map((apt) => (
                  <tr key={apt._id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-4 font-mono font-bold text-[#142B4A]">
                      {apt.appointmentCode ? `#${apt.appointmentCode}` : '—'}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-[#172B4D]">
                      {new Date(apt.appointmentDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </td>
                    <td className="py-2.5 px-4 text-[#64748B]">
                      {apt.branchId?.name || apt.bloodBankId?.name || 'Blood Centre'}
                    </td>
                    <td className="py-2.5 px-4 text-[#64748B]">
                      {apt.startTime || '—'}
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="text-[11px] text-[#172B4D]">
                        {apt.appointmentType || 'Whole Blood'}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      {getStatusBadge(apt.status)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-6 text-center text-xs text-[#64748B]">
            No past appointment records on file.
          </div>
        )}
      </div>

      {/* 6. Preparation Checklist (Compact Clinical 4-Column Grid) */}
      <div className="bg-[#F8F9FF] rounded-2xl border border-[#E2E8F0] p-4 text-xs">
        <div className="flex items-center gap-1.5 mb-2.5 text-[#142B4A]">
          <Info className="w-3.5 h-3.5 text-[#0D9488]" />
          <h4 className="font-bold text-[#172B4D]">Pre-Donation Safety Checklist</h4>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 text-[#64748B]">
          <div className="bg-white p-2.5 rounded-xl border border-[#E2E8F0]">
            <strong className="text-[#172B4D] block mb-0.5">7-8 Hours Rest</strong>
            Sleep adequately prior to donation.
          </div>
          <div className="bg-white p-2.5 rounded-xl border border-[#E2E8F0]">
            <strong className="text-[#172B4D] block mb-0.5">Hydration</strong>
            Drink 500 mL water before procedure.
          </div>
          <div className="bg-white p-2.5 rounded-xl border border-[#E2E8F0]">
            <strong className="text-[#172B4D] block mb-0.5">Nutritious Meal</strong>
            Eat a healthy meal 2-3h beforehand.
          </div>
          <div className="bg-white p-2.5 rounded-xl border border-[#E2E8F0]">
            <strong className="text-[#172B4D] block mb-0.5">Valid Photo ID</strong>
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