import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getDonor, verifyDonor, updateDonorStatus, createDeferral } from '../../../features/donor/services/donorApi';
import { Shield, Ban, CheckCircle, ArrowLeft, Droplet } from 'lucide-react';
import { toast } from '../../../components/ui/Toast';
import { Button } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Modal';
import { Input } from '../../../components/ui/Input';
import { LoadingSpinner } from '../../../components/ui/LoadingSpinner';

const BLOOD_GROUPS = [
  'A_POSITIVE', 'A_NEGATIVE', 'B_POSITIVE', 'B_NEGATIVE',
  'AB_POSITIVE', 'AB_NEGATIVE', 'O_POSITIVE', 'O_NEGATIVE'
];

export default function DonorDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [donor, setDonor] = useState(null);
  const [loading, setLoading] = useState(true);

  // Modals / forms state
  const [showVerify, setShowVerify] = useState(false);
  const [showDefer, setShowDefer] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  
  const [verifyForm, setVerifyForm] = useState({ verificationStatus: 'VERIFIED', bloodGroup: '', rhFactor: 'POSITIVE' });
  const [deferForm, setDeferForm] = useState({ 
    deferralType: 'TEMPORARY', 
    reasonCode: 'LOW_IRON', 
    reason: 'Temporary low hemoglobin finding', 
    startDate: new Date().toISOString().slice(0, 16), 
    permanent: false, 
    endDate: '' 
  });

  const loadDonor = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getDonor(id);
      setDonor(res.data?.data?.profile || res.data?.data);
    } catch (err) { 
      console.error(err);
      toast.error('Failed to load donor profile dossier');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDonor();
  }, [loadDonor]);

  const handleVerify = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await verifyDonor(id, verifyForm);
      toast.success('Donor blood typing verification updated');
      setShowVerify(false);
      loadDonor();
    } catch (err) { 
      console.error(err);
      toast.error(err.response?.data?.message || 'Verification update failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDefer = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await createDeferral(id, {
        ...deferForm,
        startDate: new Date(deferForm.startDate).toISOString(),
        endDate: deferForm.permanent ? null : (deferForm.endDate ? new Date(deferForm.endDate).toISOString() : null)
      });
      toast.success('Clinical deferral applied to donor record');
      setShowDefer(false);
      loadDonor();
    } catch (err) { 
      console.error(err);
      toast.error(err.response?.data?.message || 'Deferral application failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (status) => {
    try {
      await updateDonorStatus(id, { donorStatus: status });
      toast.success(`Donor marked as ${status}`);
      loadDonor();
    } catch (err) { 
      console.error(err);
      toast.error(err.response?.data?.message || 'Status update failed');
    }
  };

  const formatBloodGroup = (bg) => {
    if (!bg) return 'Unverified';
    return bg.replace('_POSITIVE', '+').replace('_NEGATIVE', '-');
  };

  if (loading) {
    return (
      <div className="py-24 flex justify-center items-center">
        <LoadingSpinner text="Retrieving donor registry record..." />
      </div>
    );
  }

  if (!donor) {
    return (
      <div className="p-8 text-center bg-white rounded-xl border border-[#E2E8F0]">
        <p className="text-[#64748B]">Donor record not found or inaccessible.</p>
        <Button variant="outline" onClick={() => navigate('/admin/donors')} className="mt-4">
          Return to Registry
        </Button>
      </div>
    );
  }

  const donorUser = donor.user || donor.userId || {};
  const isEligible = donor.eligibility?.eligible;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <button 
        onClick={() => navigate('/admin/donors')} 
        className="inline-flex items-center text-xs font-semibold text-[#64748B] hover:text-[#142B4A] transition-colors"
      >
        <ArrowLeft className="w-4 h-4 mr-1.5" /> Back to Donor Registry
      </button>

      {/* Profile Header Dossier */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-[#E2E8F0]">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-rose-50 border border-rose-100 text-rose-700 flex items-center justify-center font-bold text-lg">
              {donorUser.firstName?.charAt(0) || 'D'}{donorUser.lastName?.charAt(0) || ''}
            </div>
            <div>
              <h2 className="text-2xl font-bold text-[#142B4A]">
                {donorUser.firstName} {donorUser.lastName}
              </h2>
              <p className="text-xs font-mono text-[#64748B]">
                Registry Code: <span className="font-bold text-[#172B4D]">{donor.donorCode}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {donor.verificationStatus !== 'VERIFIED' && (
              <Button 
                size="sm" 
                onClick={() => {
                  setVerifyForm({
                    verificationStatus: 'VERIFIED',
                    bloodGroup: donor.bloodGroup || 'O_POSITIVE',
                    rhFactor: donor.rhFactor || 'POSITIVE'
                  });
                  setShowVerify(true);
                }} 
                className="bg-[#0D9488] hover:bg-[#0b7a6f] text-white"
              >
                <Shield className="w-3.5 h-3.5 mr-1.5" /> Verify Typing
              </Button>
            )}
            <Button 
              size="sm" 
              variant="outline" 
              onClick={() => setShowDefer(true)} 
              className="border-amber-300 text-amber-700 hover:bg-amber-50"
            >
              <Ban className="w-3.5 h-3.5 mr-1.5" /> Apply Deferral
            </Button>
            {donor.donorStatus === 'DEFERRED' && (
              <Button 
                size="sm" 
                onClick={() => handleStatusChange('ACTIVE')} 
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <CheckCircle className="w-3.5 h-3.5 mr-1.5" /> Reactivate
              </Button>
            )}
          </div>
        </div>

        {/* Breakdown Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6">
          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#142B4A]">
              Biological & Registry Profile
            </h3>
            <div className="bg-[#F5F7FA] p-4 rounded-xl border border-[#E2E8F0] space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[#64748B]">Verified Blood Typing:</span>
                <span className="font-bold text-rose-700 font-mono">
                  {formatBloodGroup(donor.bloodGroup)} ({donor.rhFactor || 'Rh+'}) {donor.bloodGroupVerified ? '✓' : '(Unverified)'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Total Completed Donations:</span>
                <span className="font-bold text-[#142B4A]">{donor.totalDonations || 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Registry Status:</span>
                <span className="font-semibold text-[#172B4D]">{donor.donorStatus}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Verification State:</span>
                <span className="font-semibold text-[#172B4D]">{donor.verificationStatus}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Primary City:</span>
                <span className="text-[#172B4D]">{donor.city || 'Karnataka'}</span>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#142B4A]">
              Current Medical Eligibility Status
            </h3>
            <div className={`p-4 rounded-xl border text-xs space-y-2 ${
              isEligible 
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900' 
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}>
              <div className="flex items-center gap-1.5 font-bold text-sm">
                <Droplet className={`w-4 h-4 ${isEligible ? 'text-emerald-700' : 'text-rose-700'}`} />
                <span>{isEligible ? 'MEDICALLY ELIGIBLE TO DONATE' : 'CURRENTLY DEFERRED'}</span>
              </div>
              <p className="text-xs">{donor.eligibility?.reason || (isEligible ? 'No active clinical or interval deferrals recorded.' : 'Deferred under safety guidelines.')}</p>
              {!isEligible && donor.eligibility?.nextEligibleDate && (
                <p className="font-semibold text-[11px] pt-1">
                  Earliest Next Eligible Date: {new Date(donor.eligibility.nextEligibleDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                </p>
              )}
            </div>

            <div className="bg-[#F5F7FA] p-3.5 rounded-xl border border-[#E2E8F0] text-xs text-[#64748B] space-y-1">
              <p className="font-semibold text-[#142B4A]">Privacy Notice</p>
              <p>
                Donor contact details and clinical screening histories are restricted to authorized clinical staff under medical privacy protocols.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Verify Typing Modal */}
      <Modal
        isOpen={showVerify}
        onClose={() => setShowVerify(false)}
        title="Confirm Donor Blood Typing"
        size="md"
      >
        <form onSubmit={handleVerify} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-[#172B4D] mb-1">Verification Status *</label>
            <select
              value={verifyForm.verificationStatus}
              onChange={(e) => setVerifyForm({ ...verifyForm, verificationStatus: e.target.value })}
              className="w-full h-10 px-3 py-2 text-xs bg-white border border-[#E2E8F0] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
            >
              <option value="VERIFIED">VERIFIED</option>
              <option value="REJECTED">REJECTED</option>
            </select>
          </div>

          {verifyForm.verificationStatus === 'VERIFIED' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#172B4D] mb-1">Verified Blood Group *</label>
                <select
                  required
                  value={verifyForm.bloodGroup}
                  onChange={(e) => setVerifyForm({ ...verifyForm, bloodGroup: e.target.value })}
                  className="w-full h-10 px-3 py-2 text-xs bg-white border border-[#E2E8F0] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                >
                  <option value="">Select...</option>
                  {BLOOD_GROUPS.map(bg => (
                    <option key={bg} value={bg}>{formatBloodGroup(bg)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#172B4D] mb-1">Rh Factor *</label>
                <select
                  required
                  value={verifyForm.rhFactor}
                  onChange={(e) => setVerifyForm({ ...verifyForm, rhFactor: e.target.value })}
                  className="w-full h-10 px-3 py-2 text-xs bg-white border border-[#E2E8F0] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                >
                  <option value="POSITIVE">Positive (Rh+)</option>
                  <option value="NEGATIVE">Negative (Rh-)</option>
                </select>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
            <Button type="button" variant="outline" onClick={() => setShowVerify(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={submitting} className="bg-[#0D9488] hover:bg-[#0b7a6f] text-white">
              Confirm Typing
            </Button>
          </div>
        </form>
      </Modal>

      {/* Deferral Modal */}
      <Modal
        isOpen={showDefer}
        onClose={() => setShowDefer(false)}
        title="Apply Clinical Deferral"
        size="md"
      >
        <form onSubmit={handleDefer} className="space-y-4 text-sm">
          <div className="flex gap-4 p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-xs">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                checked={!deferForm.permanent}
                onChange={() => setDeferForm({ ...deferForm, permanent: false, deferralType: 'TEMPORARY' })}
              />
              <span className="font-semibold text-[#142B4A]">Temporary Deferral</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                checked={deferForm.permanent}
                onChange={() => setDeferForm({ ...deferForm, permanent: true, deferralType: 'PERMANENT' })}
              />
              <span className="font-semibold text-rose-700">Permanent Deferral</span>
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172B4D] mb-1">Reason Code *</label>
            <Input
              required
              value={deferForm.reasonCode}
              onChange={(e) => setDeferForm({ ...deferForm, reasonCode: e.target.value })}
              placeholder="e.g. LOW_HEMOGLOBIN"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172B4D] mb-1">Clinical Description *</label>
            <Input
              required
              value={deferForm.reason}
              onChange={(e) => setDeferForm({ ...deferForm, reason: e.target.value })}
              placeholder="e.g. Hemoglobin test measured 11.8 g/dL (minimum 12.5 required)"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Start Date *</label>
              <Input
                type="datetime-local"
                required
                value={deferForm.startDate}
                onChange={(e) => setDeferForm({ ...deferForm, startDate: e.target.value })}
              />
            </div>
            {!deferForm.permanent && (
              <div>
                <label className="block text-xs font-semibold text-[#172B4D] mb-1">Deferral End Date *</label>
                <Input
                  type="datetime-local"
                  required
                  value={deferForm.endDate}
                  onChange={(e) => setDeferForm({ ...deferForm, endDate: e.target.value })}
                />
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
            <Button type="button" variant="outline" onClick={() => setShowDefer(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={submitting} className="bg-amber-600 hover:bg-amber-700 text-white">
              Apply Deferral
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
