import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { 
  AlertCircle, 
  Flame, 
  Search, 
  Filter, 
  CheckCircle2, 
  Clock, 
  RefreshCw, 
  Droplet, 
  FileText, 
  AlertTriangle,
  ArrowUpRight,
  ShieldAlert,
  Bell,
  MapPin
} from 'lucide-react';
import { 
  getEmergencyRequests, 
  createEmergencyRequest, 
  escalateEmergencyRequest, 
  updateEmergencyRequestStatus 
} from '../../../features/emergencyRequests/services/emergencyRequestApi';
import { searchDonors } from '../../../features/donor/services/donorApi';
import { getPatients } from '../../../features/patient/services/patientApi';
import api from '../../../services/api';
import { mlService } from '../../../services/ml.service';
import DonorMatchBadge from '../../../components/DonorMatchBadge';
import MlInsightsCard from '../../../components/MlInsightsCard';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Select } from '../../../components/ui/Select';
import { Badge } from '../../../components/ui/Badge';
import { Modal } from '../../../components/ui/Modal';
import { LoadingSpinner } from '../../../components/ui/LoadingSpinner';
import { toast } from '../../../components/ui/Toast';

const BLOOD_GROUP_MAP = {
  O_POSITIVE: 'O+',
  O_NEGATIVE: 'O-',
  A_POSITIVE: 'A+',
  A_NEGATIVE: 'A-',
  B_POSITIVE: 'B+',
  B_NEGATIVE: 'B-',
  AB_POSITIVE: 'AB+',
  AB_NEGATIVE: 'AB-'
};

const COMPATIBLE_DONORS = {
  'O-': ['O-'],
  'O+': ['O-', 'O+'],
  'A-': ['O-', 'A-'],
  'A+': ['O-', 'O+', 'A-', 'A+'],
  'B-': ['O-', 'B-'],
  'B+': ['O-', 'O+', 'B-', 'B+'],
  'AB-': ['O-', 'A-', 'B-', 'AB-'],
  'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
};

const COMPONENT_LABELS = {
  PRBC: 'Packed Red Blood Cells (PRBC)',
  WHOLE_BLOOD: 'Whole Blood',
  PLATELETS: 'Platelets (RDP/SDP)',
  PLASMA: 'Fresh Frozen Plasma (FFP)',
  CRYOPRECIPITATE: 'Cryoprecipitate',
  OTHER: 'Other Component'
};

const ML_COMPONENT_MAP = {
  PRBC: 'PRBC',
  WHOLE_BLOOD: 'Whole Blood',
  PLATELETS: 'Platelets',
  PLASMA: 'FFP',
  CRYOPRECIPITATE: 'PRBC',
  OTHER: 'PRBC',
};

const EMERGENCY_TYPES = [
  'Trauma / Massive Hemorrhage',
  'Surgical Complication',
  'Obstetric Hemorrhage (PPH)',
  'Gastrointestinal Bleed',
  'Cardiothoracic Surgery',
  'ICU Coagulopathy / Septic Shock',
  'Pediatric / Neonatal Emergency',
  'Other Critical Indication'
];

const monthsSince = (dateValue, totalDonations) => {
  if (dateValue) {
    const months =
      (Date.now() - new Date(dateValue).getTime()) / (1000 * 60 * 60 * 24 * 30.4375);
    if (Number.isFinite(months) && months >= 0) {
      return Number(months.toFixed(1));
    }
  }
  return totalDonations > 0 ? 4.0 : 12.0;
};

