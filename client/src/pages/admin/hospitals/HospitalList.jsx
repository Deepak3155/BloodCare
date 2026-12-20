import React, { useState, useEffect, useCallback } from 'react';
import { 
  Building, Search, Eye, CheckCircle, XCircle, RefreshCw, 
  MapPin, Phone, Mail, Check, X, ExternalLink, Compass
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { getHospitals, verifyHospital } from '../../../features/hospital/services/hospitalApi';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Badge } from '../../../components/ui/Badge';
import { Modal } from '../../../components/ui/Modal';
import { EmptyState } from '../../../components/ui/EmptyState';
import { LoadingSpinner } from '../../../components/ui/LoadingSpinner';
import { toast } from '../../../components/ui/Toast';

export default function HospitalList() {
  const [hospitals, setHospitals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 1 });
  const [searchTerm, setSearchTerm] = useState('');
  const [verificationFilter, setVerificationFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Modals state
  const [selectedHospital, setSelectedHospital] = useState(null);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [reviewAction, setReviewAction] = useState('VERIFIED'); // 'VERIFIED' | 'REJECTED'
  const [reviewNotes, setReviewNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchHospitals = useCallback(async (page = 1, search = searchTerm, verificationStatus = verificationFilter, status = statusFilter) => {
    setLoading(true);
    try {
      const params = { page, limit: 10 };
      if (search.trim()) params.search = search.trim();
      if (verificationStatus) params.verificationStatus = verificationStatus;
      if (status) params.status = status;

      const res = await getHospitals(params);
      const data = res.data?.data || {};
      setHospitals(data.items || data || []);
      if (data.pagination) {
        setPagination(data.pagination);
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to load registered hospitals directory');
    } finally {
      setLoading(false);
    }
  }, [searchTerm, verificationFilter, statusFilter]);

  useEffect(() => {
    fetchHospitals(1, searchTerm, verificationFilter, statusFilter);
  }, [verificationFilter, statusFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchHospitals(1, searchTerm, verificationFilter, statusFilter);
  };

  const handleOpenReview = (hospital, action) => {
    setSelectedHospital(hospital);
    setReviewAction(action);
    setReviewNotes('');
    setReviewModalOpen(true);
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!selectedHospital) return;
    if (reviewAction === 'REJECTED' && !reviewNotes.trim()) {
      toast.error('Please specify a rejection reason for the audit trail.');
      return;
    }

    setSubmitting(true);
    try {
      await verifyHospital(selectedHospital._id, {
        status: reviewAction,
        notes: reviewNotes.trim() || undefined
      });
      toast.success(
        reviewAction === 'VERIFIED' 
          ? `Hospital ${selectedHospital.legalName} verified successfully` 
          : `Hospital registration rejected`
      );
      setReviewModalOpen(false);
      fetchHospitals(pagination.page);
    } catch (err) {
      console.error(err);
      const msg = err.response?.data?.message || err.response?.data?.error || 'Verification update failed';
      toast.error(typeof msg === 'string' ? msg : 'Verification workflow error');
    } finally {
      setSubmitting(false);
    }
  };

  const getVerificationBadge = (vStatus) => {
    switch (vStatus) {
      case 'VERIFIED':
        return <Badge variant="success" className="bg-emerald-50 text-emerald-700 border-emerald-200">VERIFIED</Badge>;
      case 'PENDING':
        return <Badge variant="warning" className="bg-amber-50 text-amber-700 border-amber-200">PENDING REVIEW</Badge>;
      case 'REJECTED':
        return <Badge variant="danger" className="bg-rose-50 text-rose-700 border-rose-200">REJECTED</Badge>;
      case 'SUSPENDED':
        return <Badge variant="danger" className="bg-purple-50 text-purple-700 border-purple-200">SUSPENDED</Badge>;
      default:
        return <Badge>{vStatus || 'REGISTERED'}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-[#E2E8F0]">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-[#142B4A]">Hospital Management</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-teal-50 text-[#0D9488] font-semibold border border-teal-200">
              {pagination.total} Enrolled Facilities
            </span>
          </div>
          <p className="text-sm text-[#64748B] mt-1">
            Clinical network verification, accreditation review, and emergency requisition authorization.
          </p>
        </div>
        <div>
          <Button 
            variant="outline" 
            onClick={() => fetchHospitals(pagination.page)}
            className="border-[#E2E8F0] text-[#172B4D] hover:bg-slate-50"
          >
            <RefreshCw className="w-4 h-4 mr-2" /> Refresh Directory
          </Button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-[#E2E8F0] shadow-sm flex flex-col sm:flex-row gap-3">
        <form onSubmit={handleSearchSubmit} className="flex-1 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-3 text-[#64748B]" />
            <Input
              type="text"
              placeholder="Search by hospital name, institutional code, city, or registration..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 bg-[#F5F7FA] border-[#E2E8F0] text-sm focus:bg-white"
            />
          </div>
          <Button type="submit" className="bg-[#142B4A] hover:bg-[#1a385f] text-white">
            Search
          </Button>
        </form>

        <div className="sm:w-52">
          <select
            value={verificationFilter}
            onChange={(e) => setVerificationFilter(e.target.value)}
            className="w-full h-10 px-3 py-2 text-sm bg-[#F5F7FA] border border-[#E2E8F0] rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
          >
            <option value="">All Verifications</option>
            <option value="PENDING">Pending Review</option>
            <option value="VERIFIED">Verified Facilities</option>
            <option value="REJECTED">Rejected Applications</option>
            <option value="SUSPENDED">Suspended Facilities</option>
          </select>
        </div>

        <div className="sm:w-40">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full h-10 px-3 py-2 text-sm bg-[#F5F7FA] border border-[#E2E8F0] rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
          >
            <option value="">All Operating</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>
      </div>

      {/* Hospital Directory Table */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-20 flex justify-center items-center">
            <LoadingSpinner text="Loading hospitals directory..." />
          </div>
        ) : hospitals.length === 0 ? (
          <EmptyState
            icon={Building}
            title="No Hospitals Found"
            description={searchTerm || verificationFilter ? "No healthcare facilities match your current search criteria." : "No hospitals registered yet."}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
              <thead className="bg-[#F5F7FA] text-[#64748B] font-semibold text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-3.5">Hospital Facility</th>
                  <th className="px-5 py-3.5">Facility Code</th>
                  <th className="px-5 py-3.5">Location</th>
                  <th className="px-5 py-3.5">Contact Details</th>
                  <th className="px-5 py-3.5">Verification</th>
                  <th className="px-5 py-3.5">Enrolled On</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-[#172B4D]">
                {hospitals.map((hosp) => (
                  <tr key={hosp._id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-4 font-medium text-[#142B4A]">
                      <div className="flex items-center gap-2">
                        <Building className="w-4 h-4 text-[#0D9488] shrink-0" />
                        <div>
                          <span>{hosp.legalName || hosp.name || 'Healthcare Facility'}</span>
                          <span className="block text-xs text-[#64748B]">Reg: {hosp.registrationNumber || 'N/A'}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-[#64748B]">
                      {hosp.hospitalCode || 'N/A'}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-1.5 text-xs text-[#64748B]">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{hosp.city || 'Regional Facility'}, {hosp.state || 'Karnataka'}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="text-xs space-y-0.5 text-[#64748B]">
                        <div className="flex items-center gap-1">
                          <Phone className="w-3 h-3 text-slate-400" />
                          <span>{hosp.phone || 'N/A'}</span>
                        </div>
                        <div className="flex items-center gap-1 truncate max-w-[150px]">
                          <Mail className="w-3 h-3 text-slate-400" />
                          <span>{hosp.email || hosp.userId?.email || 'N/A'}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      {getVerificationBadge(hosp.verificationStatus)}
                    </td>
                    <td className="px-5 py-4 text-xs text-[#64748B]">
                      {hosp.createdAt ? new Date(hosp.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'N/A'}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => {
                            setSelectedHospital(hosp);
                            setDetailsModalOpen(true);
                          }}
                          className="p-1.5 text-[#64748B] hover:text-[#142B4A] hover:bg-slate-100 rounded-md transition-colors"
                          title="View Hospital Dossier"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        {/* Review Verification Controls */}
                        {hosp.verificationStatus === 'PENDING' && (
                          <>
                            <button
                              onClick={() => handleOpenReview(hosp, 'VERIFIED')}
                              className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-md transition-colors"
                              title="Approve Hospital Registration"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleOpenReview(hosp, 'REJECTED')}
                              className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                              title="Reject Hospital Registration"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </>
                        )}
                        {hosp.verificationStatus === 'VERIFIED' && (
                          <button
                            onClick={() => handleOpenReview(hosp, 'REJECTED')}
                            className="p-1.5 text-[#64748B] hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                            title="Revoke Verification"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        )}
                        {hosp.verificationStatus === 'REJECTED' && (
                          <button
                            onClick={() => handleOpenReview(hosp, 'VERIFIED')}
                            className="p-1.5 text-[#64748B] hover:text-emerald-600 hover:bg-emerald-50 rounded-md transition-colors"
                            title="Re-verify Hospital"
                          >
                            <CheckCircle className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Server-side Pagination Bar */}
        {pagination.pages > 1 && (
          <div className="p-4 border-t border-[#E2E8F0] flex items-center justify-between text-xs text-[#64748B]">
            <div>
              Showing page <span className="font-semibold text-[#142B4A]">{pagination.page}</span> of{' '}
              <span className="font-semibold text-[#142B4A]">{pagination.pages}</span> ({pagination.total} total hospitals)
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page <= 1}
                onClick={() => fetchHospitals(pagination.page - 1)}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page >= pagination.pages}
                onClick={() => fetchHospitals(pagination.page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Hospital Details Dossier Modal */}
      {selectedHospital && (
        <Modal
          isOpen={detailsModalOpen}
          onClose={() => setDetailsModalOpen(false)}
          title="Hospital Facility Dossier"
          size="lg"
        >
          <div className="space-y-5 text-sm">
            <div className="flex items-start justify-between pb-3 border-b border-[#E2E8F0]">
              <div>
                <h3 className="text-lg font-bold text-[#142B4A]">{selectedHospital.legalName}</h3>
                <p className="text-xs font-mono text-[#64748B]">Institutional Code: {selectedHospital.hospitalCode}</p>
                <p className="text-xs text-[#64748B]">State Registration No: {selectedHospital.registrationNumber || 'N/A'}</p>
              </div>
              <div>{getVerificationBadge(selectedHospital.verificationStatus)}</div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-[#F5F7FA] p-3.5 rounded-lg border border-[#E2E8F0] space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#142B4A] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#0D9488]" /> Facility Location
                </h4>
                <p className="text-xs text-[#172B4D]">{selectedHospital.address || 'Address unrecorded'}</p>
                <p className="text-xs text-[#64748B]">
                  {selectedHospital.city}, {selectedHospital.state} - {selectedHospital.postalCode}
                </p>
                <p className="text-xs text-[#64748B]">{selectedHospital.country || 'India'}</p>
                {selectedHospital.latitude != null && selectedHospital.longitude != null && (
                  <p className="text-xs text-[#0D9488] font-mono flex items-center gap-1 pt-1">
                    <Compass className="w-3 h-3" />
                    <span>GPS: {selectedHospital.latitude.toFixed(4)}°, {selectedHospital.longitude.toFixed(4)}°</span>
                  </p>
                )}
              </div>

              <div className="bg-[#F5F7FA] p-3.5 rounded-lg border border-[#E2E8F0] space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#142B4A] flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[#0D9488]" /> Clinical Contact Desk
                </h4>
                <p className="text-xs text-[#172B4D]">Phone: {selectedHospital.phone || 'N/A'}</p>
                <p className="text-xs text-[#172B4D]">Official Email: {selectedHospital.email || selectedHospital.userId?.email || 'N/A'}</p>
                <p className="text-xs text-[#64748B]">
                  Liaison User: {selectedHospital.userId?.firstName} {selectedHospital.userId?.lastName} ({selectedHospital.userId?.status || 'Active'})
                </p>
              </div>
            </div>

            {/* Quick Link to Requests History */}
            <div className="p-3 bg-teal-50 rounded-lg border border-teal-200 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-[#142B4A]">Hospital Blood Requisition History</p>
                <p className="text-xs text-[#0D9488]">View active and historical blood requisitions filed by this facility.</p>
              </div>
              <Link
                to={`/admin/requests?hospitalId=${selectedHospital._id}`}
                onClick={() => setDetailsModalOpen(false)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#0D9488] text-white hover:bg-[#0b7a6f]"
              >
                <span>View Requests</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="pt-2 text-xs text-[#64748B] border-t border-[#E2E8F0] flex justify-between">
              <span>Application Date: {selectedHospital.createdAt ? new Date(selectedHospital.createdAt).toLocaleString() : 'N/A'}</span>
              <span>Updated: {selectedHospital.updatedAt ? new Date(selectedHospital.updatedAt).toLocaleString() : 'N/A'}</span>
            </div>
          </div>
        </Modal>
      )}

      {/* Verification Review Modal */}
      {selectedHospital && (
        <Modal
          isOpen={reviewModalOpen}
          onClose={() => setReviewModalOpen(false)}
          title={reviewAction === 'VERIFIED' ? 'Approve Hospital Verification' : 'Reject / Revoke Hospital Registration'}
          size="md"
        >
          <form onSubmit={handleReviewSubmit} className="space-y-4 text-sm">
            <div className="p-3 rounded-lg border text-xs space-y-1 bg-slate-50 border-slate-200">
              <p className="font-semibold text-[#142B4A]">{selectedHospital.legalName}</p>
              <p className="text-[#64748B]">Code: {selectedHospital.hospitalCode} | City: {selectedHospital.city}</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">
                {reviewAction === 'VERIFIED' ? 'Verification Audit Notes (Optional)' : 'Rejection Reason / Regulatory Findings *'}
              </label>
              <textarea
                required={reviewAction === 'REJECTED'}
                rows={3}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder={
                  reviewAction === 'VERIFIED' 
                    ? 'Enter any administrative remarks or license review notes...' 
                    : 'State the specific regulatory or documentation deficiency...'
                }
                className="w-full p-2.5 text-xs bg-white border border-[#E2E8F0] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
              <Button type="button" variant="outline" onClick={() => setReviewModalOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                isLoading={submitting}
                className={reviewAction === 'VERIFIED' ? 'bg-[#0D9488] hover:bg-[#0b7a6f] text-white' : 'bg-[#F06464] hover:bg-[#d95353] text-white'}
              >
                {reviewAction === 'VERIFIED' ? 'Confirm Approval' : 'Confirm Rejection'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
