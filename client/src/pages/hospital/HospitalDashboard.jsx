import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import useAuthStore from '../../store/authStore';
import { getMyHospital } from '../../features/hospital/services/hospitalApi';
import { getMyBloodRequests } from '../../features/bloodRequests/services/bloodRequestApi';
import { getInventoryAvailability } from '../../features/inventory/services/inventoryApi';
import api from '../../services/api';
import MlInsightsCard from '../../components/MlInsightsCard';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { toast } from '../../components/ui/Toast';
import { 
  Building2, 
  Activity, 
  AlertCircle, 
  CheckCircle2, 
  Clock, 
  PlusSquare, 
  ArrowRight, 
  Droplet, 
  Package, 
  ShieldCheck, 
  Users, 
  MapPin, 
  RotateCcw,
  Flame
} from 'lucide-react';

const BLOOD_GROUP_MAP = {
  'A_POSITIVE': 'A+',
  'A_NEGATIVE': 'A-',
  'B_POSITIVE': 'B+',
  'B_NEGATIVE': 'B-',
  'AB_POSITIVE': 'AB+',
  'AB_NEGATIVE': 'AB-',
  'O_POSITIVE': 'O+',
  'O_NEGATIVE': 'O-'
};

const COMPONENT_LABEL_MAP = {
  'WHOLE_BLOOD': 'Whole Blood',
  'PRBC': 'PRBC (Red Blood Cells)',
  'PLATELETS': 'Platelets Apheresis',
  'FFP': 'Fresh Frozen Plasma',
  'CRYOPRECIPITATE': 'Cryoprecipitate',
  'PLASMA': 'Plasma'
};

const ML_COMPONENT_MAP = {
  'WHOLE_BLOOD': 'Whole Blood',
  'PRBC': 'PRBC',
  'RED_BLOOD_CELLS': 'PRBC',
  'PLATELETS': 'Platelets',
  'FFP': 'FFP',
  'PLASMA': 'FFP',
  'CRYOPRECIPITATE': 'PRBC'
};

