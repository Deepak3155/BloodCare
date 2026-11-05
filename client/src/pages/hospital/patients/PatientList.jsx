import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { 
  Users, 
  UserPlus, 
  Search, 
  Filter, 
  ShieldCheck, 
  PlusSquare, 
  Activity, 
  FileText, 
  RefreshCw, 
  AlertCircle, 
  Flame 
} from 'lucide-react';
import { getPatients, createPatient } from '../../../features/patient/services/patientApi';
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

const WARDS = [
  'Intensive Care Unit (ICU)',
  'Emergency & Trauma (ER)',
  'Cardiothoracic Surgery',
  'Oncology / Hematology',
  'Maternity & Labor (OB/GYN)',
  'General Surgery',
  'Orthopedic Ward',
  'Pediatrics / NICU',
  'General Inpatient Ward'
];

export const PatientList = () => {
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Search & filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [bloodGroupFilter, setBloodGroupFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Modals & form state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const initialFormState = {
    firstName: '',
    lastName: '',
    medicalRecordNumber: '',
    dateOfBirth: '',
    gender: 'MALE',
    bloodGroup: 'O_POSITIVE',
    rhFactor: 'POSITIVE',
    ward: WARDS[0],
    room: 'Bed 01',
    doctorName: '',
    doctorContact: '',
    diagnosis: ''
  };

  const [form, setForm] = useState(initialFormState);

  // Load patients from API
  const loadPatients = useCallback(async () => {
    try {
      setError(null);
      const res = await getPatients({ limit: 100 });
      setPatients(res.data?.data?.items || []);
    } catch (err) {
      console.error('Failed to load patients', err);
      setError('Unable to retrieve authorized inpatient records. Please refresh.');
      toast.error('Failed to load patients');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPatients();
  }, [loadPatients]);

  // Handle Add Patient Submission
  const handleAddSubmit = async (e) => {
    e.preventDefault();
    if (!form.firstName.trim() || form.firstName.length < 2) {
      toast.error('First name must be at least 2 characters');
      return;
    }
    if (!form.lastName.trim() || form.lastName.length < 2) {
      toast.error('Last name must be at least 2 characters');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        gender: form.gender,
        bloodGroup: form.bloodGroup,
        rhFactor: form.bloodGroup.includes('POSITIVE') ? 'POSITIVE' : 'NEGATIVE',
        ward: form.ward || undefined,
        room: form.room || undefined,
        doctorName: form.doctorName.trim() || undefined,
        doctorContact: form.doctorContact.trim() || undefined,
        medicalRecordNumber: form.medicalRecordNumber.trim() || undefined,
        diagnosis: form.diagnosis.trim() || undefined
      };

      if (form.dateOfBirth) {
        payload.dateOfBirth = new Date(form.dateOfBirth).toISOString();
      }

      await createPatient(payload);
      toast.success('Patient admitted and registered successfully');
      setIsAddOpen(false);
      setForm(initialFormState);
      await loadPatients();
    } catch (err) {
      console.error('Failed to create patient', err);
      const msg = err.response?.data?.message || 'Error registering patient record';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Calculate age helper with strict boundary and anniversary checks
  const calculateAge = (dob) => {
    if (!dob) return 'N/A';
    const birthDate = new Date(dob);
    if (isNaN(birthDate.getTime())) return 'N/A';
    const today = new Date();
    if (birthDate > today) return 'N/A';
    
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age < 1 ? '< 1 yr' : `${age} yrs`;
  };

  // Filtered patients
  const filteredPatients = useMemo(() => {
    return patients.filter(p => {
      const term = searchTerm.toLowerCase();
      const fullName = `${p.firstName || ''} ${p.lastName || ''}`.toLowerCase();
      const code = (p.patientCode || '').toLowerCase();
      const mrn = (p.medicalRecordNumber || '').toLowerCase();
      const matchesSearch = !searchTerm || fullName.includes(term) || code.includes(term) || mrn.includes(term);

      const matchesBlood = bloodGroupFilter === 'ALL' || p.bloodGroup === bloodGroupFilter;
      const matchesStatus = statusFilter === 'ALL' || (p.status || 'ACTIVE') === statusFilter;

      return matchesSearch && matchesBlood && matchesStatus;
    });
  }, [patients, searchTerm, bloodGroupFilter, statusFilter]);

  // Operational metrics
  const metrics = useMemo(() => {
    const total = patients.length;
    const active = patients.filter(p => (p.status || 'ACTIVE') === 'ACTIVE').length;
    const verified = patients.filter(p => p.bloodGroupVerified).length;
    const icu = patients.filter(p => {
      const ward = (p.ward || '').toUpperCase();
      return ward.includes('ICU') || ward.includes('TRAUMA') || ward.includes('EMERGENCY');
    }).length;

    return { total, active, verified, icu };
  }, [patients]);

  return (
    <div className="space-y-6">
      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[#E2E8F0]">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-black text-[#142B4A] tracking-tight">Patients Management</h1>
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-teal-50 text-[#0D9488] border border-teal-200">
              {metrics.total} Inpatients
            </span>
          </div>
          <p className="text-xs text-[#64748B] mt-1">
            Authorized hospital inpatient registry for blood component cross-matching and transfusion tracking
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            onClick={loadPatients}
            className="rounded-xl border-[#E2E8F0] text-[#142B4A] hover:bg-slate-50 flex items-center gap-1.5 text-xs font-semibold py-2"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#64748B]" /> Refresh
          </Button>
          <Button
            onClick={() => setIsAddOpen(true)}
            className="rounded-xl bg-[#0D9488] hover:bg-teal-700 text-white shadow-sm flex items-center gap-1.5 text-xs font-bold py-2 px-3.5"
          >
            <UserPlus className="w-4 h-4" /> Register Patient
          </Button>
        </div>
      </div>

      {/* Operational KPI Bento Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Total Inpatients</span>
            <div className="w-7 h-7 rounded-lg bg-slate-100 text-[#142B4A] flex items-center justify-center">
              <Users className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#142B4A]">{metrics.total}</div>
          <div className="text-xs text-[#64748B] mt-0.5">Admitted under this hospital</div>
        </div>

        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Active Admissions</span>
            <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#0D9488] flex items-center justify-center">
              <Activity className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#0D9488]">{metrics.active}</div>
          <div className="text-xs text-[#64748B] mt-0.5">Currently occupying wards</div>
        </div>

        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Verified ABO/Rh</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <ShieldCheck className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-emerald-700">{metrics.verified}</div>
          <div className="text-xs text-[#64748B] mt-0.5">Lab-confirmed blood groups</div>
        </div>

        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">ICU & Critical Care</span>
            <div className="w-7 h-7 rounded-lg bg-rose-50 text-[#F06464] flex items-center justify-center">
              <Flame className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#F06464]">{metrics.icu}</div>
          <div className="text-xs text-[#64748B] mt-0.5">High transfusion acuity</div>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
          <input
            type="text"
            placeholder="Search patient name, MRN, code..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3.5 py-2 text-xs bg-slate-50 border border-[#E2E8F0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488] text-[#172B4D] placeholder-[#64748B]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          <div className="flex items-center gap-1.5 text-xs text-[#64748B]">
            <Filter className="w-3.5 h-3.5" />
            <span>Blood Group:</span>
          </div>
          <select
            value={bloodGroupFilter}
            onChange={(e) => setBloodGroupFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-[#E2E8F0] rounded-lg px-2.5 py-1.5 font-medium text-[#172B4D] focus:outline-none focus:border-[#0D9488]"
          >
            <option value="ALL">All Types</option>
            <option value="O_POSITIVE">O Positive (O+)</option>
            <option value="O_NEGATIVE">O Negative (O-)</option>
            <option value="A_POSITIVE">A Positive (A+)</option>
            <option value="A_NEGATIVE">A Negative (A-)</option>
            <option value="B_POSITIVE">B Positive (B+)</option>
            <option value="B_NEGATIVE">B Negative (B-)</option>
            <option value="AB_POSITIVE">AB Positive (AB+)</option>
            <option value="AB_NEGATIVE">AB Negative (AB-)</option>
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
            <option value="ACTIVE">Active Inpatients</option>
            <option value="DISCHARGED">Discharged</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>
      </div>

      {/* Patient Table */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden shadow-xs">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center">
            <LoadingSpinner size="lg" />
            <p className="text-xs text-[#64748B] font-semibold mt-3 animate-pulse">Loading inpatient records...</p>
          </div>
        ) : error ? (
          <div className="p-8 text-center">
            <AlertCircle className="w-10 h-10 text-[#F06464] mx-auto mb-2" />
            <h3 className="text-sm font-bold text-[#142B4A]">Error Loading Patients</h3>
            <p className="text-xs text-[#64748B] mt-1 mb-4">{error}</p>
            <Button onClick={loadPatients} variant="outline" className="text-xs">Retry</Button>
          </div>
        ) : filteredPatients.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-3 text-[#64748B]">
              <Users className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-[#142B4A]">No Patient Records Found</h3>
            <p className="text-xs text-[#64748B] max-w-md mx-auto mt-1 mb-4">
              {searchTerm || bloodGroupFilter !== 'ALL' || statusFilter !== 'ALL'
                ? 'No inpatient records match your current search criteria. Try clearing search or filters.'
                : 'No patients are currently admitted under this hospital. Register a new inpatient to begin blood component requisitions.'}
            </p>
            <Button
              onClick={() => setIsAddOpen(true)}
              className="rounded-xl bg-[#0D9488] hover:bg-teal-700 text-white text-xs font-bold py-2 px-4 inline-flex items-center gap-1.5"
            >
              <UserPlus className="w-4 h-4" /> Register First Patient
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-slate-50/75 text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
                  <th className="py-3 px-4">Patient Code</th>
                  <th className="py-3 px-4">Inpatient Name</th>
                  <th className="py-3 px-4">Demographics</th>
                  <th className="py-3 px-4">Blood Group</th>
                  <th className="py-3 px-4">Ward / Bed</th>
                  <th className="py-3 px-4">Attending Doctor</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-xs">
                {filteredPatients.map((p) => {
                  const bg = BLOOD_GROUP_MAP[p.bloodGroup] || p.bloodGroup?.replace('_POSITIVE', '+')?.replace('_NEGATIVE', '-') || 'Unknown';
                  const isVerified = p.bloodGroupVerified;
                  const patientStatus = p.status || 'ACTIVE';

                  return (
                    <tr key={p._id} className="hover:bg-slate-50/60 transition-colors">
                      {/* Patient Code */}
                      <td className="py-3.5 px-4 font-mono font-bold text-[#142B4A]">
                        <div className="flex flex-col">
                          <span>{p.patientCode || p._id.slice(-6).toUpperCase()}</span>
                          {p.medicalRecordNumber && (
                            <span className="text-[10px] text-[#64748B] font-mono">
                              MRN: {p.medicalRecordNumber}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Inpatient Name */}
                      <td className="py-3.5 px-4 font-bold text-[#172B4D]">
                        {p.firstName} {p.lastName}
                      </td>

                      {/* Demographics */}
                      <td className="py-3.5 px-4 text-[#64748B]">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-[#142B4A]">{p.gender || 'Not specified'}</span>
                          <span>•</span>
                          <span>{calculateAge(p.dateOfBirth)}</span>
                        </div>
                      </td>

                      {/* Blood Group */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-[#142B4A] bg-slate-100 px-2 py-0.5 rounded text-xs border border-[#E2E8F0]">
                            {bg}
                          </span>
                          {isVerified ? (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200" title="Lab Verified ABO/Rh">
                              <ShieldCheck className="w-3 h-3 text-emerald-600" /> Verified
                            </span>
                          ) : (
                            <span className="inline-flex items-center text-[10px] font-medium text-[#64748B] bg-slate-50 px-1.5 py-0.2 rounded border border-[#E2E8F0]" title="Preliminary reported type">
                              Pending Lab
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Ward & Bed */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col">
                          <span className="font-semibold text-[#142B4A] truncate max-w-[150px]">
                            {p.ward || 'General Ward'}
                          </span>
                          <span className="text-[10px] text-[#64748B]">
                            {p.room || 'Bed unassigned'}
                          </span>
                        </div>
                      </td>

                      {/* Attending Doctor */}
                      <td className="py-3.5 px-4 text-[#64748B]">
                        <div className="flex flex-col">
                          <span className="font-medium text-[#172B4D]">{p.doctorName || 'Attending Physician'}</span>
                          {p.doctorContact && (
                            <span className="text-[10px] text-[#64748B] font-mono">{p.doctorContact}</span>
                          )}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">
                        {patientStatus === 'ACTIVE' ? (
                          <Badge variant="teal" className="text-[10px] py-0.5">
                            ADMITTED
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[10px] py-0.5">
                            {patientStatus}
                          </Badge>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => {
                              setSelectedPatient(p);
                              setIsDetailOpen(true);
                            }}
                            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#142B4A] hover:bg-slate-100 transition-colors"
                            title="View Patient Dossier"
                          >
                            <FileText className="w-4 h-4" />
                          </button>

                          <Link
                            to="/hospital/requests/create"
                            state={{ preSelectedPatientId: p._id }}
                            className="px-2 py-1 rounded-lg text-[10px] font-bold bg-teal-50 text-[#0D9488] border border-teal-200 hover:bg-teal-100 transition-colors flex items-center gap-1"
                            title="Requisition Blood Component"
                          >
                            <PlusSquare className="w-3 h-3" /> Requisition
                          </Link>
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

      {/* Modal: Register Patient */}
      <Modal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        title="Register Inpatient"
        description="Add an authorized hospital patient record for transfusion cross-matching."
        className="max-w-2xl"
      >
        <form onSubmit={handleAddSubmit} className="space-y-4 pt-2">
          {/* Name Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#142B4A] uppercase tracking-wider mb-1.5">
                First Name *
              </label>
              <Input
                type="text"
                required
                minLength={2}
                placeholder="Patient first name"
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                className="text-xs font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#142B4A] uppercase tracking-wider mb-1.5">
                Last Name *
              </label>
              <Input
                type="text"
                required
                minLength={2}
                placeholder="Patient last name"
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                className="text-xs font-semibold"
              />
            </div>
          </div>

          {/* Demographics: DOB, Gender, MRN */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#142B4A] uppercase tracking-wider mb-1.5">
                Date of Birth
              </label>
              <Input
                type="date"
                max={new Date().toISOString().split('T')[0]}
                value={form.dateOfBirth}
                onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                className="text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#142B4A] uppercase tracking-wider mb-1.5">
                Gender *
              </label>
              <Select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                className="w-full text-xs font-semibold"
              >
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
              </Select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#142B4A] uppercase tracking-wider mb-1.5">
                MRN (Medical Record #)
              </label>
              <Input
                type="text"
                placeholder="e.g. MRN-90210"
                value={form.medicalRecordNumber}
                onChange={(e) => setForm({ ...form, medicalRecordNumber: e.target.value })}
                className="text-xs"
              />
            </div>
          </div>

          {/* Blood Group */}
          <div>
            <label className="block text-xs font-bold text-[#142B4A] uppercase tracking-wider mb-1.5">
              ABO / Rh Blood Group *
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

          {/* Ward & Bed Location */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#142B4A] uppercase tracking-wider mb-1.5">
                Admission Ward
              </label>
              <Select
                value={form.ward}
                onChange={(e) => setForm({ ...form, ward: e.target.value })}
                className="w-full text-xs"
              >
                {WARDS.map(w => (
                  <option key={w} value={w}>{w}</option>
                ))}
              </Select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#142B4A] uppercase tracking-wider mb-1.5">
                Room / Bed #
              </label>
              <Input
                type="text"
                placeholder="e.g. Room 304, Bed B"
                value={form.room}
                onChange={(e) => setForm({ ...form, room: e.target.value })}
                className="text-xs"
              />
            </div>
          </div>

          {/* Attending Physician */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#142B4A] uppercase tracking-wider mb-1.5">
                Attending Physician Name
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
                Physician Contact #
              </label>
              <Input
                type="text"
                placeholder="Extension or phone"
                value={form.doctorContact}
                onChange={(e) => setForm({ ...form, doctorContact: e.target.value })}
                className="text-xs"
              />
            </div>
          </div>

          {/* Primary Diagnosis */}
          <div>
            <label className="block text-xs font-bold text-[#142B4A] uppercase tracking-wider mb-1.5">
              Primary Diagnosis / Clinical Indication
            </label>
            <Input
              type="text"
              placeholder="e.g. Severe Chronic Anemia, Pre-op Coronary Bypass, Acute Trauma"
              value={form.diagnosis}
              onChange={(e) => setForm({ ...form, diagnosis: e.target.value })}
              className="text-xs"
            />
          </div>

          {/* Actions */}
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsAddOpen(false)}
              className="text-xs font-semibold py-2 px-4"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="bg-[#0D9488] hover:bg-teal-700 text-white text-xs font-bold py-2 px-5 shadow-sm"
            >
              {submitting ? 'Registering...' : 'Admit Patient'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: View Patient Dossier */}
      {selectedPatient && (
        <Modal
          isOpen={isDetailOpen}
          onClose={() => {
            setIsDetailOpen(false);
            setSelectedPatient(null);
          }}
          title={`Inpatient Dossier — ${selectedPatient.firstName} ${selectedPatient.lastName}`}
          description="Authorized hospital clinical record for transfusion management."
          className="max-w-lg"
        >
          <div className="space-y-4 pt-1 text-xs">
            {/* Header identifiers */}
            <div className="p-3 rounded-xl bg-slate-50 border border-[#E2E8F0] flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase text-[#64748B] block">Patient Identifier</span>
                <span className="font-mono font-bold text-sm text-[#142B4A]">
                  {selectedPatient.patientCode || selectedPatient._id.slice(-6).toUpperCase()}
                </span>
                {selectedPatient.medicalRecordNumber && (
                  <span className="text-[11px] text-[#64748B] block font-mono">
                    MRN: {selectedPatient.medicalRecordNumber}
                  </span>
                )}
              </div>
              <div className="text-right">
                <span className="text-[10px] font-bold uppercase text-[#64748B] block mb-1">Blood Type</span>
                <span className="font-bold text-base text-[#0D9488] bg-teal-50 px-2.5 py-0.5 rounded-lg border border-teal-200">
                  {BLOOD_GROUP_MAP[selectedPatient.bloodGroup] || selectedPatient.bloodGroup}
                </span>
              </div>
            </div>

            {/* Demographics & Admission Ward */}
            <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 border border-[#E2E8F0]">
              <div>
                <span className="text-[10px] font-bold uppercase text-[#64748B] block">Demographics</span>
                <span className="font-bold text-[#142B4A]">
                  {selectedPatient.gender || 'Unknown'} • {calculateAge(selectedPatient.dateOfBirth)}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-[#64748B] block">Ward & Bed</span>
                <span className="font-bold text-[#142B4A]">
                  {selectedPatient.ward || 'General Inpatient'}
                </span>
                <span className="text-[11px] text-[#64748B] block">
                  {selectedPatient.room || 'Bed 01'}
                </span>
              </div>
            </div>

            {/* Diagnosis / Indication */}
            <div className="p-3 rounded-xl bg-slate-50 border border-[#E2E8F0] space-y-1">
              <span className="text-[10px] font-bold uppercase text-[#64748B] block">Clinical Indication</span>
              <p className="font-semibold text-[#172B4D]">
                {selectedPatient.diagnosis || 'Active Inpatient Admission'}
              </p>
            </div>

            {/* Attending Physician */}
            {(selectedPatient.doctorName || selectedPatient.doctorContact) && (
              <div className="p-3 rounded-xl bg-slate-50 border border-[#E2E8F0] flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase text-[#64748B] block">Attending Physician</span>
                  <span className="font-bold text-[#142B4A]">{selectedPatient.doctorName || 'Hospital Attending'}</span>
                </div>
                {selectedPatient.doctorContact && (
                  <span className="text-xs font-mono text-[#0D9488] font-bold">
                    {selectedPatient.doctorContact}
                  </span>
                )}
              </div>
            )}

            {/* Modal Actions */}
            <div className="pt-2 flex items-center justify-end gap-2">
              <Link
                to="/hospital/requests/create"
                state={{ preSelectedPatientId: selectedPatient._id }}
                className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-[#0D9488] hover:bg-teal-700 text-white shadow-sm flex items-center gap-1.5"
              >
                <PlusSquare className="w-3.5 h-3.5" /> Requisition Blood
              </Link>
              <Button
                variant="outline"
                onClick={() => {
                  setIsDetailOpen(false);
                  setSelectedPatient(null);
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

export default PatientList;
