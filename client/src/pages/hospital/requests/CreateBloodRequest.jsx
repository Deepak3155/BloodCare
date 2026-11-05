import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { 
  ArrowLeft, 
  UserCircle2, 
  Activity, 
  Calendar, 
  Flame, 
  Stethoscope, 
  Info 
} from 'lucide-react';
import { createBloodRequest } from '../../../features/bloodRequests/services/bloodRequestApi';
import { getPatients } from '../../../features/patient/services/patientApi';
import { Card, CardContent } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Select } from '../../../components/ui/Select';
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

const COMPONENT_OPTIONS = [
  { value: 'PRBC', label: 'Packed Red Blood Cells (PRBC)' },
  { value: 'WHOLE_BLOOD', label: 'Whole Blood' },
  { value: 'PLATELETS', label: 'Platelets (RDP/SDP)' },
  { value: 'PLASMA', label: 'Fresh Frozen Plasma (FFP)' },
  { value: 'CRYOPRECIPITATE', label: 'Cryoprecipitate' }
];

const URGENCY_OPTIONS = [
  { value: 'ROUTINE', label: 'Routine (Standard dispatch - next day)' },
  { value: 'URGENT', label: 'Urgent (Within 4-6 hours)' },
  { value: 'CRITICAL', label: 'Critical / STAT (Immediate life-threatening need)' }
];

