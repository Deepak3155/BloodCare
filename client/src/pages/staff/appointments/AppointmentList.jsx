import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { listAppointments, updateAppointmentStatus } from '../../../features/appointments/services/appointmentApi';
import { createScreening } from '../../../features/screening/services/screeningApi';
import { Card, CardContent } from '../../../components/ui/Card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../components/ui/Table';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { 
  Users, Search, Calendar as CalendarIcon, CheckCircle2, 
  PlayCircle, Clock, Check, Droplet, RefreshCw
} from 'lucide-react';
import { toast } from '../../../components/ui/Toast';

const STATUS_FILTERS = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'BOOKED', label: 'Booked' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'CHECKED_IN', label: 'Checked In' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

const AppointmentList = () => {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const loadAppointments = useCallback(async () => {
    try {
      setLoading(true);
      const res = await listAppointments({ limit: 100, sort: 'startTime' });
      setAppointments(res.data.data.items || res.data.data || []);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load appointments');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  const handleAction = async (id, action) => {
    setActionLoading(id);
    try {
      if (action === 'CHECK_IN') {
        await updateAppointmentStatus(id, 'CHECKED_IN');
        toast.success('Donor checked in successfully');
      } else if (action === 'SCREENING') {
        await createScreening({ appointmentId: id });
        toast.success('Screening started. Move donor to clinical screening room.');
      } else {
        await updateAppointmentStatus(id, action);
        toast.success(`Appointment status updated to ${action}`);
      }
      loadAppointments();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Action failed');
    } finally {
      setActionLoading(null);
    }
  };

  const filteredAppointments = useMemo(() => {
    return appointments.filter((apt) => {
      const donorFirst = apt.donorId?.userId?.firstName || '';
      const donorLast = apt.donorId?.userId?.lastName || '';
      const donorName = `${donorFirst} ${donorLast}`.toLowerCase();
      const code = (apt.appointmentCode || '').toLowerCase();
      const donorCode = (apt.donorId?.donorCode || '').toLowerCase();
      const query = searchTerm.trim().toLowerCase();

      const matchesSearch = !query || donorName.includes(query) || code.includes(query) || donorCode.includes(query);
      const matchesStatus = statusFilter === 'ALL' || apt.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [appointments, searchTerm, statusFilter]);

  const counts = useMemo(() => {
    return {
      total: appointments.length,
      confirmed: appointments.filter((a) => a.status === 'CONFIRMED' || a.status === 'BOOKED').length,
      checkedIn: appointments.filter((a) => a.status === 'CHECKED_IN').length,
      completed: appointments.filter((a) => a.status === 'COMPLETED').length,
    };
  }, [appointments]);

  const getStatusBadge = (status) => {
    switch (status) {
      case 'BOOKED':
      case 'CONFIRMED':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200">
            {status}
          </span>
        );
      case 'CHECKED_IN':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            CHECKED IN
          </span>
        );
      case 'COMPLETED':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            COMPLETED
          </span>
        );
      case 'CANCELLED':
      case 'NO_SHOW':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            {status}
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-50 text-slate-700 border border-slate-200">
            {status}
          </span>
        );
    }
  };

  const maskPhone = (phone) => {
    if (!phone) return null;
    const clean = phone.replace(/\s+/g, '');
    if (clean.length < 6) return '••••';
    return `${clean.slice(0, 3)}•••${clean.slice(-3)}`;
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#142B4A] tracking-tight">Appointments & Intake</h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage donor check-ins, scheduled queues, and screening handoffs
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={loadAppointments}
            disabled={loading}
            className="rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs flex items-center">
          <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center mr-3 shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Scheduled</p>
            <p className="text-xl font-bold text-[#142B4A] mt-0.5">{counts.total}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs flex items-center">
          <div className="w-10 h-10 rounded-lg bg-sky-50 text-sky-700 flex items-center justify-center mr-3 shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Pending Arrival</p>
            <p className="text-xl font-bold text-[#142B4A] mt-0.5">{counts.confirmed}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs flex items-center">
          <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center mr-3 shrink-0">
            <PlayCircle className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Checked In</p>
            <p className="text-xl font-bold text-[#142B4A] mt-0.5">{counts.checkedIn}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs flex items-center">
          <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center mr-3 shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Completed</p>
            <p className="text-xl font-bold text-[#142B4A] mt-0.5">{counts.completed}</p>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search donor name, DIN, or code..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488] transition-all"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <span className="text-xs font-medium text-slate-500 shrink-0">Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
          >
            {STATUS_FILTERS.map((f) => (
              <option key={f.value} value={f.value}>{f.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Table Card */}
      <Card className="border border-slate-200/80 shadow-xs overflow-hidden">
        <CardContent className="p-0">
          {loading ? (
            <div className="flex flex-col items-center justify-center h-64 space-y-3">
              <div className="w-8 h-8 border-3 border-[#0D9488]/20 border-t-[#0D9488] rounded-full animate-spin" />
              <p className="text-sm text-slate-500 font-medium">Loading appointments...</p>
            </div>
          ) : filteredAppointments.length === 0 ? (
            <div className="p-12">
              <EmptyState
                icon={CalendarIcon}
                title={searchTerm || statusFilter !== 'ALL' ? 'No appointments match your filters' : 'No appointments found'}
                description={
                  searchTerm || statusFilter !== 'ALL'
                    ? 'Try adjusting your search criteria or clear the filters.'
                    : 'There are no active appointments registered in the intake queue.'
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="min-w-[840px]">
                <TableHeader>
                  <TableRow className="bg-slate-50/70 border-b border-slate-200/80">
                    <TableHead className="font-semibold text-slate-700">Time</TableHead>
                    <TableHead className="font-semibold text-slate-700">Donor Information</TableHead>
                    <TableHead className="font-semibold text-slate-700">Blood Group</TableHead>
                    <TableHead className="font-semibold text-slate-700">Donation Type</TableHead>
                    <TableHead className="font-semibold text-slate-700">Status</TableHead>
                    <TableHead className="font-semibold text-slate-700 text-right">Intake Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredAppointments.map((apt) => {
                    const bloodGroup = apt.donorId?.bloodGroup;
                    const rh = apt.donorId?.rhFactor === 'NEGATIVE' ? '-' : '+';
                    const displayGroup = bloodGroup ? `${bloodGroup.replace(/_/g, '')} ${rh}` : 'Pending';

                    return (
                      <TableRow key={apt._id} className="hover:bg-slate-50/50 border-b border-slate-100 transition-colors">
                        <TableCell className="font-medium text-slate-900 whitespace-nowrap">
                          <div className="flex items-center text-sm">
                            <Clock className="w-4 h-4 text-slate-400 mr-2 shrink-0" />
                            {apt.startTime ||
                              new Date(apt.appointmentDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </TableCell>

                        <TableCell>
                          <div className="font-semibold text-slate-900 text-sm">
                            {apt.donorId?.userId?.firstName} {apt.donorId?.userId?.lastName}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                            <span className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-600">
                              {apt.appointmentCode}
                            </span>
                            {apt.donorId?.userId?.phone && (
                              <span className="text-slate-400">
                                {maskPhone(apt.donorId?.userId?.phone)}
                              </span>
                            )}
                          </div>
                        </TableCell>

                        <TableCell>
                          {bloodGroup ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                              <Droplet className="w-3 h-3 mr-1 fill-rose-500 text-rose-500" />
                              {displayGroup}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">Unrecorded</span>
                          )}
                        </TableCell>

                        <TableCell>
                          <span className="text-sm text-slate-700 font-medium">
                            {apt.appointmentType || 'Whole Blood'}
                          </span>
                        </TableCell>

                        <TableCell>{getStatusBadge(apt.status)}</TableCell>

                        <TableCell className="text-right">
                          {apt.status === 'BOOKED' && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="rounded-lg border-slate-200 text-slate-700 hover:bg-slate-50"
                              isLoading={actionLoading === apt._id}
                              onClick={() => handleAction(apt._id, 'CONFIRMED')}
                            >
                              <Check className="w-3.5 h-3.5 mr-1 text-[#0D9488]" />
                              Confirm
                            </Button>
                          )}

                          {apt.status === 'CONFIRMED' && (
                            <Button
                              size="sm"
                              className="rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white shadow-xs"
                              isLoading={actionLoading === apt._id}
                              onClick={() => handleAction(apt._id, 'CHECK_IN')}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                              Check In
                            </Button>
                          )}

                          {apt.status === 'CHECKED_IN' && (
                            <Button
                              size="sm"
                              className="rounded-lg bg-[#142B4A] hover:bg-[#1E3A5F] text-white shadow-xs"
                              isLoading={actionLoading === apt._id}
                              onClick={() => handleAction(apt._id, 'SCREENING')}
                            >
                              <PlayCircle className="w-3.5 h-3.5 mr-1" />
                              Start Screening
                            </Button>
                          )}

                          {apt.status === 'COMPLETED' && (
                            <span className="text-xs font-medium text-emerald-600 flex items-center justify-end">
                              <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Ready / Done
                            </span>
                          )}

                          {apt.status === 'CANCELLED' && (
                            <span className="text-xs font-medium text-slate-400">Cancelled</span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AppointmentList;
