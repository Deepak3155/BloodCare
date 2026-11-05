import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getDonor, verifyDonor, updateDonorStatus, createDeferral } from '../../../features/donor/services/donorApi';
import { Shield, Ban, CheckCircle, ArrowLeft } from 'lucide-react';

const DonorDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [donor, setDonor] = useState(null);
  const [loading, setLoading] = useState(true);

  // Modals / forms state
  const [showVerify, setShowVerify] = useState(false);
  const [showDefer, setShowDefer] = useState(false);
  
  const [verifyForm, setVerifyForm] = useState({ verificationStatus: 'VERIFIED', bloodGroup: '', rhFactor: '' });
  const [deferForm, setDeferForm] = useState({ deferralType: 'TEMPORARY', reasonCode: 'LOW_IRON', reason: 'Low hemoglobin', startDate: new Date().toISOString().slice(0, 16), permanent: false, endDate: '' });

  useEffect(() => {
    loadDonor();
  }, [loadDonor]);

  const loadDonor = React.useCallback(async () => {
    try {
      const res = await getDonor(id);
      setDonor(res.data.data.profile);
    } catch (err) { console.error(err); 
      console.error(e);
      alert('Failed to load donor');
    } finally {
      setLoading(false);
    }
  }, [params]);

  const handleVerify = async (e) => {
    e.preventDefault();
    try {
      await verifyDonor(id, verifyForm);
      setShowVerify(false);
      loadDonor();
    } catch (err) { console.error(err); 
      alert(e.response?.data?.message || 'Verification failed');
    }
  };

  const handleDefer = async (e) => {
    e.preventDefault();
    try {
      await createDeferral(id, {
        ...deferForm,
        startDate: new Date(deferForm.startDate).toISOString(),
        endDate: deferForm.permanent ? null : new Date(deferForm.endDate).toISOString()
      });
      setShowDefer(false);
      loadDonor();
    } catch (err) { console.error(err); 
      alert(e.response?.data?.message || 'Deferral failed');
    }
  };

  const handleStatusChange = async (status) => {
    if (confirm(`Are you sure you want to change status to ${status}?`)) {
      try {
        await updateDonorStatus(id, { donorStatus: status });
        loadDonor();
      } catch (err) { console.error(err); 
        alert(e.response?.data?.message || 'Status update failed');
      }
    }
  };

  if (loading) return <div className="p-6">Loading...</div>;
  if (!donor) return <div className="p-6">Donor not found</div>;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <button onClick={() => navigate('/admin/donors')} className="flex items-center text-gray-600 hover:text-gray-900">
        <ArrowLeft className="w-4 h-4 mr-2" /> Back to List
      </button>

      <div className="bg-white shadow rounded-lg p-6">
        <div className="flex justify-between items-start mb-6 border-b pb-6">
          <div>
            <h2 className="text-3xl font-bold text-gray-800">{donor.user.firstName} {donor.user.lastName}</h2>
            <p className="text-gray-500">Code: {donor.donorCode} | Status: <span className="font-bold">{donor.donorStatus}</span></p>
          </div>
          <div className="flex gap-2">
            {donor.verificationStatus !== 'VERIFIED' && (
              <button onClick={() => setShowVerify(true)} className="bg-blue-600 text-white px-4 py-2 rounded flex items-center">
                <Shield className="w-4 h-4 mr-2" /> Verify
              </button>
            )}
            <button onClick={() => setShowDefer(true)} className="bg-yellow-500 text-white px-4 py-2 rounded flex items-center">
              <Ban className="w-4 h-4 mr-2" /> Defer
            </button>
            {donor.donorStatus === 'DEFERRED' && (
              <button onClick={() => handleStatusChange('ACTIVE')} className="bg-green-600 text-white px-4 py-2 rounded flex items-center">
                <CheckCircle className="w-4 h-4 mr-2" /> Activate
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <h3 className="text-lg font-bold mb-4">Donor Information</h3>
            <div className="space-y-2">
              <p><span className="font-semibold w-32 inline-block">Email:</span> {donor.user.email}</p>
              <p><span className="font-semibold w-32 inline-block">Phone:</span> {donor.user.phone}</p>
              <p><span className="font-semibold w-32 inline-block">City:</span> {donor.city}</p>
              <p><span className="font-semibold w-32 inline-block">Blood Group:</span> {donor.bloodGroup} {donor.bloodGroupVerified ? '(Verified)' : '(Unverified)'}</p>
              <p><span className="font-semibold w-32 inline-block">Total Donations:</span> {donor.totalDonations}</p>
            </div>
          </div>
          <div>
            <h3 className="text-lg font-bold mb-4">Eligibility Status</h3>
            <div className={`p-4 rounded border ${donor.eligibility.eligible ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
              <p className="font-bold">{donor.eligibility.eligible ? 'ELIGIBLE' : 'NOT ELIGIBLE'}</p>
              <p className="text-sm mt-1">{donor.eligibility.reason}</p>
              {!donor.eligibility.eligible && donor.eligibility.nextEligibleDate && (
                <p className="text-sm mt-2 font-semibold">Eligible Date: {new Date(donor.eligibility.nextEligibleDate).toLocaleDateString()}</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Verify Modal */}
      {showVerify && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg p-6 max-w-md w-full">
            <h3 className="text-xl font-bold mb-4">Verify Donor</h3>
            <form onSubmit={handleVerify}>
              <div className="mb-4">
                <label className="block text-sm font-medium mb-1">Status</label>
                <select value={verifyForm.verificationStatus} onChange={e => setVerifyForm({...verifyForm, verificationStatus: e.target.value})} className="w-full p-2 border rounded">
                  <option value="VERIFIED">Verified</option>
                  <option value="REJECTED">Rejected</option>
                </select>
              </div>
              {verifyForm.verificationStatus === 'VERIFIED' && (
                <>
                  <div className="mb-4">
                    <label className="block text-sm font-medium mb-1">Verified Blood Group</label>
                    <select required value={verifyForm.bloodGroup} onChange={e => setVerifyForm({...verifyForm, bloodGroup: e.target.value})} className="w-full p-2 border rounded">
                      <option value="">Select...</option>
                      <option value="A_POSITIVE">A+</option>
                      <option value="O_POSITIVE">O+</option>
                      {/* other groups abbreviated for brevity */}
                    </select>
                  </div>
                  <div className="mb-4">
                    <label className="block text-sm font-medium mb-1">Rh Factor</label>
                    <select required value={verifyForm.rhFactor} onChange={e => setVerifyForm({...verifyForm, rhFactor: e.target.value})} className="w-full p-2 border rounded">
                      <option value="">Select...</option>
                      <option value="POSITIVE">Positive</option>
                      <option value="NEGATIVE">Negative</option>
                    </select>
                  </div>
                </>
              )}
              <div className="flex justify-end gap-2 mt-6">
                <button type="button" onClick={() => setShowVerify(false)} className="px-4 py-2 border rounded">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded">Submit</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Defer Modal */}
      {showDefer && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg p-6 max-w-md w-full">
            <h3 className="text-xl font-bold mb-4">Defer Donor</h3>
            <form onSubmit={handleDefer}>
              <div className="mb-4 flex gap-4">
                <label className="flex items-center">
                  <input type="radio" checked={!deferForm.permanent} onChange={() => setDeferForm({...deferForm, permanent: false})} className="mr-2" /> Temporary
                </label>
                <label className="flex items-center">
                  <input type="radio" checked={deferForm.permanent} onChange={() => setDeferForm({...deferForm, permanent: true})} className="mr-2" /> Permanent
                </label>
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium mb-1">Reason Code</label>
                <input required type="text" value={deferForm.reasonCode} onChange={e => setDeferForm({...deferForm, reasonCode: e.target.value})} className="w-full p-2 border rounded" />
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium mb-1">Reason Description</label>
                <input required type="text" value={deferForm.reason} onChange={e => setDeferForm({...deferForm, reason: e.target.value})} className="w-full p-2 border rounded" />
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium mb-1">Start Date</label>
                <input required type="datetime-local" value={deferForm.startDate} onChange={e => setDeferForm({...deferForm, startDate: e.target.value})} className="w-full p-2 border rounded" />
              </div>
              {!deferForm.permanent && (
                <div className="mb-4">
                  <label className="block text-sm font-medium mb-1">End Date</label>
                  <input required type="datetime-local" value={deferForm.endDate} onChange={e => setDeferForm({...deferForm, endDate: e.target.value})} className="w-full p-2 border rounded" />
                </div>
              )}
              <div className="flex justify-end gap-2 mt-6">
                <button type="button" onClick={() => setShowDefer(false)} className="px-4 py-2 border rounded">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-yellow-500 text-white rounded">Apply Deferral</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default DonorDetails;