export const CreateBloodRequest = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const preSelectedPatientId = location.state?.preSelectedPatientId;

  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(false);
  const [patientsLoading, setPatientsLoading] = useState(true);

  // Form state
  const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];

  const [form, setForm] = useState({
    patientId: '',
    bloodGroup: 'O_POSITIVE',
    rhFactor: 'POSITIVE',
    componentType: 'PRBC',
    unitsRequested: 1,
    urgency: 'ROUTINE',
    requiredByDate: tomorrow,
    requiredByTime: '12:00',
    clinicalIndication: '',
    doctorName: '',
    doctorContact: '',
    requestNotes: ''
  });

  // Load patients and pre-select if available
  const loadPatients = useCallback(async () => {
    try {
      setPatientsLoading(true);
      const res = await getPatients({ limit: 100 });
      const items = res.data?.data?.items || [];
      setPatients(items);

      if (items.length > 0) {
        const target = (preSelectedPatientId && items.find(p => p._id === preSelectedPatientId)) || items[0];
        setForm(prev => ({
          ...prev,
          patientId: target._id,
          bloodGroup: target.bloodGroup || 'O_POSITIVE',
          rhFactor: target.rhFactor || (target.bloodGroup?.includes('NEGATIVE') ? 'NEGATIVE' : 'POSITIVE'),
          doctorName: target.doctorName || prev.doctorName,
          doctorContact: target.doctorContact || prev.doctorContact,
          clinicalIndication: target.diagnosis || prev.clinicalIndication
        }));
      }
    } catch (err) {
      console.error('Failed to load patients', err);
      toast.error('Unable to fetch authorized patients');
    } finally {
      setPatientsLoading(false);
    }
  }, [preSelectedPatientId]);

  useEffect(() => {
    loadPatients();
  }, [loadPatients]);

  // Handle patient dropdown change
  const handlePatientSelect = (e) => {
    const selectedId = e.target.value;
    const pat = patients.find(p => p._id === selectedId);
    if (pat) {
      setForm(prev => ({
        ...prev,
        patientId: selectedId,
        bloodGroup: pat.bloodGroup || prev.bloodGroup,
        rhFactor: pat.rhFactor || (pat.bloodGroup?.includes('NEGATIVE') ? 'NEGATIVE' : 'POSITIVE'),
        doctorName: pat.doctorName || prev.doctorName,
        doctorContact: pat.doctorContact || prev.doctorContact,
        clinicalIndication: pat.diagnosis || prev.clinicalIndication
      }));
    } else {
      setForm(prev => ({ ...prev, patientId: selectedId }));
    }
  };

  // Submit Blood Request
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.patientId) {
      toast.error('Please select an authorized inpatient');
      return;
    }

    if (form.unitsRequested < 1 || form.unitsRequested > 20) {
      toast.error('Units requested must be between 1 and 20');
      return;
    }

    // Construct valid requiredBy Date
    const dateTimeStr = `${form.requiredByDate}T${form.requiredByTime || '12:00'}:00`;
    const targetDate = new Date(dateTimeStr);
    if (isNaN(targetDate.getTime())) {
      toast.error('Please specify a valid required-by date and time');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        patientId: form.patientId,
        bloodGroup: form.bloodGroup,
        rhFactor: form.bloodGroup.includes('POSITIVE') ? 'POSITIVE' : 'NEGATIVE',
        componentType: form.componentType,
        unitsRequested: Number(form.unitsRequested),
        urgency: form.urgency,
        requiredBy: targetDate.toISOString(),
        clinicalIndication: form.clinicalIndication.trim() || undefined,
        doctorName: form.doctorName.trim() || undefined,
        requestNotes: form.requestNotes.trim() || undefined
      };

      await createBloodRequest(payload);
      toast.success('Blood component requisition submitted successfully');
      navigate('/hospital/requests');
    } catch (err) {
      console.error('Failed to submit requisition', err);
      const msg = err.response?.data?.message || 'Error submitting blood requisition';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const selectedPatientData = patients.find(p => p._id === form.patientId);

  return (
    <div className="space-y-6 max-w-3xl mx-auto pt-2 pb-12">
      {/* Navigation and Title */}
      <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
        <div>
          <Link 
            to="/hospital/requests" 
            className="inline-flex items-center text-xs font-semibold text-[#64748B] hover:text-[#142B4A] transition-colors mb-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5 mr-1" /> Back to Requisitions
          </Link>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-black text-[#142B4A] tracking-tight">Create Blood Request</h1>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-[#0D9488] border border-teal-200 uppercase tracking-wider">
              Requisition Order
            </span>
          </div>
          <p className="text-xs text-[#64748B] mt-0.5">
            Submit a clinically verified blood component requisition to the central blood bank
          </p>
        </div>
      </div>

      <Card className="border-[#E2E8F0] shadow-xs overflow-hidden bg-white rounded-xl">
        <CardContent className="p-0">
          <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6">
            
            {/* 1. Patient Selection Section */}
            <div className="space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center text-xs font-bold text-[#142B4A] uppercase tracking-wider">
                  <UserCircle2 className="w-4 h-4 mr-2 text-[#0D9488]" /> Inpatient Information
                </div>
                <Link to="/hospital/patients" className="text-xs font-bold text-[#0D9488] hover:underline">
                  + Register New Patient
                </Link>
              </div>

              <div>
                <Select
                  required
                  value={form.patientId}
                  onChange={handlePatientSelect}
                  disabled={patientsLoading}
                  className="rounded-xl border-[#E2E8F0] focus:border-[#0D9488] focus:ring-[#0D9488] py-2.5 text-xs font-semibold"
                >
                  <option value="" disabled>{patientsLoading ? "Loading authorized inpatients..." : "-- Select Inpatient --"}</option>
                  {patients.map(p => (
                    <option key={p._id} value={p._id}>
                      {p.firstName} {p.lastName} — Code: {p.patientCode || p._id?.slice(-6)?.toUpperCase()} {p.bloodGroup ? `[${BLOOD_GROUP_MAP[p.bloodGroup] || p.bloodGroup}]` : ''} {p.ward ? `(${p.ward})` : ''}
                    </option>
                  ))}
                </Select>
                {selectedPatientData && (
                  <div className="mt-2 p-2.5 rounded-lg bg-slate-50 border border-[#E2E8F0] flex flex-wrap items-center justify-between text-xs text-[#64748B] gap-2">
                    <div>
                      Inpatient: <span className="font-bold text-[#142B4A]">{selectedPatientData.firstName} {selectedPatientData.lastName}</span>
                      {selectedPatientData.ward && <span className="ml-2 font-medium">({selectedPatientData.ward})</span>}
                    </div>
                    <div>
                      Reported ABO/Rh: <span className="font-bold text-[#0D9488]">{BLOOD_GROUP_MAP[selectedPatientData.bloodGroup] || selectedPatientData.bloodGroup || 'Not specified'}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <hr className="border-[#E2E8F0]" />

            {/* 2. Blood & Component Section */}
            <div className="space-y-3.5">
              <div className="flex items-center text-xs font-bold text-[#142B4A] uppercase tracking-wider">
                <Activity className="w-4 h-4 mr-2 text-[#0D9488]" /> Blood Component Requirements
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#64748B] uppercase tracking-wider mb-1.5">
                    Required ABO / Rh Blood Group *
                  </label>
                  <Select
                    value={form.bloodGroup}
                    onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                    className="rounded-xl border-[#E2E8F0] focus:border-[#0D9488] py-2.5 text-xs font-semibold text-[#142B4A]"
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
                  <label className="block text-xs font-bold text-[#64748B] uppercase tracking-wider mb-1.5">
                    Component Type *
                  </label>
                  <Select
                    value={form.componentType}
                    onChange={(e) => setForm({ ...form, componentType: e.target.value })}
                    className="rounded-xl border-[#E2E8F0] focus:border-[#0D9488] py-2.5 text-xs font-semibold text-[#142B4A]"
                  >
                    {COMPONENT_OPTIONS.map(c => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </Select>
                </div>
              </div>
            </div>

            <hr className="border-[#E2E8F0]" />

            {/* 3. Units, Priority & Timing */}
            <div className="space-y-3.5">
              <div className="flex items-center text-xs font-bold text-[#142B4A] uppercase tracking-wider">
                <Calendar className="w-4 h-4 mr-2 text-[#0D9488]" /> Quantity, Urgency & Scheduling
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#64748B] uppercase tracking-wider mb-1.5">
                    Units Required (1-20) *
                  </label>
                  <Input
                    type="number"
                    min="1"
                    max="20"
                    required
                    value={form.unitsRequested}
                    onChange={(e) => setForm({ ...form, unitsRequested: parseInt(e.target.value, 10) || 1 })}
                    className="rounded-xl border-[#E2E8F0] focus:border-[#0D9488] text-xs font-bold text-[#142B4A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#64748B] uppercase tracking-wider mb-1.5">
                    Clinical Urgency *
                  </label>
                  <Select
                    value={form.urgency}
                    onChange={(e) => setForm({ ...form, urgency: e.target.value })}
                    className={`rounded-xl border-[#E2E8F0] text-xs font-bold ${
                      form.urgency === 'CRITICAL' 
                        ? 'text-[#F06464] bg-rose-50 border-rose-200' 
                        : form.urgency === 'URGENT' 
                          ? 'text-amber-700 bg-amber-50' 
                          : 'text-[#142B4A]'
                    }`}
                  >
                    {URGENCY_OPTIONS.map(u => (
                      <option key={u.value} value={u.value}>{u.label}</option>
                    ))}
                  </Select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#64748B] uppercase tracking-wider mb-1.5">
                    Required-By Date *
                  </label>
                  <Input
                    type="date"
                    required
                    min={new Date().toISOString().split('T')[0]}
                    value={form.requiredByDate}
                    onChange={(e) => setForm({ ...form, requiredByDate: e.target.value })}
                    className="rounded-xl border-[#E2E8F0] focus:border-[#0D9488] text-xs font-semibold text-[#142B4A]"
                  />
                </div>
              </div>

              {form.urgency === 'CRITICAL' && (
                <div className="flex items-start bg-rose-50 p-3 rounded-xl border border-rose-200 text-xs text-rose-800">
                  <Flame className="w-4 h-4 text-[#F06464] shrink-0 mt-0.5 mr-2" />
                  <div>
                    <span className="font-bold">STAT Emergency Priority Flagged:</span> This requisition bypasses routine order queues for immediate blood bank medical officer triage.
                  </div>
                </div>
              )}
            </div>

            <hr className="border-[#E2E8F0]" />

            {/* 4. Clinical Notes and Attending Physician */}
            <div className="space-y-3.5">
              <div className="flex items-center text-xs font-bold text-[#142B4A] uppercase tracking-wider">
                <Stethoscope className="w-4 h-4 mr-2 text-[#0D9488]" /> Clinical Notes & Physician
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#64748B] uppercase tracking-wider mb-1.5">
                    Attending Physician
                  </label>
                  <Input
                    type="text"
                    placeholder="Dr. Physician Name"
                    value={form.doctorName}
                    onChange={(e) => setForm({ ...form, doctorName: e.target.value })}
                    className="rounded-xl border-[#E2E8F0] focus:border-[#0D9488] text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#64748B] uppercase tracking-wider mb-1.5">
                    Clinical Indication / Diagnosis
                  </label>
                  <Input
                    type="text"
                    placeholder="e.g. Acute Trauma / Elective Surgery"
                    value={form.clinicalIndication}
                    onChange={(e) => setForm({ ...form, clinicalIndication: e.target.value })}
                    className="rounded-xl border-[#E2E8F0] focus:border-[#0D9488] text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#64748B] uppercase tracking-wider mb-1.5">
                  Requisition Notes / Instructions (Optional)
                </label>
                <Input
                  type="text"
                  placeholder="Special instructions, irradiation requests, or cross-match sample notes"
                  value={form.requestNotes}
                  onChange={(e) => setForm({ ...form, requestNotes: e.target.value })}
                  className="rounded-xl border-[#E2E8F0] focus:border-[#0D9488] text-xs"
                />
              </div>
            </div>

            {/* Submit Button */}
            <div className="pt-4 border-t border-[#E2E8F0] flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 text-xs text-[#64748B]">
                <Info className="w-3.5 h-3.5 text-[#0D9488]" />
                <span>Orders are verified against regional central blood bank inventory upon dispatch.</span>
              </div>
              <Button
                type="submit"
                disabled={loading || patients.length === 0}
                className="w-full sm:w-auto rounded-xl bg-[#0D9488] hover:bg-teal-700 text-white font-bold text-xs py-2.5 px-6 shadow-sm transition-all"
              >
                {loading ? 'Submitting Requisition...' : 'Submit Blood Requisition'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

export default CreateBloodRequest;