export const EmergencyRequests = () => {
  const [requests, setRequests] = useState([]);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [patientsLoading, setPatientsLoading] = useState(false);
  const [error, setError] = useState(null);
  
  // Filtering & search
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [severityFilter, setSeverityFilter] = useState('ALL');

  // Modals & form state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [actionInProgress, setActionInProgress] = useState(false);

  // Matched donors & session-level alert queue state inside Dossier modal
  const [matchedDonors, setMatchedDonors] = useState([]);
  const [matchingLoading, setMatchingLoading] = useState(false);
  const [matchingFallback, setMatchingFallback] = useState(false);
  const [notifiedByRequest, setNotifiedByRequest] = useState({});

  const initialFormState = {
    patientId: '',
    bloodGroup: 'O_POSITIVE',
    rhFactor: 'POSITIVE',
    componentType: 'PRBC',
    unitsRequired: 2,
    severity: 'CRITICAL',
    requiredImmediately: true,
    emergencyType: EMERGENCY_TYPES[0],
    incidentDetails: '',
    hospitalLocation: 'Trauma Bay / Emergency Dept',
    doctorName: '',
    doctorContact: '',
    contactPerson: '',
    contactPhone: ''
  };

  const [form, setForm] = useState(initialFormState);

  // Fetch emergency requests
  const loadRequests = useCallback(async () => {
    try {
      setError(null);
      const res = await getEmergencyRequests({ limit: 100 });
      setRequests(res.data?.data?.items || []);
    } catch (err) {
      console.error('Failed to load emergency requests', err);
      setError('Unable to load emergency requisitions. Please check connectivity.');
      toast.error('Failed to fetch emergency requests');
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch authorized hospital patients
  const loadPatients = useCallback(async () => {
    try {
      setPatientsLoading(true);
      const res = await getPatients({ limit: 100 });
      const items = res.data?.data?.items || [];
      setPatients(items);
      if (items.length > 0 && !form.patientId) {
        const first = items[0];
        setForm(prev => ({
          ...prev,
          patientId: first._id,
          bloodGroup: first.bloodGroup || 'O_POSITIVE',
          rhFactor: first.rhFactor || (first.bloodGroup?.includes('NEGATIVE') ? 'NEGATIVE' : 'POSITIVE')
        }));
      }
    } catch (err) {
      console.error('Failed to load hospital patients', err);
    } finally {
      setPatientsLoading(false);
    }
  }, [form.patientId]);

  useEffect(() => {
    loadRequests();
    loadPatients();
  }, [loadRequests, loadPatients]);

  // Fetch and ML-rank compatible available donors when Emergency Dossier opens
  useEffect(() => {
    let active = true;

    async function loadMatchedDonors() {
      if (!isDetailOpen || !selectedRequest) {
        setMatchedDonors([]);
        setMatchingFallback(false);
        return;
      }

      setMatchingLoading(true);
      try {
        const recipientBg =
          BLOOD_GROUP_MAP[selectedRequest.bloodGroup] ||
          selectedRequest.bloodGroup?.replace('_POSITIVE', '+')?.replace('_NEGATIVE', '-') ||
          'O+';
        const compatibleGroups = COMPATIBLE_DONORS[recipientBg] || [recipientBg];

        const searchRes = await searchDonors({
          availabilityStatus: 'AVAILABLE',
          limit: 20,
        });
        const items = searchRes?.data?.data?.items || [];

        const compatibleCandidates = items.filter((d) => {
          const donorBg =
            BLOOD_GROUP_MAP[d.bloodGroup] ||
            d.bloodGroup?.replace('_POSITIVE', '+')?.replace('_NEGATIVE', '-') ||
            'O+';
          return compatibleGroups.includes(donorBg);
        });

        if (!compatibleCandidates.length) {
          if (!active) return;
          setMatchedDonors([]);
          setMatchingFallback(false);
          return;
        }

        const payloadDonors = compatibleCandidates.map((donor) => {
          const donorBg =
            BLOOD_GROUP_MAP[donor.bloodGroup] ||
            donor.bloodGroup?.replace('_POSITIVE', '+')?.replace('_NEGATIVE', '-') ||
            'O+';
          const totalDonations = Number(donor.totalDonations || 0);
          return {
            donor_id: String(donor.id || donor._id),
            donor_blood_group: donorBg,
            recipient_blood_group: recipientBg,
            donor_age_years: Number(donor.age || 28),
            hemoglobin_g_dl: Number(donor.hemoglobin || 14.0),
            recency_months: monthsSince(donor.lastDonationDate, totalDonations),
            frequency_total_donations: totalDonations,
            distance_km:
              typeof donor.approximateDistanceKm === 'number'
                ? Number(donor.approximateDistanceKm)
                : 5.0,
            eligible_by_sample_rule: donor.availabilityStatus === 'AVAILABLE' ? 1 : 0,
            blood_group_compatible: 1,
          };
        });

        const maxDist = payloadDonors.reduce((m, d) => Math.max(m, d.distance_km || 0), 25);
        const rankRes = await mlService.rankDonors(api, {
          recipient_blood_group: recipientBg,
          max_radius_km: Math.max(50, Math.ceil(maxDist) + 10),
          top_k: Math.min(payloadDonors.length, 6),
          donors: payloadDonors,
        });

        if (!active) return;

        const rankedList =
          rankRes?.data?.ranked_donors ||
          rankRes?.data?.donors ||
          rankRes?.data?.items ||
          (Array.isArray(rankRes?.data) ? rankRes.data : []);

        const scoreMap = new Map();
        rankedList.forEach((item, idx) => {
          const id = String(item.donor_id ?? item.id ?? item._id ?? '');
          if (!id) return;
          scoreMap.set(id, {
            rank: idx + 1,
            availabilityProbability:
              typeof item.availability_probability === 'number'
                ? item.availability_probability
                : null,
            combinedScore:
              typeof item.combined_score === 'number' ? item.combined_score : null,
          });
        });

        const merged = compatibleCandidates
          .map((donor) => {
            const id = String(donor.id || donor._id);
            const score = scoreMap.get(id);
            return {
              ...donor,
              _id: id,
              bloodGroupLabel:
                BLOOD_GROUP_MAP[donor.bloodGroup] ||
                donor.bloodGroup?.replace('_POSITIVE', '+')?.replace('_NEGATIVE', '-') ||
                'O+',
              mlScore: score || null,
            };
          })
          .sort((a, b) => {
            const sA = a.mlScore?.combinedScore ?? a.mlScore?.availabilityProbability ?? -1;
            const sB = b.mlScore?.combinedScore ?? b.mlScore?.availabilityProbability ?? -1;
            return sB - sA;
          })
          .slice(0, 6);

        setMatchedDonors(merged);
        setMatchingFallback(Boolean(rankRes?.fallback));
      } catch (err) {
        console.error('Failed to rank matched emergency donors', err);
        if (!active) return;
        setMatchedDonors([]);
        setMatchingFallback(true);
      } finally {
        if (active) setMatchingLoading(false);
      }
    }

    loadMatchedDonors();
    return () => {
      active = false;
    };
  }, [isDetailOpen, selectedRequest]);

  const handleQueueDonorAlert = (requestId, donorId, donorName) => {
    setNotifiedByRequest((prev) => {
      const current = prev[requestId] || [];
      if (current.includes(donorId)) return prev;
      return { ...prev, [requestId]: [...current, donorId] };
    });
    toast.info(`Queued coordinator dispatch note for ${donorName || 'donor'} (no external SMS/email gateway configured).`);
  };

  const handleQueueTopMatches = (requestId) => {
    const topIds = matchedDonors.slice(0, 3).map((d) => d._id);
    if (!topIds.length) return;
    setNotifiedByRequest((prev) => {
      const existing = new Set(prev[requestId] || []);
      topIds.forEach((id) => existing.add(id));
      return { ...prev, [requestId]: Array.from(existing) };
    });
    toast.info(`Queued top ${topIds.length} matched donors in session dispatch log.`);
  };

  // Handle patient change in form
  const handlePatientSelect = (e) => {
    const selectedId = e.target.value;
    const pat = patients.find(p => p._id === selectedId);
    if (pat) {
      setForm(prev => ({
        ...prev,
        patientId: selectedId,
        bloodGroup: pat.bloodGroup || prev.bloodGroup,
        rhFactor: pat.rhFactor || (pat.bloodGroup?.includes('NEGATIVE') ? 'NEGATIVE' : 'POSITIVE'),
        hospitalLocation: pat.ward ? `${pat.ward}${pat.room ? ' / ' + pat.room : ''}` : prev.hospitalLocation,
        doctorName: pat.doctorName || prev.doctorName,
        doctorContact: pat.doctorContact || prev.doctorContact
      }));
    } else {
      setForm(prev => ({ ...prev, patientId: selectedId }));
    }
  };

  // Submit new emergency request
  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!form.patientId) {
      toast.error('Please select an authorized patient');
      return;
    }

    if (form.unitsRequired < 1) {
      toast.error('Units required must be at least 1');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        patientId: form.patientId,
        bloodGroup: form.bloodGroup,
        rhFactor: form.bloodGroup.includes('POSITIVE') ? 'POSITIVE' : 'NEGATIVE',
        componentType: form.componentType,
        unitsRequired: Number(form.unitsRequired),
        severity: form.severity,
        requiredImmediately: Boolean(form.requiredImmediately),
        emergencyType: form.emergencyType,
        incidentDetails: form.incidentDetails || undefined,
        hospitalLocation: form.hospitalLocation || undefined,
        doctorName: form.doctorName || undefined,
        doctorContact: form.doctorContact || undefined,
        contactPerson: form.contactPerson || undefined,
        contactPhone: form.contactPhone || undefined
      };

      await createEmergencyRequest(payload);
      toast.success('Emergency requisition dispatched to central network');
      setIsCreateOpen(false);
      setForm(initialFormState);
      await loadRequests();
    } catch (err) {
      console.error('Failed to create emergency request', err);
      const msg = err.response?.data?.message || 'Error submitting emergency requisition';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Escalate emergency request
  const handleEscalate = async (emergencyId) => {
    if (!window.confirm('Trigger immediate escalation for this emergency request? Blood bank coordinators will receive priority alert.')) {
      return;
    }

    setActionInProgress(true);
    try {
      await escalateEmergencyRequest(emergencyId);
      toast.success('Emergency request successfully escalated');
      await loadRequests();
      if (selectedRequest && selectedRequest._id === emergencyId) {
        setSelectedRequest(prev => ({ ...prev, alertStatus: 'IN_PROGRESS' }));
      }
    } catch (err) {
      console.error('Failed to escalate emergency request', err);
      toast.error(err.response?.data?.message || 'Failed to escalate emergency');
    } finally {
      setActionInProgress(false);
    }
  };

  // Cancel emergency request
  const handleCancel = async (emergencyId) => {
    if (!window.confirm('Are you sure you want to cancel this emergency request? This will revoke pending emergency reservations.')) {
      return;
    }

    setActionInProgress(true);
    try {
      await updateEmergencyRequestStatus(emergencyId, { status: 'CANCELLED' });
      toast.success('Emergency request marked CANCELLED');
      await loadRequests();
      if (selectedRequest && selectedRequest._id === emergencyId) {
        setSelectedRequest(prev => ({ ...prev, status: 'CANCELLED' }));
      }
    } catch (err) {
      console.error('Failed to cancel emergency request', err);
      toast.error(err.response?.data?.message || 'Failed to cancel emergency request');
    } finally {
      setActionInProgress(false);
    }
  };

  // Filtered requests
  const filteredRequests = useMemo(() => {
    return requests.filter(req => {
      const matchesSearch = !searchTerm || 
        req.emergencyCode?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        req.patientId?.patientCode?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        req.patientId?.firstName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        req.patientId?.lastName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        req.doctorName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        req.incidentDetails?.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesStatus = statusFilter === 'ALL' || req.status === statusFilter;
      const matchesSeverity = severityFilter === 'ALL' || req.severity === severityFilter;

      return matchesSearch && matchesStatus && matchesSeverity;
    });
  }, [requests, searchTerm, statusFilter, severityFilter]);

  // Operational metrics
  const metrics = useMemo(() => {
    const active = requests.filter(r => 
      ['OPEN', 'MATCHING'].includes(r.status) && ['CRITICAL', 'HIGH'].includes(r.severity)
    );
    const escalated = requests.filter(r => r.alertStatus === 'IN_PROGRESS');
    const fulfilled = requests.filter(r => r.status === 'FULFILLED');
    const totalUnitsActive = active.reduce((acc, curr) => acc + (curr.unitsRequired || 0), 0);

    return {
      activeCount: active.length,
      escalatedCount: escalated.length,
      fulfilledCount: fulfilled.length,
      totalUnitsActive
    };
  }, [requests]);

  // Real-time ML shortage forecast context synced to highest-priority active STAT request
  const priorityRequest = useMemo(() => {
    return (
      requests.find((r) => ['OPEN', 'MATCHING'].includes(r.status) && r.severity === 'CRITICAL') ||
      requests.find((r) => ['OPEN', 'MATCHING'].includes(r.status)) ||
      requests[0] ||
      null
    );
  }, [requests]);

  const priorityBg = priorityRequest?.bloodGroup;
  const priorityComp = priorityRequest?.componentType;

  const pageMlContext = useMemo(() => {
    const now = new Date();
    return {
      blood_group: BLOOD_GROUP_MAP[priorityBg] || 'O+',
      blood_component: ML_COMPONENT_MAP[priorityComp] || 'PRBC',
      month: now.toLocaleString('en-US', { month: 'long' }),
      dayofweek: (now.getDay() + 6) % 7,
    };
  }, [priorityBg, priorityComp]);

  const selectedBg = selectedRequest?.bloodGroup;
  const selectedComp = selectedRequest?.componentType;

  const selectedMlContext = useMemo(() => {
    const now = new Date();
    return {
      blood_group: BLOOD_GROUP_MAP[selectedBg] || 'O+',
      blood_component: ML_COMPONENT_MAP[selectedComp] || 'PRBC',
      month: now.toLocaleString('en-US', { month: 'long' }),
      dayofweek: (now.getDay() + 6) % 7,
    };
  }, [selectedBg, selectedComp]);

  const renderStatusBadge = (status) => {
    switch (status) {
      case 'OPEN':
        return (
          <Badge variant="coral" className="text-[10px] py-0.5 animate-pulse">
            <Flame className="w-3 h-3 mr-1" /> OPEN STAT
          </Badge>
        );
      case 'MATCHING':
        return (
          <Badge variant="warning" className="text-[10px] py-0.5">
            <Clock className="w-3 h-3 mr-1" /> MATCHING
          </Badge>
        );
      case 'PARTIALLY_FULFILLED':
        return (
          <Badge variant="teal" className="text-[10px] py-0.5">
            PARTIAL
          </Badge>
        );
      case 'FULFILLED':
        return (
          <Badge variant="success" className="text-[10px] py-0.5">
            <CheckCircle2 className="w-3 h-3 mr-1" /> FULFILLED
          </Badge>
        );
      case 'CLOSED':
        return (
          <Badge variant="navy" className="text-[10px] py-0.5">
            CLOSED
          </Badge>
        );
      case 'CANCELLED':
        return (
          <Badge variant="secondary" className="text-[10px] py-0.5 text-slate-500">
            CANCELLED
          </Badge>
        );
      default:
        return <Badge variant="secondary" className="text-[10px] py-0.5">{status}</Badge>;
    }
  };

  const renderSeverityBadge = (severity) => {
    if (severity === 'CRITICAL') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black bg-rose-50 text-[#F06464] border border-rose-200 uppercase tracking-wide">
          <ShieldAlert className="w-3 h-3 text-[#F06464]" /> CRITICAL
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 uppercase tracking-wide">
        HIGH PRIORITY
      </span>
    );
  };

  const queuedIdsForSelected = selectedRequest
    ? notifiedByRequest[selectedRequest._id] || []
    : [];

  return (
    <div className="space-y-6">
      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[#E2E8F0]">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-black text-[#142B4A] tracking-tight">Emergency Requests</h1>
            {metrics.activeCount > 0 ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-[#F06464] border border-rose-200 animate-pulse">
                <Flame className="w-3.5 h-3.5" /> {metrics.activeCount} STAT Active
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5" /> All Clear
              </span>
            )}
          </div>
          <p className="text-xs text-[#64748B] mt-1">
            STAT life-threatening blood component requisitions with priority regional dispatch
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            onClick={loadRequests}
            className="rounded-xl border-[#E2E8F0] text-[#142B4A] hover:bg-slate-50 flex items-center gap-1.5 text-xs font-semibold py-2"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#64748B]" /> Refresh
          </Button>
          <Button
            onClick={() => setIsCreateOpen(true)}
            className="rounded-xl bg-[#F06464] hover:bg-rose-600 text-white shadow-sm flex items-center gap-1.5 text-xs font-bold py-2 px-3.5"
          >
            <Flame className="w-4 h-4" /> Create STAT Request
          </Button>
        </div>
      </div>

      {/* Operational KPI Bento Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Active STAT</span>
            <div className="w-7 h-7 rounded-lg bg-rose-50 text-[#F06464] flex items-center justify-center">
              <Flame className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#F06464]">{metrics.activeCount}</div>
          <div className="text-xs text-[#64748B] mt-0.5">Active emergency requisitions</div>
        </div>

        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Escalated In-Progress</span>
            <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
              <Clock className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-amber-700">{metrics.escalatedCount}</div>
          <div className="text-xs text-[#64748B] mt-0.5">Coordinator alert active</div>
        </div>

        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Active Units Demanded</span>
            <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#0D9488] flex items-center justify-center">
              <Droplet className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#0D9488]">{metrics.totalUnitsActive} u</div>
          <div className="text-xs text-[#64748B] mt-0.5">Units required immediately</div>
        </div>

        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Fulfilled STAT</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-emerald-700">{metrics.fulfilledCount}</div>
          <div className="text-xs text-[#64748B] mt-0.5">Successfully transfused / delivered</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
          <input
            type="text"
            placeholder="Search emergency code, patient, doctor..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3.5 py-2 text-xs bg-slate-50 border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488] text-[#172B4D] placeholder-[#64748B]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          <div className="flex items-center gap-1.5 text-xs text-[#64748B]">
            <Filter className="w-3.5 h-3.5" />
            <span>Severity:</span>
          </div>
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-[#E2E8F0] rounded-lg px-2.5 py-1.5 font-medium text-[#172B4D] focus:outline-none focus:border-[#0D9488]"
          >
            <option value="ALL">All Severities</option>
            <option value="CRITICAL">Critical (STAT)</option>
            <option value="HIGH">High Priority</option>
          </select>

          <div className="flex items-center gap-1.5 text-xs text-[#64748B] ml-2">
            <span>Status:</span>
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-[#E2E8F0] rounded-lg px-2.5 py-1.5 font-medium text-[#172B4D] focus:outline-none focus:border-[#0D9488]"
          >
            <option value="ALL">All Statuses</option>
            <option value="OPEN">Open STAT</option>
            <option value="MATCHING">Matching</option>
            <option value="PARTIALLY_FULFILLED">Partially Fulfilled</option>
            <option value="FULFILLED">Fulfilled</option>
            <option value="CLOSED">Closed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Main Table / Content Section */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden shadow-xs">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center">
            <LoadingSpinner size="lg" />
            <p className="text-xs text-[#64748B] font-semibold mt-3 animate-pulse">Loading emergency requisitions...</p>
          </div>
        ) : error ? (
          <div className="p-8 text-center">
            <AlertCircle className="w-10 h-10 text-[#F06464] mx-auto mb-2" />
            <h3 className="text-sm font-bold text-[#142B4A]">Error Loading Emergencies</h3>
            <p className="text-xs text-[#64748B] mt-1 mb-4">{error}</p>
            <Button onClick={loadRequests} variant="outline" className="text-xs">Retry</Button>
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-3 text-[#64748B]">
              <Flame className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-[#142B4A]">No Emergency Requisitions Found</h3>
            <p className="text-xs text-[#64748B] max-w-md mx-auto mt-1 mb-4">
              {searchTerm || statusFilter !== 'ALL' || severityFilter !== 'ALL'
                ? 'No emergency requests match your active filters. Clear search or reset filters to view all records.'
                : 'No emergency requests have been logged by this hospital. Regional emergency blood dispatch is standing by in ready state.'}
            </p>
            <Button
              onClick={() => setIsCreateOpen(true)}
              className="rounded-xl bg-[#F06464] hover:bg-rose-600 text-white text-xs font-bold py-2 px-4 inline-flex items-center gap-1.5"
            >
              <Flame className="w-4 h-4" /> Create STAT Request
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-slate-50/75 text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
                  <th className="py-3 px-4">Emergency Code</th>
                  <th className="py-3 px-4">Patient Reference</th>
                  <th className="py-3 px-4">Blood & Component</th>
                  <th className="py-3 px-4">Units</th>
                  <th className="py-3 px-4">Severity</th>
                  <th className="py-3 px-4">Timing</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-xs">
                {filteredRequests.map((req) => {
                  const bg = BLOOD_GROUP_MAP[req.bloodGroup] || req.bloodGroup?.replace('_POSITIVE', '+')?.replace('_NEGATIVE', '-') || 'O+';
                  const comp = COMPONENT_LABELS[req.componentType] || req.componentType;
                  const patientName = req.patientId 
                    ? `${req.patientId.firstName || ''} ${req.patientId.lastName || ''}`.trim()
                    : 'Authorized Inpatient';
                  const patientCode = req.patientId?.patientCode || 'PAT-RECORD';

                  const canEscalate = ['OPEN', 'MATCHING'].includes(req.status) && req.alertStatus !== 'IN_PROGRESS';
                  const canCancel = ['OPEN', 'MATCHING'].includes(req.status);

                  return (
                    <tr key={req._id} className="hover:bg-slate-50/60 transition-colors">
                      {/* Emergency Code */}
                      <td className="py-3.5 px-4 font-mono font-bold text-[#142B4A]">
                        <div className="flex flex-col">
                          <span>{req.emergencyCode}</span>
                          {req.bloodRequestId?.requestCode && (
                            <span className="text-[10px] font-normal text-[#64748B]">
                              Req: {req.bloodRequestId.requestCode}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Patient Reference */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col">
                          <span className="font-bold text-[#172B4D]">{patientName}</span>
                          <span className="text-[11px] text-[#64748B] font-mono">{patientCode}</span>
                        </div>
                      </td>

                      {/* Blood & Component */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#142B4A] bg-slate-100 px-1.5 py-0.5 rounded text-[11px] border border-[#E2E8F0]">
                            {bg}
                          </span>
                          <span className="text-xs text-[#64748B] truncate max-w-[150px]">
                            {comp}
                          </span>
                        </div>
                      </td>

                      {/* Units */}
                      <td className="py-3.5 px-4">
                        <span className="font-mono font-bold text-[#0D9488] bg-teal-50 px-2 py-0.5 rounded text-xs border border-teal-200">
                          {req.unitsRequired} u
                        </span>
                      </td>

                      {/* Severity */}
                      <td className="py-3.5 px-4">
                        {renderSeverityBadge(req.severity)}
                      </td>

                      {/* Timing */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col">
                          {req.requiredImmediately ? (
                            <span className="inline-flex items-center gap-1 font-bold text-[#F06464] text-[11px]">
                              <Flame className="w-3 h-3" /> STAT Immediate
                            </span>
                          ) : (
                            <span className="text-[11px] text-[#64748B]">Standard Priority</span>
                          )}
                          <span className="text-[10px] text-[#64748B]">
                            {req.createdAt ? new Date(req.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                          </span>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col gap-1">
                          {renderStatusBadge(req.status)}
                          {req.alertStatus === 'IN_PROGRESS' && (
                            <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.2 rounded w-fit border border-amber-200">
                              Escalated
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => {
                              setSelectedRequest(req);
                              setIsDetailOpen(true);
                            }}
                            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#142B4A] hover:bg-slate-100 transition-colors"
                            title="View Emergency Details"
                          >
                            <FileText className="w-4 h-4" />
                          </button>

                          {canEscalate && (
                            <button
                              onClick={() => handleEscalate(req._id)}
                              disabled={actionInProgress}
                              className="px-2 py-1 rounded-lg text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition-colors flex items-center gap-1"
                              title="Escalate Emergency"
                            >
                              <ArrowUpRight className="w-3 h-3" /> Escalate
                            </button>
                          )}

                          {canCancel && (
                            <button
                              onClick={() => handleCancel(req._id)}
                              disabled={actionInProgress}
                              className="px-2 py-1 rounded-lg text-[10px] font-semibold text-[#F06464] hover:bg-rose-50 transition-colors"
                              title="Cancel Request"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Additive Real-Time ML Emergency Supply Forecast */}
      <div data-testid="emergency-ml-insights">
        <MlInsightsCard
          apiClient={api}
          title={
            priorityRequest
              ? `Regional Shortage Forecast (${priorityRequest.emergencyCode})`
              : 'Regional Emergency Supply Forecast'
          }
          showModelTelemetry={false}
          context={pageMlContext}
        />
      </div>

      {/* Modal: Create STAT Emergency Request */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title="Create STAT Emergency Request"
        description="Life-threatening emergency blood requisition triggering priority central network dispatch."
        className="max-w-2xl"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4 pt-2">
          {/* Patient Selector */}
          <div>
            <label className="block text-xs font-bold text-[#142B4A] uppercase tracking-wider mb-1.5">
              Select Patient *
            </label>
            {patients.length > 0 ? (
              <Select
                required
                disabled={patientsLoading}
                value={form.patientId}
                onChange={handlePatientSelect}
                className="w-full text-xs font-semibold"
              >
                {patients.map(p => (
                  <option key={p._id} value={p._id}>
                    {p.firstName} {p.lastName} — Code: {p.patientCode || p._id?.slice(-6)?.toUpperCase()} {p.bloodGroup ? `(${BLOOD_GROUP_MAP[p.bloodGroup] || p.bloodGroup})` : ''} {p.ward ? `[${p.ward}]` : ''}
                  </option>
                ))}
              </Select>
            ) : (
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-800 flex items-center justify-between">
                <span>No inpatient records found for this hospital.</span>
                <Link to="/hospital/patients" className="font-bold text-[#0D9488] hover:underline">
                  Register Patient
                </Link>
              </div>
            )}
          </div>

          {/* Blood Group and Component */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#142B4A] uppercase tracking-wider mb-1.5">
                Blood Group *
              </label>
              <Select
                value={form.bloodGroup}
                onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                className="w-full text-xs font-semibold"
              >
                <option value="O_POSITIVE">O Positive (O+)</option>
                <option value="O_NEGATIVE">O Negative (O-)</option>
                <option value="A_POSITIVE">A Positive (A+)</option>
                <option value="A_NEGATIVE">A Negative (A-)</option>
                <option value="B_POSITIVE">B Positive (B+)</option>
                <option value="B_NEGATIVE">B Negative (B-)</option>
                <option value="AB_POSITIVE">AB Positive (AB+)</option>
                <option value="AB_NEGATIVE">AB Negative (AB-)</option>
              </Select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#142B4A] uppercase tracking-wider mb-1.5">
                Component Required *
              </label>
              <Select
                value={form.componentType}
                onChange={(e) => setForm({ ...form, componentType: e.target.value })}
                className="w-full text-xs font-semibold"
              >
                <option value="PRBC">Packed Red Blood Cells (PRBC)</option>
                <option value="WHOLE_BLOOD">Whole Blood</option>
                <option value="PLATELETS">Platelets (RDP/SDP)</option>
                <option value="PLASMA">Fresh Frozen Plasma (FFP)</option>
                <option value="CRYOPRECIPITATE">Cryoprecipitate</option>
              </Select>
            </div>
          </div>

          {/* Units Required & Severity */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#142B4A] uppercase tracking-wider mb-1.5">
                Units Required *
              </label>
              <Input
                type="number"
                min="1"
                max="20"
                required
                value={form.unitsRequired}
                onChange={(e) => setForm({ ...form, unitsRequired: parseInt(e.target.value, 10) || 1 })}
                className="text-xs font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#142B4A] uppercase tracking-wider mb-1.5">
                Severity Level *
              </label>
              <Select
                value={form.severity}
                onChange={(e) => setForm({ ...form, severity: e.target.value })}
                className="w-full text-xs font-bold text-[#F06464]"
              >
                <option value="CRITICAL">CRITICAL (Immediate Life Threat)</option>
                <option value="HIGH">HIGH (Urgent Surgical / ICU Intervention)</option>
              </Select>
            </div>
          </div>

          {/* Emergency Indication Type & Hospital Ward */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#142B4A] uppercase tracking-wider mb-1.5">
                Clinical Indication *
              </label>
              <Select
                value={form.emergencyType}
                onChange={(e) => setForm({ ...form, emergencyType: e.target.value })}
                className="w-full text-xs"
              >
                {EMERGENCY_TYPES.map(type => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </Select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#142B4A] uppercase tracking-wider mb-1.5">
                Delivery Location / Ward
              </label>
              <Input
                type="text"
                placeholder="e.g. Trauma Bay 2 / OT 3"
                value={form.hospitalLocation}
                onChange={(e) => setForm({ ...form, hospitalLocation: e.target.value })}
                className="text-xs"
              />
            </div>
          </div>

          {/* Attending Physician & Contact */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#142B4A] uppercase tracking-wider mb-1.5">
                Attending Physician
              </label>
              <Input
                type="text"
                placeholder="Dr. Full Name"
                value={form.doctorName}
                onChange={(e) => setForm({ ...form, doctorName: e.target.value })}
                className="text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#142B4A] uppercase tracking-wider mb-1.5">
                Physician Direct Line / Mobile
              </label>
              <Input
                type="text"
                placeholder="Direct contact phone"
                value={form.doctorContact}
                onChange={(e) => setForm({ ...form, doctorContact: e.target.value })}
                className="text-xs"
              />
            </div>
          </div>

          {/* Clinical Incident Notes */}
          <div>
            <label className="block text-xs font-bold text-[#142B4A] uppercase tracking-wider mb-1.5">
              Incident & Transfusion Notes
            </label>
            <textarea
              rows={2}
              placeholder="Clinical context, estimated blood loss, cross-match status..."
              value={form.incidentDetails}
              onChange={(e) => setForm({ ...form, incidentDetails: e.target.value })}
              className="w-full text-xs p-2.5 bg-slate-50 border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
            />
          </div>

          {/* Protocol Warning */}
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 flex items-start gap-2.5 text-xs text-rose-800">
            <AlertTriangle className="w-4 h-4 text-[#F06464] shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Protocol Acknowledgment:</span> Submitting this requisition immediately notifies regional cold-chain dispatch and flags the inventory. Reserve only for genuine clinical emergencies.
            </div>
          </div>

          {/* Modal Actions */}
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsCreateOpen(false)}
              className="text-xs font-semibold py-2 px-4"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting || patients.length === 0}
              className="bg-[#F06464] hover:bg-rose-600 text-white text-xs font-bold py-2 px-5 shadow-sm"
            >
              {submitting ? 'Dispatching...' : 'Dispatch Emergency Requisition'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: View Full Emergency Details */}
      {selectedRequest && (
        <Modal
          isOpen={isDetailOpen}
          onClose={() => {
            setIsDetailOpen(false);
            setSelectedRequest(null);
          }}
          title={`Emergency Dossier — ${selectedRequest.emergencyCode}`}
          description="Verified clinical requisition, ML-ranked donor matches, and dispatch timeline."
          className="max-w-2xl"
        >
          <div className="space-y-4 pt-1 text-xs">
            {/* Status & Severity Row */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-[#E2E8F0]">
              <div>
                <span className="text-[10px] font-bold uppercase text-[#64748B] block mb-1">Status</span>
                {renderStatusBadge(selectedRequest.status)}
              </div>
              <div className="text-right">
                <span className="text-[10px] font-bold uppercase text-[#64748B] block mb-1">Severity</span>
                {renderSeverityBadge(selectedRequest.severity)}
              </div>
            </div>

            {/* Patient & Blood Component Specs */}
            <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 border border-[#E2E8F0]">
              <div>
                <span className="text-[10px] font-bold uppercase text-[#64748B] block">Patient</span>
                <span className="font-bold text-[#142B4A]">
                  {selectedRequest.patientId?.firstName} {selectedRequest.patientId?.lastName}
                </span>
                <span className="text-[11px] text-[#64748B] block font-mono">
                  {selectedRequest.patientId?.patientCode || 'PAT-RECORD'}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-[#64748B] block">Blood & Component</span>
                <span className="font-bold text-[#0D9488]">
                  {BLOOD_GROUP_MAP[selectedRequest.bloodGroup] || selectedRequest.bloodGroup} — {selectedRequest.unitsRequired} Units
                </span>
                <span className="text-[11px] text-[#64748B] block truncate">
                  {COMPONENT_LABELS[selectedRequest.componentType] || selectedRequest.componentType}
                </span>
              </div>
            </div>

            {/* Clinical Indication & Ward */}
            <div className="space-y-1.5 p-3 rounded-xl bg-slate-50 border border-[#E2E8F0]">
              <span className="text-[10px] font-bold uppercase text-[#64748B] block">Clinical Details</span>
              <p className="font-semibold text-[#172B4D]">{selectedRequest.emergencyType || 'STAT Transfusion'}</p>
              {selectedRequest.incidentDetails && (
                <p className="text-[#64748B] text-[11px] italic mt-1">{selectedRequest.incidentDetails}</p>
              )}
              {selectedRequest.hospitalLocation && (
                <p className="text-[11px] text-[#142B4A] mt-1 font-medium">
                  Ward / Location: <span className="font-semibold">{selectedRequest.hospitalLocation}</span>
                </p>
              )}
            </div>

            {/* Doctor Info */}
            {(selectedRequest.doctorName || selectedRequest.doctorContact) && (
              <div className="p-3 rounded-xl bg-slate-50 border border-[#E2E8F0] flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase text-[#64748B] block">Attending Doctor</span>
                  <span className="font-bold text-[#142B4A]">{selectedRequest.doctorName || 'Not recorded'}</span>
                </div>
                {selectedRequest.doctorContact && (
                  <span className="text-xs font-mono text-[#0D9488] font-bold">
                    {selectedRequest.doctorContact}
                  </span>
                )}
              </div>
            )}

            {/* Matched Eligible Donors & Dispatch Queue */}
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-extrabold text-[#142B4A]">
                    Matched Compatible Donors (ML Ranked)
                  </h4>
                  <p className="text-[11px] text-[#64748B]">
                    Eligible for {BLOOD_GROUP_MAP[selectedRequest.bloodGroup] || 'recipient'} transfusion • Session queue only (no SMS/email gateway wired)
                  </p>
                </div>
                {matchedDonors.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleQueueTopMatches(selectedRequest._id)}
                    className="text-[11px] h-7 px-2.5 gap-1 border-teal-200 text-[#0D9488] hover:bg-teal-50"
                  >
                    <Bell className="w-3 h-3" /> Queue Top {Math.min(matchedDonors.length, 3)}
                  </Button>
                )}
              </div>

              {matchingLoading ? (
                <div className="py-4 text-center text-[11px] text-[#64748B]">
                  Ranking compatible available donors...
                </div>
              ) : matchedDonors.length === 0 ? (
                <div className="p-3 rounded-lg bg-slate-50 text-[11px] text-[#64748B]">
                  No compatible available donors returned for this request. Use Escalate Alert to notify regional coordinators.
                </div>
              ) : (
                <div className="divide-y divide-[#E2E8F0] max-h-52 overflow-y-auto">
                  {matchedDonors.map((donor) => {
                    const isQueued = queuedIdsForSelected.includes(donor._id);
                    return (
                      <div
                        key={donor._id}
                        className="py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-[#142B4A] truncate">
                              {donor.displayName || 'Voluntary Donor'}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 font-bold text-[10px]">
                              {donor.bloodGroupLabel}
                            </span>
                            {donor.mlScore && (
                              <DonorMatchBadge
                                availabilityProbability={donor.mlScore.availabilityProbability}
                                combinedScore={donor.mlScore.combinedScore}
                                fallback={matchingFallback}
                              />
                            )}
                          </div>
                          <div className="text-[11px] text-[#64748B] flex items-center gap-2 mt-0.5">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-[#0D9488]" />
                              {donor.city || 'Location on file'}
                            </span>
                            <span>• {donor.totalDonations || 0} donations</span>
                          </div>
                        </div>

                        <Button
                          type="button"
                          size="sm"
                          variant={isQueued ? 'outline' : 'primary'}
                          disabled={isQueued}
                          onClick={() =>
                            handleQueueDonorAlert(
                              selectedRequest._id,
                              donor._id,
                              donor.displayName
                            )
                          }
                          className="text-[11px] h-7 px-2.5 shrink-0"
                        >
                          {isQueued ? 'Queued' : 'Queue Alert'}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Additive Per-Request ML Shortage Check */}
            <div data-testid="emergency-detail-ml-insights">
              <MlInsightsCard
                apiClient={api}
                title="Live Supply Check for This STAT Request"
                showModelTelemetry={false}
                context={selectedMlContext}
              />
            </div>

            {/* Verified Timestamp */}
            <div className="text-[11px] text-[#64748B] flex items-center justify-between pt-1">
              <span>Logged at: {new Date(selectedRequest.createdAt).toLocaleString()}</span>
              {selectedRequest.bloodRequestId?.requestCode && (
                <span className="font-mono text-[#142B4A] font-semibold">
                  Linked: {selectedRequest.bloodRequestId.requestCode}
                </span>
              )}
            </div>

            {/* Detail Modal Action Footer */}
            <div className="pt-2 flex items-center justify-end gap-2">
              {['OPEN', 'MATCHING'].includes(selectedRequest.status) && selectedRequest.alertStatus !== 'IN_PROGRESS' && (
                <Button
                  onClick={() => handleEscalate(selectedRequest._id)}
                  disabled={actionInProgress}
                  className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold py-1.5 px-3"
                >
                  Escalate Alert
                </Button>
              )}
              <Button
                variant="outline"
                onClick={() => {
                  setIsDetailOpen(false);
                  setSelectedRequest(null);
                }}
                className="text-xs font-semibold py-1.5 px-4"
              >
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default EmergencyRequests;