const HospitalDashboard = () => {
  const { user } = useAuthStore();
  const [hospital, setHospital] = useState(null);
  const [requests, setRequests] = useState([]);
  const [inventory, setInventory] = useState({ units: [], components: [] });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');

  const loadData = useCallback(async () => {
    try {
      setLoading(true);

      const [hospRes, reqRes, invRes] = await Promise.all([
        getMyHospital().catch(() => null),
        getMyBloodRequests({ limit: 100 }).catch(() => null),
        getInventoryAvailability().catch(() => null)
      ]);

      if (hospRes?.data?.data) {
        setHospital(hospRes.data.data);
      }
      if (reqRes?.data?.data?.items) {
        setRequests(reqRes.data.data.items);
      }
      if (invRes?.data?.data) {
        setInventory(invRes.data.data);
      }
    } catch (err) {
      console.error('Failed to load hospital dashboard data:', err);
      toast.error('Unable to retrieve operational hospital records');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Operational metrics derived strictly from genuine authenticated requests
  const metrics = useMemo(() => {
    const totalRequests = requests.length;

    const pendingRequests = requests.filter(r => 
      ['SUBMITTED', 'PENDING'].includes(r.status)
    );

    const approvedOrReserved = requests.filter(r => 
      ['APPROVED', 'RESERVED'].includes(r.status)
    );

    const fulfilledRequests = requests.filter(r => 
      r.status === 'FULFILLED'
    );

    // Active Emergency Requisitions (urgency is EMERGENCY and status is active)
    const activeEmergencyRequests = requests.filter(r => 
      r.urgency === 'EMERGENCY' && !['FULFILLED', 'CANCELLED', 'REJECTED'].includes(r.status)
    );

    // Units tally: active (valid) requested units exclude cancelled/rejected to ensure accurate fulfillment progress
    const activeValidRequests = requests.filter(r => !['CANCELLED', 'REJECTED'].includes(r.status));
    const totalUnitsRequested = activeValidRequests.reduce((acc, r) => acc + (r.unitsRequested || r.quantity || 0), 0);
    const allHistoricalUnitsRequested = requests.reduce((acc, r) => acc + (r.unitsRequested || r.quantity || 0), 0);
    const totalUnitsReserved = requests.reduce((acc, r) => acc + (r.reservedUnits || 0), 0);
    const totalUnitsFulfilled = requests.reduce((acc, r) => acc + (r.fulfilledUnits || 0), 0);

    return {
      totalRequests,
      pendingCount: pendingRequests.length,
      approvedReservedCount: approvedOrReserved.length,
      fulfilledCount: fulfilledRequests.length,
      activeEmergencyCount: activeEmergencyRequests.length,
      activeEmergencyRequests,
      totalUnitsRequested,
      allHistoricalUnitsRequested,
      totalUnitsReserved,
      totalUnitsFulfilled
    };
  }, [requests]);

  // Filtered requests list
  const filteredRequests = useMemo(() => {
    if (statusFilter === 'ALL') return requests;
    if (statusFilter === 'EMERGENCY') {
      return requests.filter(r => r.urgency === 'EMERGENCY' || r.urgency === 'URGENT');
    }
    if (statusFilter === 'PENDING') {
      return requests.filter(r => ['SUBMITTED', 'PENDING'].includes(r.status));
    }
    if (statusFilter === 'RESERVED') {
      return requests.filter(r => ['APPROVED', 'RESERVED'].includes(r.status));
    }
    if (statusFilter === 'FULFILLED') {
      return requests.filter(r => r.status === 'FULFILLED');
    }
    return requests;
  }, [requests, statusFilter]);

  // Recent requisition activity derived strictly from genuine persisted records
  const recentActivities = useMemo(() => {
    return requests
      .slice(0, 5)
      .map(r => {
        const bloodLabel = BLOOD_GROUP_MAP[r.bloodGroup] || r.bloodGroup?.replace('_POSITIVE', '+').replace('_NEGATIVE', '-') || 'Blood';
        const componentLabel = COMPONENT_LABEL_MAP[r.componentType] || r.componentType || 'Whole Blood';
        
        // Exact verifiable event timestamp
        let verifiedTimestamp = r.createdAt 
          ? new Date(r.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
          : 'Recent';
        let timestampPrefix = 'Logged';

        if (r.status === 'FULFILLED' && r.fulfilledAt) {
          verifiedTimestamp = new Date(r.fulfilledAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
          timestampPrefix = 'Fulfilled';
        } else if (r.status === 'APPROVED' && r.approvedAt) {
          verifiedTimestamp = new Date(r.approvedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
          timestampPrefix = 'Approved';
        }

        return {
          id: r._id,
          code: r.requestCode || r._id?.slice(-6)?.toUpperCase(),
          status: r.status,
          bloodLabel,
          componentLabel,
          units: r.unitsRequested || r.quantity || 1,
          verifiedTimestamp,
          timestampPrefix,
          urgency: r.urgency
        };
      });
  }, [requests]);

  // Derive real-time ML demand & shortage context from hospital profile, top active request, and live central bank stock
  const focusRequest = useMemo(() => {
    return (
      metrics.activeEmergencyRequests[0] ||
      requests.find(r => !['FULFILLED', 'CANCELLED', 'REJECTED'].includes(r.status)) ||
      requests[0] ||
      null
    );
  }, [metrics.activeEmergencyRequests, requests]);

  const mlContext = useMemo(() => {
    const targetGroupKey = focusRequest?.bloodGroup || 'O_POSITIVE';
    const targetCompKey = focusRequest?.componentType || 'PRBC';
    const bloodGroupLabel =
      BLOOD_GROUP_MAP[targetGroupKey] ||
      targetGroupKey?.replace('_POSITIVE', '+').replace('_NEGATIVE', '-') ||
      'O+';

    const matchesGroup = (entry) => {
      const bg = entry?._id?.bloodGroup;
      const rh = entry?._id?.rhFactor;
      return bg === targetGroupKey || `${bg}_${rh}` === targetGroupKey;
    };

    const hasInventoryData = Boolean(
      inventory?.statusBreakdown ||
      (inventory?.units && inventory.units.length > 0) ||
      (inventory?.components && inventory.components.length > 0)
    );

    let liveAvailableUnits;
    if (hasInventoryData) {
      if (targetCompKey === 'WHOLE_BLOOD') {
        liveAvailableUnits = (inventory.units || [])
          .filter(matchesGroup)
          .reduce((acc, u) => acc + (u.count || 0), 0);
      } else {
        const compCount = (inventory.components || [])
          .filter((c) => {
            if (!matchesGroup(c)) return false;
            const cType = c._id?.componentType;
            if (targetCompKey === 'PRBC') return cType === 'PRBC' || cType === 'RED_BLOOD_CELLS';
            if (targetCompKey === 'FFP' || targetCompKey === 'PLASMA') return cType === 'FFP' || cType === 'PLASMA';
            return cType === targetCompKey;
          })
          .reduce((acc, c) => acc + (c.count || 0), 0);

        const fallbackWholeBlood = (inventory.units || [])
          .filter(matchesGroup)
          .reduce((acc, u) => acc + (u.count || 0), 0);

        liveAvailableUnits = compCount > 0 ? compCount : fallbackWholeBlood;
      }
    }

    const now = new Date();
    return {
      ...(hospital?.hospitalCode ? { hospital_id: hospital.hospitalCode } : {}),
      ...(hospital?.city ? { area: hospital.city } : {}),
      blood_group: bloodGroupLabel,
      blood_component: ML_COMPONENT_MAP[targetCompKey] || 'PRBC',
      ...(liveAvailableUnits !== undefined ? { available_units: liveAvailableUnits } : {}),
      ...(inventory?.statusBreakdown?.EXPIRED !== undefined ? { expiry_units: inventory.statusBreakdown.EXPIRED } : {}),
      month: now.toLocaleString('en-US', { month: 'long' }),
      dayofweek: (now.getDay() + 6) % 7,
    };
  }, [focusRequest, hospital?.hospitalCode, hospital?.city, inventory]);

  // Status badge styling helper
  const renderStatusBadge = (status) => {
    switch (status) {
      case 'SUBMITTED':
      case 'PENDING':
        return (
          <Badge variant="warning" className="text-[10px] py-0.5">
            <Clock className="w-3 h-3 mr-1" /> PENDING
          </Badge>
        );
      case 'APPROVED':
        return (
          <Badge variant="teal" className="text-[10px] py-0.5">
            <CheckCircle2 className="w-3 h-3 mr-1" /> APPROVED
          </Badge>
        );
      case 'RESERVED':
        return (
          <Badge variant="navy" className="text-[10px] py-0.5">
            <ShieldCheck className="w-3 h-3 mr-1" /> RESERVED
          </Badge>
        );
      case 'FULFILLED':
        return (
          <Badge variant="success" className="text-[10px] py-0.5">
            <CheckCircle2 className="w-3 h-3 mr-1" /> FULFILLED
          </Badge>
        );
      case 'CANCELLED':
      case 'REJECTED':
        return (
          <Badge variant="danger" className="text-[10px] py-0.5">
            <AlertCircle className="w-3 h-3 mr-1" /> {status}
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

  // Urgency badge styling helper
  const renderUrgencyBadge = (urgency) => {
    if (urgency === 'EMERGENCY') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-red-100 text-[#F06464] border border-red-200 uppercase tracking-wide">
          <Flame className="w-3 h-3 animate-pulse" /> STAT Emergency
        </span>
      );
    }
    if (urgency === 'URGENT') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800 border border-amber-200 uppercase tracking-wide">
          <Clock className="w-3 h-3" /> Urgent
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700 border border-slate-200 uppercase tracking-wide">
        Routine
      </span>
    );
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[420px] p-12">
        <LoadingSpinner size="lg" text="Loading hospital operations dashboard..." />
      </div>
    );
  }

  const hospitalName = hospital?.displayName || hospital?.legalName || user?.firstName || 'City Hospital Partner';
  const hospitalCode = hospital?.hospitalCode ? `#${hospital.hospitalCode}` : null;
  const hospitalLocation = [hospital?.city, hospital?.state].filter(Boolean).join(', ');

  return (
    <div className="space-y-5 pb-12 max-w-7xl mx-auto">
      
      {/* 1. Header Banner & Hospital Institutional Identity */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#142B4A] text-teal-400 flex items-center justify-center shrink-0 border border-[#142B4A]/20 shadow-xs">
              <Building2 className="w-6 h-6 text-[#0D9488]" />
            </div>
            
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold text-[#172B4D] tracking-tight truncate">
                  {hospitalName}
                </h1>

                {/* Account verification status - rendered only if genuine backend status exists */}
                {hospital?.verificationStatus === 'VERIFIED' && (
                  <Badge variant="teal" className="text-[10px] py-0.5 gap-1">
                    <CheckCircle2 className="w-3 h-3 text-[#0D9488]" /> Verified Clinical Partner
                  </Badge>
                )}
                {hospital?.verificationStatus === 'PENDING' && (
                  <Badge variant="warning" className="text-[10px] py-0.5 gap-1">
                    <Clock className="w-3 h-3" /> Verification Pending
                  </Badge>
                )}

                {hospital?.emergencyDepartment && (
                  <Badge variant="coral" className="text-[10px] py-0.5">
                    Emergency Unit Active
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B] mt-1 font-medium">
                <span>Hospital Operations Dashboard</span>
                {hospitalCode && (
                  <>
                    <span>•</span>
                    <span className="font-mono text-[#172B4D] font-bold">{hospitalCode}</span>
                  </>
                )}
                {hospitalLocation && (
                  <>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#0D9488]" /> {hospitalLocation}
                    </span>
                  </>
                )}
                <span>•</span>
                <span className="flex items-center gap-1 text-[#0D9488] font-semibold">
                  <span className="w-2 h-2 rounded-full bg-[#0D9488] animate-pulse"></span>
                  Central Network Active
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 self-start lg:self-center">
            <Link to="/hospital/requests/create">
              <Button variant="coral" size="sm" className="gap-2 text-xs">
                <PlusSquare className="w-4 h-4" /> New Blood Request
              </Button>
            </Link>
            <Link to="/hospital/emergency">
              <Button variant="outline" size="sm" className="gap-1.5 text-xs text-[#F06464] border-red-200 hover:bg-red-50">
                <AlertCircle className="w-4 h-4" /> STAT Emergency
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* 2. STAT Emergency Alert Banner - Displayed when active emergency requests exist */}
      {metrics.activeEmergencyCount > 0 ? (
        <div className="bg-red-50/90 rounded-xl border border-red-200 p-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-red-100 text-[#F06464] flex items-center justify-center shrink-0">
                <Flame className="w-5 h-5 animate-pulse" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-red-950">
                    Active STAT Emergency Requisitions ({metrics.activeEmergencyCount})
                  </h3>
                  <Badge variant="danger" className="text-[10px] py-0">Urgent Clinical Action</Badge>
                </div>
                <p className="text-xs text-red-800 mt-0.5">
                  You have high-priority blood requisitions undergoing immediate blood bank review and component allocation.
                </p>
              </div>
            </div>

            <button 
              onClick={() => setStatusFilter('EMERGENCY')}
              className="px-3 py-1.5 rounded-lg bg-white border border-red-200 text-xs font-bold text-[#F06464] hover:bg-red-50 transition-colors shrink-0"
            >
              Filter Emergency Requests
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-slate-50/80 rounded-xl border border-[#E2E8F0] px-4 py-2.5 text-xs text-[#64748B] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#0D9488]" />
            <span className="font-medium">No Active Emergency Requisitions — Regional cold-chain dispatch on standby.</span>
          </div>
          <span className="text-[11px] font-semibold text-[#142B4A]">ISO 15189 / ISBT 128 Standards Compliant</span>
        </div>
      )}

      {/* 3. Operational Summary - 4 Bento Metrics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Card 1: Total Blood Requests */}
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Total Requisitions</span>
            <div className="w-7 h-7 rounded-lg bg-slate-100 text-[#142B4A] flex items-center justify-center">
              <Activity className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-[#142B4A]">{metrics.totalRequests}</div>
            <div className="text-xs text-[#64748B] mt-0.5">
              {metrics.totalUnitsRequested} total units requested
            </div>
          </div>
        </div>

        {/* Card 2: Pending Review */}
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Pending Review</span>
            <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
              <Clock className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-amber-700">{metrics.pendingCount}</div>
            <div className="text-xs text-[#64748B] mt-0.5">Awaiting blood bank triage</div>
          </div>
        </div>

        {/* Card 3: Approved & Reserved */}
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Approved / Reserved</span>
            <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#0D9488] flex items-center justify-center">
              <ShieldCheck className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-[#0D9488]">{metrics.approvedReservedCount}</div>
            <div className="text-xs text-[#64748B] mt-0.5">
              {metrics.totalUnitsReserved} units reserved in bank
            </div>
          </div>
        </div>

        {/* Card 4: Fulfilled Requests */}
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Fulfilled</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-emerald-700">{metrics.fulfilledCount}</div>
            <div className="text-xs text-[#64748B] mt-0.5">
              {metrics.totalUnitsFulfilled} units delivered to ward
            </div>
          </div>
        </div>
      </div>

      {/* 4. Main Content Grid: 12 Columns (8 cols Table, 4 cols Operational Sidebars) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        
        {/* LEFT COLUMN: 8 of 12 columns (~66%) */}
        <div className="lg:col-span-8 space-y-5">
          <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-xs overflow-hidden flex flex-col">
            
            {/* Table Control Header */}
            <div className="p-4 border-b border-[#E2E8F0] bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm sm:text-base font-bold text-[#172B4D]">Recent Blood Requisitions</h2>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-[#172B4D] border border-[#E2E8F0]">
                    {filteredRequests.length} of {requests.length}
                  </span>
                </div>
                <p className="text-xs text-[#64748B] mt-0.5">Live clinical requisition queue and verification status</p>
              </div>

              {/* Filter Tabs */}
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'ALL', label: 'All' },
                  { id: 'EMERGENCY', label: 'STAT / Urgent' },
                  { id: 'PENDING', label: 'Pending' },
                  { id: 'RESERVED', label: 'Reserved' },
                  { id: 'FULFILLED', label: 'Fulfilled' }
                ].map(f => (
                  <button
                    key={f.id}
                    onClick={() => setStatusFilter(f.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      statusFilter === f.id
                        ? 'bg-[#142B4A] text-white shadow-2xs'
                        : 'bg-slate-50 text-[#64748B] hover:bg-slate-100 hover:text-[#172B4D] border border-[#E2E8F0]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}

                {statusFilter !== 'ALL' && (
                  <button
                    onClick={() => setStatusFilter('ALL')}
                    className="p-1 rounded text-[#F06464] hover:bg-red-50"
                    title="Reset Filter"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Requisitions Table */}
            <div className="overflow-x-auto">
              {filteredRequests.length > 0 ? (
                <table className="w-full text-left border-collapse min-w-[680px]">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] bg-slate-50/70 text-[#64748B] text-xs font-bold uppercase tracking-wider">
                      <th className="py-3 px-4">Requisition ID</th>
                      <th className="py-3 px-4">Component & Blood Type</th>
                      <th className="py-3 px-4">Patient / Recipient</th>
                      <th className="py-3 px-4">Units Needed</th>
                      <th className="py-3 px-4">Urgency</th>
                      <th className="py-3 px-4 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] text-xs">
                    {filteredRequests.slice(0, 10).map((req) => {
                      const bloodLabel = BLOOD_GROUP_MAP[req.bloodGroup] || req.bloodGroup?.replace('_POSITIVE', '+').replace('_NEGATIVE', '-') || '—';
                      const componentLabel = COMPONENT_LABEL_MAP[req.componentType] || req.componentType?.replace(/_/g, ' ') || 'Whole Blood';
                      const patientName = req.patientId?.firstName 
                        ? `${req.patientId.firstName} ${req.patientId.lastName || ''}`.trim()
                        : 'Hospital In-Patient';
                      const patientCode = req.patientId?.patientCode || req.patientId?.medicalRecordNumber || null;
                      const units = req.unitsRequested || req.quantity || 1;
                      const reqDate = req.requiredBy 
                        ? new Date(req.requiredBy).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
                        : req.createdAt 
                          ? new Date(req.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
                          : '—';

                      return (
                        <tr key={req._id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-4">
                            <span className="font-mono font-bold text-[#142B4A]">
                              {req.requestCode || req._id?.slice(-6)?.toUpperCase()}
                            </span>
                            <div className="text-[11px] text-[#64748B] mt-0.5">By {reqDate}</div>
                          </td>

                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5 font-bold text-[#172B4D]">
                              <span className="w-6 h-6 rounded-md bg-red-50 text-[#F06464] border border-red-100 flex items-center justify-center text-[11px] shrink-0">
                                {bloodLabel}
                              </span>
                              <span>{componentLabel}</span>
                            </div>
                          </td>

                          <td className="py-3 px-4">
                            <div className="font-semibold text-[#172B4D]">{patientName}</div>
                            {patientCode && (
                              <div className="text-[11px] text-[#64748B] font-mono mt-0.5">MRN: {patientCode}</div>
                            )}
                          </td>

                          <td className="py-3 px-4">
                            <span className="font-bold text-[#172B4D]">{units}</span>
                            <span className="text-[#64748B] ml-1">units</span>
                            {req.reservedUnits > 0 && (
                              <span className="text-[10px] text-[#0D9488] block font-semibold">
                                ({req.reservedUnits} reserved)
                              </span>
                            )}
                          </td>

                          <td className="py-3 px-4">
                            {renderUrgencyBadge(req.urgency)}
                          </td>

                          <td className="py-3 px-4 text-right">
                            {renderStatusBadge(req.status)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <div className="py-12 px-6 text-center">
                  <Activity className="w-8 h-8 text-[#64748B]/40 mx-auto mb-2" />
                  <p className="text-xs font-bold text-[#172B4D]">No requisitions matching filter</p>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    {statusFilter !== 'ALL' 
                      ? 'No blood requests found under the selected status filter.' 
                      : 'Your hospital has not recorded any blood requisitions yet.'}
                  </p>
                  <div className="mt-4 flex items-center justify-center gap-2">
                    {statusFilter !== 'ALL' ? (
                      <Button variant="outline" size="sm" onClick={() => setStatusFilter('ALL')} className="text-xs">
                        Clear Filters
                      </Button>
                    ) : (
                      <Link to="/hospital/requests/create">
                        <Button variant="coral" size="sm" className="gap-1.5 text-xs">
                          <PlusSquare className="w-3.5 h-3.5" /> Create First Blood Request
                        </Button>
                      </Link>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Table Footer */}
            <div className="p-3 border-t border-[#E2E8F0] bg-slate-50/50 flex items-center justify-between text-xs text-[#64748B]">
              <span>Showing up to 10 most recent hospital requisitions</span>
              <Link to="/hospital/requests" className="text-[#0D9488] font-bold hover:underline flex items-center gap-1">
                View All Requisitions <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Recent Requisition Activity */}
          <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0] mb-3">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#0D9488]" />
                <h3 className="text-sm font-bold text-[#172B4D]">Recent Requisition Activity</h3>
              </div>
              <span className="text-[11px] text-[#64748B] font-medium">Verified Requisition Status</span>
            </div>

            {recentActivities.length > 0 ? (
              <div className="space-y-2.5">
                {recentActivities.map((act) => (
                  <div 
                    key={act.id} 
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 p-2.5 rounded-lg bg-slate-50/70 border border-[#E2E8F0] text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono font-bold text-[#142B4A]">{act.code}</span>
                      <span className="text-[#64748B]">•</span>
                      <span className="font-semibold text-[#172B4D]">
                        {act.units} units {act.bloodLabel} ({act.componentLabel})
                      </span>
                    </div>

                    <div className="flex items-center gap-2 self-start sm:self-center">
                      <span className="text-[11px] text-[#64748B]">
                        {act.timestampPrefix}: {act.verifiedTimestamp}
                      </span>
                      {renderStatusBadge(act.status)}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#64748B] italic py-2">No recorded requisition activity yet.</p>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: 4 of 12 columns (~33%) */}
        <div className="lg:col-span-4 space-y-5">
          
          {/* Widget 1: Central Blood Bank Live Availability */}
          <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0] mb-3">
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="text-sm font-bold text-[#172B4D]">Central Bank Availability</h3>
                  <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-teal-50 text-[#0D9488] border border-teal-200">Live Snapshot</span>
                </div>
                <p className="text-[11px] text-[#64748B]">Regional Central Network (Multi-center pool)</p>
              </div>
              <Droplet className="w-4 h-4 text-[#F06464]" />
            </div>

            {/* Central vs Hospital Allocation Disclaimer */}
            <div className="p-2.5 rounded-lg bg-slate-50 border border-[#E2E8F0] text-[11px] text-[#64748B] mb-3 leading-relaxed">
              <span className="font-semibold text-[#142B4A]">Requisition Notice:</span> Stock is held at central blood banks and not pre-allocated. Requisitions require medical officer confirmation.
            </div>

            {/* Status Breakdown Counts */}
            {inventory.statusBreakdown && (
              <div className="grid grid-cols-3 gap-1.5 mb-3 text-center text-[10px]">
                <div className="p-1.5 rounded-lg bg-teal-50/70 border border-teal-200">
                  <span className="block font-bold text-[#0D9488]">{inventory.statusBreakdown.AVAILABLE || 0}</span>
                  <span className="text-[#64748B]">Available</span>
                </div>
                <div className="p-1.5 rounded-lg bg-amber-50/70 border border-amber-200">
                  <span className="block font-bold text-amber-700">{inventory.statusBreakdown.RESERVED || 0}</span>
                  <span className="text-[#64748B]">Reserved</span>
                </div>
                <div className="p-1.5 rounded-lg bg-slate-100 border border-[#E2E8F0]">
                  <span className="block font-bold text-[#64748B]">{inventory.statusBreakdown.QUARANTINED || 0}</span>
                  <span className="text-[#64748B]">Quarantined</span>
                </div>
              </div>
            )}

            {(inventory.units?.length > 0 || inventory.components?.length > 0) ? (
              <div className="space-y-3.5">
                {/* Whole Blood Section */}
                <div>
                  <div className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider mb-2">
                    Whole Blood Units
                  </div>
                  {inventory.units?.length > 0 ? (
                    <div className="grid grid-cols-2 gap-1.5">
                      {inventory.units.slice(0, 6).map((u, i) => {
                        const bg = BLOOD_GROUP_MAP[u._id?.bloodGroup] || u._id?.bloodGroup?.replace('_POSITIVE', '+')?.replace('_NEGATIVE', '-') || 'Blood';
                        return (
                          <div 
                            key={`wb-${i}`}
                            className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-[#E2E8F0] text-xs"
                          >
                            <span className="font-bold text-[#142B4A]">{bg}</span>
                            <span className="font-mono font-bold text-[#0D9488] bg-teal-50 px-1.5 py-0.2 rounded text-[11px]">
                              {u.count} u
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-[#64748B] italic">No whole blood units currently stocked.</p>
                  )}
                </div>

                {/* Components Section */}
                <div>
                  <div className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider mb-2">
                    Component Stocks
                  </div>
                  {inventory.components?.length > 0 ? (
                    <div className="space-y-1.5">
                      {inventory.components.slice(0, 4).map((c, i) => {
                        const bg = BLOOD_GROUP_MAP[c._id?.bloodGroup] || c._id?.bloodGroup?.replace('_POSITIVE', '+')?.replace('_NEGATIVE', '-') || 'Type';
                        const compType = COMPONENT_LABEL_MAP[c._id?.componentType] || c._id?.componentType?.replace(/_/g, ' ') || 'Component';
                        return (
                          <div 
                            key={`comp-${i}`}
                            className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-[#E2E8F0] text-xs"
                          >
                            <div className="flex items-center gap-1.5 truncate">
                              <span className="font-bold text-[#142B4A]">{bg}</span>
                              <span className="text-[#64748B] truncate text-[11px]">{compType}</span>
                            </div>
                            <span className="font-mono font-bold text-[#172B4D] bg-white border border-[#E2E8F0] px-1.5 py-0.2 rounded text-[11px] shrink-0">
                              {c.count} u
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-[#64748B] italic">No components currently stocked.</p>
                  )}
                </div>
              </div>
            ) : (
              <div className="py-6 text-center">
                <Package className="w-8 h-8 text-[#64748B]/30 mx-auto mb-2" />
                <p className="text-xs font-semibold text-[#172B4D]">Central Inventory Standby</p>
                <p className="text-[11px] text-[#64748B] mt-0.5">
                  Stock levels update automatically as blood units complete laboratory clearance.
                </p>
              </div>
            )}

            <div className="mt-3 pt-3 border-t border-[#E2E8F0] flex items-center justify-between text-xs">
              <span className="text-[10px] text-[#64748B]">
                {inventory.lastUpdated ? `Updated: ${new Date(inventory.lastUpdated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Live regional sync'}
              </span>
              <Link to="/hospital/requests/create" className="text-xs font-bold text-[#0D9488] hover:underline flex items-center gap-1">
                Requisition Stock <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </div>

          {/* Widget 2: Hospital Requisition Allocation Breakdown */}
          <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs">
            <h3 className="text-sm font-bold text-[#172B4D] mb-3">Requisition Fulfillment</h3>
            
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1 font-semibold">
                  <span className="text-[#64748B]">Units Requested vs Fulfilled</span>
                  <span className="text-[#172B4D]">
                    {metrics.totalUnitsFulfilled} of {metrics.totalUnitsRequested} Units
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div 
                    className="h-full bg-[#0D9488] rounded-full transition-all duration-500"
                    style={{
                      width: `${metrics.totalUnitsRequested > 0 
                        ? Math.min(100, Math.round((metrics.totalUnitsFulfilled / metrics.totalUnitsRequested) * 100)) 
                        : 0}%`
                    }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E2E8F0]">
                <div className="p-2.5 rounded-lg bg-slate-50 border border-[#E2E8F0] text-center">
                  <span className="text-base font-bold text-[#142B4A] block">{metrics.totalUnitsReserved}</span>
                  <span className="text-[10px] text-[#64748B] font-semibold uppercase">Units Reserved</span>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-[#E2E8F0] text-center">
                  <span className="text-base font-bold text-emerald-700 block">{metrics.totalUnitsFulfilled}</span>
                  <span className="text-[10px] text-[#64748B] font-semibold uppercase">Units Fulfilled</span>
                </div>
              </div>
            </div>
          </div>

          {/* Widget 3: Quick Operational Actions */}
          <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs">
            <h3 className="text-sm font-bold text-[#172B4D] mb-3">Quick Actions</h3>
            
            <div className="space-y-2">
              <Link
                to="/hospital/requests/create"
                className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50/70 hover:bg-slate-100/80 border border-[#E2E8F0] transition-colors group"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-md bg-red-50 text-[#F06464] flex items-center justify-center shrink-0">
                    <PlusSquare className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-[#172B4D] block group-hover:text-[#F06464] transition-colors">
                      Create Blood Request
                    </span>
                    <span className="text-[11px] text-[#64748B]">Routine or urgent component requisition</span>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[#64748B] group-hover:translate-x-0.5 transition-transform" />
              </Link>

              <Link
                to="/hospital/emergency"
                className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50/70 hover:bg-slate-100/80 border border-[#E2E8F0] transition-colors group"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-md bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                    <AlertCircle className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-[#172B4D] block group-hover:text-amber-800 transition-colors">
                      STAT Emergency Protocol
                    </span>
                    <span className="text-[11px] text-[#64748B]">Critical trauma blood dispatch</span>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[#64748B] group-hover:translate-x-0.5 transition-transform" />
              </Link>

              <Link
                to="/hospital/requests"
                className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50/70 hover:bg-slate-100/80 border border-[#E2E8F0] transition-colors group"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-md bg-blue-50 text-[#142B4A] flex items-center justify-center shrink-0">
                    <Activity className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-[#172B4D] block group-hover:text-[#142B4A] transition-colors">
                      All Blood Requests
                    </span>
                    <span className="text-[11px] text-[#64748B]">Filter and track all hospital orders</span>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[#64748B] group-hover:translate-x-0.5 transition-transform" />
              </Link>

              <Link
                to="/hospital/patients"
                className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50/70 hover:bg-slate-100/80 border border-[#E2E8F0] transition-colors group"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-md bg-teal-50 text-[#0D9488] flex items-center justify-center shrink-0">
                    <Users className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-[#172B4D] block group-hover:text-[#0D9488] transition-colors">
                      Hospital Patients
                    </span>
                    <span className="text-[11px] text-[#64748B]">Recipient registry and blood group records</span>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[#64748B] group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </div>
          </div>

        </div>

      </div>

      {/* 5. Additive Real-Time ML Hospital Supply & Demand Forecast */}
      <div data-testid="hospital-ml-insights">
        <MlInsightsCard
          apiClient={api}
          title="Regional Supply & Demand Forecast"
          showModelTelemetry={false}
          context={mlContext}
        />
      </div>

    </div>
  );
};

export default HospitalDashboard;