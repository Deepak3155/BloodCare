import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { 
  getMyDonations, 
  getMyStats, 
  getMyCertificates 
} from '../../features/donor/services/donorApi';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/Table';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Select } from '../../components/ui/Select';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { toast } from '../../components/ui/Toast';
import { 
  Droplet, 
  Calendar, 
  CalendarCheck, 
  MapPin, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  Award, 
  HeartPulse, 
  ArrowRight, 
  ChevronDown, 
  ChevronUp, 
  ShieldCheck, 
  FileText,
  RotateCcw
} from 'lucide-react';

const FORMAT_DONATION_TYPE = {
  'WHOLE_BLOOD': 'Whole Blood',
  'PLATELETS': 'Platelets Apheresis',
  'PLASMA': 'Plasma Apheresis',
  'RED_CELLS': 'Double Red Cells',
  'AUTOLOGOUS': 'Autologous Donation'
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

const Donations = () => {
  const [donations, setDonations] = useState([]);
  const [stats, setStats] = useState(null);
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);

  // Filters state
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [yearFilter, setYearFilter] = useState('ALL');

  const currentYear = useMemo(() => new Date().getFullYear(), []);

  const loadDonationHistory = useCallback(async () => {
    try {
      setLoading(true);

      const safeInvoke = (apiCall) => apiCall().catch((err) => {
        console.warn('Donations API fetch note:', err.message);
        return null;
      });

      const [donationsRes, statsRes, certsRes] = await Promise.all([
        safeInvoke(getMyDonations),
        safeInvoke(getMyStats),
        safeInvoke(getMyCertificates)
      ]);

      if (donationsRes?.data?.data?.donations) {
        setDonations(donationsRes.data.data.donations);
      }

      if (statsRes?.data?.data?.stats) {
        setStats(statsRes.data.data.stats);
      }

      if (certsRes?.data?.data?.certificates) {
        setCertificates(certsRes.data.data.certificates);
      }
    } catch (err) {
      console.error('Failed to load donations:', err);
      toast.error('Unable to retrieve donation history');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDonationHistory();
  }, [loadDonationHistory]);

  // Status badge styling helper
  const getStatusBadge = (status) => {
    switch (status) {
      case 'COLLECTED':
      case 'COMPLETED':
      case 'TESTED_SAFE':
        return (
          <Badge variant="success" className="text-[10px] gap-1 py-0.5">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> COMPLETED
          </Badge>
        );
      case 'SCHEDULED':
      case 'IN_PROGRESS':
      case 'TESTING':
      case 'QUARANTINED':
        return (
          <Badge variant="teal" className="text-[10px] gap-1 py-0.5">
            <Clock className="w-3 h-3 text-[#0D9488]" /> PROCESSING
          </Badge>
        );
      case 'CANCELLED':
      case 'FAILED':
      case 'REJECTED':
      case 'DISCARDED':
      case 'UNSAFE':
        return (
          <Badge variant="danger" className="text-[10px] gap-1 py-0.5">
            <AlertCircle className="w-3 h-3 text-[#F06464]" /> {status}
          </Badge>
        );
      default:
        return (
          <Badge variant="secondary" className="text-[10px] py-0.5">
            {status || 'RECORDED'}
          </Badge>
        );
    }
  };

  // Compute 4 Summary Cards based strictly on genuine authenticated data
  const summaryMetrics = useMemo(() => {
    const completedList = donations.filter((d) => 
      ['COLLECTED', 'COMPLETED', 'TESTED_SAFE'].includes(d.collectionStatus)
    );

    const completedTotal = stats?.completedDonations ?? stats?.totalDonations ?? completedList.length;

    const completedThisYear = donations.filter((d) => {
      const isCompleted = ['COLLECTED', 'COMPLETED', 'TESTED_SAFE'].includes(d.collectionStatus);
      if (!isCompleted) return false;
      const dateVal = d.donationDate || d.createdAt;
      return dateVal && new Date(dateVal).getFullYear() === currentYear;
    }).length;

    // Most recent completed donation
    let lastDate = stats?.lastDonationDate || null;
    if (!lastDate && completedList.length > 0) {
      lastDate = completedList[0].donationDate || completedList[0].createdAt;
    }

    const certsCount = stats?.certificatesCount ?? certificates.length;

    return {
      completedTotal,
      completedThisYear,
      lastDate: lastDate ? new Date(lastDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'None on record',
      certsCount
    };
  }, [donations, stats, certificates, currentYear]);

  // Filtered donation list
  const filteredDonations = useMemo(() => {
    return donations.filter((d) => {
      // Status filter
      if (statusFilter === 'COMPLETED') {
        if (!['COLLECTED', 'COMPLETED', 'TESTED_SAFE'].includes(d.collectionStatus)) return false;
      } else if (statusFilter === 'PROCESSING') {
        if (!['SCHEDULED', 'IN_PROGRESS', 'TESTING', 'QUARANTINED'].includes(d.collectionStatus)) return false;
      } else if (statusFilter === 'CANCELLED') {
        if (!['CANCELLED', 'FAILED', 'REJECTED', 'DISCARDED'].includes(d.collectionStatus)) return false;
      }

      // Component type filter
      if (typeFilter !== 'ALL' && d.donationType !== typeFilter) {
        return false;
      }

      // Year filter
      if (yearFilter !== 'ALL') {
        const itemYear = new Date(d.donationDate || d.createdAt).getFullYear();
        if (itemYear.toString() !== yearFilter) return false;
      }

      return true;
    });
  }, [donations, statusFilter, typeFilter, yearFilter]);

  // Extract unique donation years for the filter dropdown
  const availableYears = useMemo(() => {
    const years = new Set();
    donations.forEach((d) => {
      const y = new Date(d.donationDate || d.createdAt).getFullYear();
      if (!isNaN(y)) years.add(y);
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [donations]);

  const toggleExpand = (id) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  const resetFilters = () => {
    setStatusFilter('ALL');
    setTypeFilter('ALL');
    setYearFilter('ALL');
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[360px] p-12">
        <LoadingSpinner size="lg" text="Loading verified donation records..." />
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
              <Droplet className="w-6 h-6 fill-[#F06464]" />
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-[#172B4D] tracking-tight">
                  My Donation History
                </h1>
                <Badge variant="teal" className="text-[10px] py-0.5">
                  Official Medical Log
                </Badge>
              </div>
              <p className="text-xs text-[#64748B] mt-0.5 font-medium">
                Verified records of your whole blood and apheresis contributions across accredited blood centres
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link to="/donor/appointments">
              <Button variant="teal" size="sm" className="gap-1.5 shadow-xs whitespace-nowrap text-xs">
                <Calendar className="w-3.5 h-3.5" /> Book Next Donation
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* 2. Four Bento Metric Cards matching Dashboard */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Card 1: Total Completed */}
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Total Completed</span>
            <div className="w-7 h-7 rounded-lg bg-red-50 text-[#F06464] flex items-center justify-center">
              <Droplet className="w-3.5 h-3.5 fill-[#F06464]" />
            </div>
          </div>
          <div className="my-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold text-[#172B4D] tracking-tight">{summaryMetrics.completedTotal}</span>
              <span className="text-xs font-semibold text-[#64748B]">Units</span>
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">Verified lifetime contributions</p>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Activity Status</span>
            <strong className="text-[#142B4A] font-bold">{summaryMetrics.completedTotal > 0 ? 'Active Donor' : 'Ready to Start'}</strong>
          </div>
        </div>

        {/* Card 2: Completed This Year */}
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">This Year ({currentYear})</span>
            <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#0D9488] flex items-center justify-center">
              <CalendarCheck className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="my-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold text-[#0D9488] tracking-tight">{summaryMetrics.completedThisYear}</span>
              <span className="text-xs font-semibold text-[#64748B]">Visits</span>
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">Annual active contributions</p>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Current Year</span>
            <strong className="text-[#0D9488] font-bold">{summaryMetrics.completedThisYear} Completed</strong>
          </div>
        </div>

        {/* Card 3: Most Recent Completed */}
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Recent Visit</span>
            <div className="w-7 h-7 rounded-lg bg-blue-50 text-[#142B4A] flex items-center justify-center">
              <Clock className="w-3.5 h-3.5 text-[#142B4A]" />
            </div>
          </div>
          <div className="my-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-[#172B4D] tracking-tight truncate">{summaryMetrics.lastDate}</span>
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">Last clinical collection</p>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Collection Record</span>
            <strong className="text-[#142B4A] font-bold">Verified on File</strong>
          </div>
        </div>

        {/* Card 4: Certificates Issued */}
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Certificates</span>
            <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Award className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="my-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold text-amber-600 tracking-tight">{summaryMetrics.certsCount}</span>
              <span className="text-xs font-semibold text-[#64748B]">Awards</span>
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">Official appreciation awards</p>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Recognition Vault</span>
            <Link to="/donor/certificates" className="text-[#0D9488] font-bold hover:underline">View Vault</Link>
          </div>
        </div>
      </div>

      {/* 3. Main Content: History Table or Polished Empty State */}
      {donations.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-10 text-center shadow-xs">
          <div className="w-14 h-14 rounded-2xl bg-red-50 text-[#F06464] border border-red-100 flex items-center justify-center mx-auto mb-3 shadow-xs">
            <Droplet className="w-7 h-7 fill-[#F06464]" />
          </div>
          <h2 className="text-lg font-bold text-[#172B4D]">Your donation journey starts here</h2>
          <p className="text-xs sm:text-sm text-[#64748B] max-w-md mx-auto mt-1 leading-relaxed font-medium">
            Your completed blood donations will appear here. Book an appointment to take your first step.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link to="/donor/appointments">
              <Button variant="teal" size="md" className="gap-2 text-xs font-bold shadow-xs">
                <Calendar className="w-4 h-4" /> Book an Appointment
              </Button>
            </Link>
            <Link to="/donor">
              <Button variant="outline" size="md" className="gap-2 text-xs font-semibold">
                View Donor Eligibility
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs overflow-hidden">
          {/* Filters Bar */}
          <div className="p-4 border-b border-[#E2E8F0] bg-slate-50/50 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">Filter History:</span>
              <span className="text-xs font-bold text-[#172B4D] bg-white px-2.5 py-1 rounded-md border border-[#E2E8F0]">
                Showing {filteredDonations.length} of {donations.length} records
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Status Filter */}
              <Select 
                value={statusFilter} 
                onChange={(e) => setStatusFilter(e.target.value)}
                className="text-xs h-9 py-1 px-3 bg-white"
              >
                <option value="ALL">All Statuses</option>
                <option value="COMPLETED">Completed Visits</option>
                <option value="PROCESSING">In Processing</option>
                <option value="CANCELLED">Deferred / Cancelled</option>
              </Select>

              {/* Type Filter */}
              <Select 
                value={typeFilter} 
                onChange={(e) => setTypeFilter(e.target.value)}
                className="text-xs h-9 py-1 px-3 bg-white"
              >
                <option value="ALL">All Components</option>
                <option value="WHOLE_BLOOD">Whole Blood</option>
                <option value="PLATELETS">Platelets</option>
                <option value="PLASMA">Plasma</option>
                <option value="RED_CELLS">Double Red Cells</option>
              </Select>

              {/* Year Filter */}
              {availableYears.length > 0 && (
                <Select 
                  value={yearFilter} 
                  onChange={(e) => setYearFilter(e.target.value)}
                  className="text-xs h-9 py-1 px-3 bg-white"
                >
                  <option value="ALL">All Time</option>
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr.toString()}>{yr}</option>
                  ))}
                </Select>
              )}

              {(statusFilter !== 'ALL' || typeFilter !== 'ALL' || yearFilter !== 'ALL') && (
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={resetFilters}
                  className="h-9 px-2 text-xs text-[#F06464] hover:bg-red-50 gap-1 font-semibold"
                >
                  <RotateCcw className="w-3 h-3" /> Reset
                </Button>
              )}
            </div>
          </div>

          {/* Table Container */}
          {filteredDonations.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-xs text-[#64748B]">No donation records match the selected filter criteria.</p>
              <Button variant="outline" size="sm" onClick={resetFilters} className="mt-3 text-xs">
                Clear Filters
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="min-w-[760px] text-xs">
                <TableHeader>
                  <TableRow className="border-b border-[#E2E8F0] text-[#64748B] font-bold uppercase tracking-wider bg-slate-50/50">
                    <TableHead className="py-3 px-4">Donation Ref & Type</TableHead>
                    <TableHead className="py-3 px-4">Blood Centre / Location</TableHead>
                    <TableHead className="py-3 px-4">Date & Volume</TableHead>
                    <TableHead className="py-3 px-4">ABO/Rh</TableHead>
                    <TableHead className="py-3 px-4">Status</TableHead>
                    <TableHead className="py-3 px-4 text-right">Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-[#E2E8F0]">
                  {filteredDonations.map((d) => {
                    const isExpanded = expandedId === (d._id || d.donationCode);
                    const formattedDate = d.donationDate 
                      ? new Date(d.donationDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                      : d.createdAt 
                        ? new Date(d.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                        : '—';
                    
                    const bloodBankName = d.bloodBankId?.name || 'Accredited Blood Centre';
                    const branchName = d.branchId?.name ? `(${d.branchId.name})` : '';
                    const branchCity = d.branchId?.city ? `, ${d.branchId.city}` : '';
                    const volumeStr = d.collectionVolume ? `${d.collectionVolume} ${d.collectionUnit || 'ml'}` : '350 ml (Standard)';
                    const typeLabel = FORMAT_DONATION_TYPE[d.donationType] || d.donationType?.replace(/_/g, ' ') || 'Whole Blood';
                    const bloodGroupLabel = d.bloodGroup ? (FORMAT_BLOOD_GROUP[d.bloodGroup] || d.bloodGroup) : 'ABO Pending';

                    return (
                      <React.Fragment key={d._id || d.donationCode}>
                        <TableRow className="hover:bg-slate-50/70 transition-colors">
                          {/* Col 1: Type & Code */}
                          <TableCell className="py-3.5 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-red-50 text-[#F06464] flex items-center justify-center shrink-0 border border-red-100">
                                <Droplet className="w-4 h-4 fill-[#F06464]" />
                              </div>
                              <div>
                                <span className="font-bold text-[#172B4D] block">{typeLabel}</span>
                                <span className="font-mono text-[11px] text-[#64748B] block mt-0.5">
                                  {d.donationCode || d._id?.slice(-8).toUpperCase() || 'DON-RECORD'}
                                </span>
                              </div>
                            </div>
                          </TableCell>

                          {/* Col 2: Blood Centre */}
                          <TableCell className="py-3.5 px-4">
                            <div className="flex items-start gap-1.5 max-w-[220px]">
                              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                              <div className="truncate">
                                <span className="font-semibold text-[#172B4D] block truncate">{bloodBankName}</span>
                                {(branchName || branchCity) && (
                                  <span className="text-[11px] text-[#64748B] block truncate">
                                    {branchName}{branchCity}
                                  </span>
                                )}
                              </div>
                            </div>
                          </TableCell>

                          {/* Col 3: Date & Volume */}
                          <TableCell className="py-3.5 px-4">
                            <div className="space-y-0.5">
                              <span className="font-medium text-[#172B4D] flex items-center gap-1.5">
                                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                {formattedDate}
                              </span>
                              <span className="text-[11px] text-[#64748B] block">
                                Volume: {volumeStr}
                              </span>
                            </div>
                          </TableCell>

                          {/* Col 4: ABO / Rh */}
                          <TableCell className="py-3.5 px-4 font-bold text-[#172B4D]">
                            <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-[#142B4A] text-[11px] font-mono border border-slate-200">
                              {bloodGroupLabel}
                            </span>
                          </TableCell>

                          {/* Col 5: Status */}
                          <TableCell className="py-3.5 px-4">
                            {getStatusBadge(d.collectionStatus)}
                          </TableCell>

                          {/* Col 6: Expand Toggle */}
                          <TableCell className="py-3.5 px-4 text-right">
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              onClick={() => toggleExpand(d._id || d.donationCode)}
                              className="h-8 w-8 p-0 text-[#64748B] hover:text-[#172B4D]"
                              title={isExpanded ? 'Hide Journey Lifecycle' : 'View Journey Lifecycle'}
                            >
                              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </Button>
                          </TableCell>
                        </TableRow>

                        {/* 4. Donation Journey Lifecycle Row */}
                        {isExpanded && (
                          <TableRow className="bg-[#F8F9FF]/70">
                            <TableCell colSpan={6} className="py-4 px-6">
                              <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#142B4A] flex items-center gap-1.5">
                                    <ShieldCheck className="w-4 h-4 text-[#0D9488]" />
                                    Donation Journey & Safety Lifecycle
                                  </h3>
                                  <span className="text-[11px] text-[#64748B]">
                                    Reference ID: <strong className="font-mono text-[#172B4D]">{d.donationCode || d._id}</strong>
                                  </span>
                                </div>

                                {/* Step Timeline Bar */}
                                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2">
                                  {/* Step 1: Registration / Appointment */}
                                  <div className="bg-white p-3.5 rounded-xl border border-[#E2E8F0] shadow-2xs">
                                    <div className="flex items-center gap-2 mb-1">
                                      <CheckCircle2 className="w-4 h-4 text-[#0D9488]" />
                                      <span className="font-bold text-xs text-[#172B4D]">1. Scheduled Slot</span>
                                    </div>
                                    <p className="text-[11px] text-[#64748B]">
                                      Confirmed appointment registration at blood bank reception
                                    </p>
                                  </div>

                                  {/* Step 2: Clinical Screening */}
                                  <div className="bg-white p-3.5 rounded-xl border border-[#E2E8F0] shadow-2xs">
                                    <div className="flex items-center gap-2 mb-1">
                                      {d.eligibilityStatus === 'ELIGIBLE' || ['COLLECTED', 'COMPLETED', 'TESTED_SAFE'].includes(d.collectionStatus) ? (
                                        <CheckCircle2 className="w-4 h-4 text-[#0D9488]" />
                                      ) : d.eligibilityStatus === 'DEFERRED' ? (
                                        <AlertCircle className="w-4 h-4 text-[#F06464]" />
                                      ) : (
                                        <Clock className="w-4 h-4 text-amber-500" />
                                      )}
                                      <span className="font-bold text-xs text-[#172B4D]">2. Clinical Screening</span>
                                    </div>
                                    <p className="text-[11px] text-[#64748B]">
                                      {d.eligibilityStatus === 'ELIGIBLE' || ['COLLECTED', 'COMPLETED', 'TESTED_SAFE'].includes(d.collectionStatus) 
                                        ? 'Vitals, Hb (≥12.5 g/dL) & eligibility cleared'
                                        : d.eligibilityStatus === 'DEFERRED'
                                          ? 'Deferred during medical officer screening'
                                          : 'Screening in progress'}
                                    </p>
                                  </div>

                                  {/* Step 3: Phlebotomy Collection */}
                                  <div className="bg-white p-3.5 rounded-xl border border-[#E2E8F0] shadow-2xs">
                                    <div className="flex items-center gap-2 mb-1">
                                      {['COLLECTED', 'COMPLETED', 'TESTED_SAFE'].includes(d.collectionStatus) ? (
                                        <CheckCircle2 className="w-4 h-4 text-[#0D9488]" />
                                      ) : (
                                        <Clock className="w-4 h-4 text-slate-400" />
                                      )}
                                      <span className="font-bold text-xs text-[#172B4D]">3. Phlebotomy Collection</span>
                                    </div>
                                    <p className="text-[11px] text-[#64748B]">
                                      {['COLLECTED', 'COMPLETED', 'TESTED_SAFE'].includes(d.collectionStatus)
                                        ? `Successful draw: ${volumeStr} whole unit`
                                        : 'Awaiting phlebotomy collection'}
                                    </p>
                                  </div>

                                  {/* Step 4: Transfusion Separation & Vault */}
                                  <div className="bg-white p-3.5 rounded-xl border border-[#E2E8F0] shadow-2xs">
                                    <div className="flex items-center gap-2 mb-1">
                                      {['COMPLETED', 'TESTED_SAFE'].includes(d.collectionStatus) ? (
                                        <CheckCircle2 className="w-4 h-4 text-[#0D9488]" />
                                      ) : (
                                        <Clock className="w-4 h-4 text-slate-400" />
                                      )}
                                      <span className="font-bold text-xs text-[#172B4D]">4. Transfusion Lab</span>
                                    </div>
                                    <p className="text-[11px] text-[#64748B]">
                                      {['COMPLETED', 'TESTED_SAFE'].includes(d.collectionStatus)
                                        ? 'Component separation & cold storage vault logged'
                                        : 'Post-draw testing & quarantine custody'}
                                    </p>
                                  </div>
                                </div>

                                {/* Link to Certificates */}
                                <div className="pt-2 flex items-center justify-between text-xs text-[#64748B]">
                                  <span className="flex items-center gap-1.5">
                                    <HeartPulse className="w-3.5 h-3.5 text-[#F06464]" />
                                    Potential impact: Up to 3 patients supported via component separation
                                  </span>

                                  <Link to="/donor/certificates" className="text-[#0D9488] font-bold hover:underline flex items-center gap-1">
                                    Check Appreciation Certificate <ArrowRight className="w-3.5 h-3.5" />
                                  </Link>
                                </div>
                              </div>
                            </TableCell>
                          </TableRow>
                        )}
                      </React.Fragment>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      )}

      {/* 4. Certificates & Recognition Callout Card */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-100 text-[#0D9488] flex items-center justify-center shrink-0 shadow-2xs">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-[#172B4D]">Official Donation Certificates</h3>
                <Badge variant="teal" className="text-[10px] py-0.5">
                  {summaryMetrics.certsCount} Issued
                </Badge>
              </div>
              <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed font-medium">
                Download verified government-recognized digital donor certificates issued upon donation completion.
              </p>
            </div>
          </div>

          <Link to="/donor/certificates" className="shrink-0">
            <Button variant="teal" size="sm" className="gap-2 text-xs w-full sm:w-auto shadow-xs">
              Open Certificates Vault <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Donations;
