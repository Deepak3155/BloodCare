import React, { useState, useEffect, useCallback } from 'react';
import { 
  Activity, Search, Eye, RefreshCw, Building, AlertTriangle, 
  ShieldAlert
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { getBloodRequests, getBloodRequest } from '../../../features/bloodRequests/services/bloodRequestApi';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Badge } from '../../../components/ui/Badge';
import { Modal } from '../../../components/ui/Modal';
import { EmptyState } from '../../../components/ui/EmptyState';
import { LoadingSpinner } from '../../../components/ui/LoadingSpinner';
import { toast } from '../../../components/ui/Toast';

export default function AdminBloodRequestList() {
  const [searchParams] = useSearchParams();
  const initialHospitalId = searchParams.get('hospitalId') || '';

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 1 });
  
  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [urgencyFilter, setUrgencyFilter] = useState('');
  const [bloodGroupFilter, setBloodGroupFilter] = useState('');
  const [componentFilter, setComponentFilter] = useState('');

  // Details Dossier
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const fetchRequests = useCallback(async (
    page = 1, 
    search = searchTerm, 
    status = statusFilter, 
    urgency = urgencyFilter, 
    bloodGroup = bloodGroupFilter, 
    componentType = componentFilter
  ) => {
    setLoading(true);
    try {
      const params = { page, limit: 10 };
      if (search.trim()) params.search = search.trim();
      if (status) params.status = status;
      if (urgency) params.urgency = urgency;
      if (bloodGroup) params.bloodGroup = bloodGroup;
      if (componentType) params.componentType = componentType;
      if (initialHospitalId) params.hospitalId = initialHospitalId;

      const res = await getBloodRequests(params);
      const data = res.data?.data || {};
      setRequests(data.items || []);
      if (data.total !== undefined) {
        setPagination({
          page: data.page || page,
          limit: data.limit || 10,
          total: data.total || 0,
          pages: data.totalPages || 1
        });
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to load blood requisitions stream');
    } finally {
      setLoading(false);
    }
  }, [searchTerm, statusFilter, urgencyFilter, bloodGroupFilter, componentFilter, initialHospitalId]);

  useEffect(() => {
    fetchRequests(1, searchTerm, statusFilter, urgencyFilter, bloodGroupFilter, componentFilter);
  }, [statusFilter, urgencyFilter, bloodGroupFilter, componentFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchRequests(1, searchTerm, statusFilter, urgencyFilter, bloodGroupFilter, componentFilter);
  };

  const handleOpenDetails = async (reqItem) => {
    setLoadingDetails(true);
    setDetailsModalOpen(true);
    try {
      const res = await getBloodRequest(reqItem._id);
      setSelectedRequest(res.data?.data || reqItem);
    } catch (err) {
      console.error(err);
      setSelectedRequest(reqItem);
    } finally {
      setLoadingDetails(false);
    }
  };

  const formatBloodGroup = (bg) => {
    if (!bg) return 'Unknown';
    return bg.replace('_POSITIVE', '+').replace('_NEGATIVE', '-');
  };

  const formatComponent = (comp) => {
    if (!comp) return 'Blood Unit';
    return comp.replace(/_/g, ' ');
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'SUBMITTED':
      case 'PENDING':
      case 'UNDER_REVIEW':
        return <Badge variant="warning" className="bg-amber-50 text-amber-700 border-amber-200">{status}</Badge>;
      case 'APPROVED':
      case 'PARTIALLY_RESERVED':
      case 'RESERVED':
        return <Badge variant="primary" className="bg-blue-50 text-blue-700 border-blue-200">{status}</Badge>;
      case 'PARTIALLY_FULFILLED':
      case 'FULFILLED':
        return <Badge variant="success" className="bg-emerald-50 text-emerald-700 border-emerald-200">{status}</Badge>;
      case 'REJECTED':
      case 'CANCELLED':
      case 'EXPIRED':
        return <Badge variant="danger" className="bg-rose-50 text-rose-700 border-rose-200">{status}</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  const getUrgencyBadge = (urgency) => {
    switch (urgency) {
      case 'EMERGENCY':
        return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300 animate-pulse"><AlertTriangle className="w-3 h-3" /> EMERGENCY</span>;
      case 'URGENT':
        return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">URGENT</span>;
      case 'ROUTINE':
      default:
        return <span className="px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-700">ROUTINE</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-[#E2E8F0]">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-[#142B4A]">Blood Requisition Stream</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-teal-50 text-[#0D9488] font-semibold border border-teal-200">
              {pagination.total} Total Requisitions
            </span>
          </div>
          <p className="text-sm text-[#64748B] mt-1">
            Platform-wide administrative overview of hospital blood demands, crossmatch allocations and issuance status.
          </p>
        </div>
        <div>
          <Button 
            variant="outline" 
            onClick={() => fetchRequests(pagination.page)}
            className="border-[#E2E8F0] text-[#172B4D] hover:bg-slate-50"
          >
            <RefreshCw className="w-4 h-4 mr-2" /> Refresh Stream
          </Button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-4 rounded-xl border border-[#E2E8F0] shadow-sm flex flex-col md:flex-row gap-3">
        <form onSubmit={handleSearchSubmit} className="flex-1 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-3 text-[#64748B]" />
            <Input
              type="text"
              placeholder="Search by Requisition ID (REQ-...), hospital, or patient..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 bg-[#F5F7FA] border-[#E2E8F0] text-sm focus:bg-white"
            />
          </div>
          <Button type="submit" className="bg-[#142B4A] hover:bg-[#1a385f] text-white">
            Search
          </Button>
        </form>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 px-3 py-2 text-xs bg-[#F5F7FA] border border-[#E2E8F0] rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
          >
            <option value="">All Statuses</option>
            <option value="SUBMITTED">Submitted</option>
            <option value="APPROVED">Approved</option>
            <option value="RESERVED">Reserved</option>
            <option value="FULFILLED">Fulfilled</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <select
            value={urgencyFilter}
            onChange={(e) => setUrgencyFilter(e.target.value)}
            className="h-10 px-3 py-2 text-xs bg-[#F5F7FA] border border-[#E2E8F0] rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
          >
            <option value="">All Priorities</option>
            <option value="ROUTINE">Routine</option>
            <option value="URGENT">Urgent</option>
            <option value="EMERGENCY">Emergency STAT</option>
          </select>

          <select
            value={bloodGroupFilter}
            onChange={(e) => setBloodGroupFilter(e.target.value)}
            className="h-10 px-3 py-2 text-xs bg-[#F5F7FA] border border-[#E2E8F0] rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
          >
            <option value="">All Groups</option>
            <option value="A_POSITIVE">A+</option>
            <option value="A_NEGATIVE">A-</option>
            <option value="B_POSITIVE">B+</option>
            <option value="B_NEGATIVE">B-</option>
            <option value="AB_POSITIVE">AB+</option>
            <option value="AB_NEGATIVE">AB-</option>
            <option value="O_POSITIVE">O+</option>
            <option value="O_NEGATIVE">O-</option>
          </select>

          <select
            value={componentFilter}
            onChange={(e) => setComponentFilter(e.target.value)}
            className="h-10 px-3 py-2 text-xs bg-[#F5F7FA] border border-[#E2E8F0] rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
          >
            <option value="">All Components</option>
            <option value="WHOLE_BLOOD">Whole Blood</option>
            <option value="RED_BLOOD_CELLS">PRBC</option>
            <option value="PLASMA">FFP Plasma</option>
            <option value="PLATELETS">Platelets</option>
          </select>
        </div>
      </div>

      {/* Requisitions Table */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-20 flex justify-center items-center">
            <LoadingSpinner text="Querying platform requisition ledger..." />
          </div>
        ) : requests.length === 0 ? (
          <EmptyState
            icon={Activity}
            title="No Blood Requisitions Found"
            description={searchTerm || statusFilter || urgencyFilter ? "No blood requests match your current filters." : "No requisitions have been filed yet."}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
              <thead className="bg-[#F5F7FA] text-[#64748B] font-semibold text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-3.5">Requisition ID</th>
                  <th className="px-5 py-3.5">Hospital Facility</th>
                  <th className="px-5 py-3.5">Required Component</th>
                  <th className="px-5 py-3.5 text-center">Demanded</th>
                  <th className="px-5 py-3.5">Allocation Progress</th>
                  <th className="px-5 py-3.5">Urgency</th>
                  <th className="px-5 py-3.5">Workflow Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-[#172B4D]">
                {requests.map((req) => (
                  <tr key={req._id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-4 font-medium text-[#142B4A]">
                      <span className="font-mono text-xs font-bold text-[#142B4A]">{req.requestCode}</span>
                      <span className="block text-xs text-[#64748B]">
                        {req.createdAt ? new Date(req.createdAt).toLocaleDateString() : 'N/A'}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-1.5 text-xs">
                        <Building className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <div>
                          <span className="font-semibold text-[#142B4A]">{req.hospitalId?.legalName || 'Hospital Center'}</span>
                          <span className="block text-[#64748B]">{req.hospitalId?.city || 'Karnataka'}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-xs px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                          {formatBloodGroup(req.bloodGroup)}
                        </span>
                        <span className="text-xs text-[#172B4D] font-medium">{formatComponent(req.componentType)}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-center font-bold text-sm text-[#142B4A]">
                      {req.unitsRequested} <span className="text-xs font-normal text-[#64748B]">units</span>
                    </td>
                    <td className="px-5 py-4 text-xs">
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs text-[#64748B]">
                          <span>Reserved: <b className="text-[#142B4A]">{req.reservedUnits || 0}</b></span>
                          <span>Issued: <b className="text-emerald-700">{req.fulfilledUnits || 0}</b></span>
                        </div>
                        <div className="w-32 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                          <div 
                            className="bg-[#0D9488] h-1.5 rounded-full" 
                            style={{ width: `${Math.min(100, (((req.fulfilledUnits || req.reservedUnits || 0) / req.unitsRequested) * 100))}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      {getUrgencyBadge(req.urgency)}
                    </td>
                    <td className="px-5 py-4">
                      {getStatusBadge(req.status)}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        onClick={() => handleOpenDetails(req)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-[#142B4A] bg-slate-100 hover:bg-slate-200 transition-colors"
                        title="View Full Requisition Dossier"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#0D9488]" />
                        <span>Dossier</span>
                      </button>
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
              <span className="font-semibold text-[#142B4A]">{pagination.pages}</span> ({pagination.total} requisitions)
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page <= 1}
                onClick={() => fetchRequests(pagination.page - 1)}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page >= pagination.pages}
                onClick={() => fetchRequests(pagination.page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Details Dossier Modal */}
      {selectedRequest && (
        <Modal
          isOpen={detailsModalOpen}
          onClose={() => setDetailsModalOpen(false)}
          title="Clinical Blood Requisition Dossier"
          size="lg"
        >
          {loadingDetails ? (
            <div className="py-12 flex justify-center items-center">
              <LoadingSpinner text="Retrieving complete requisition record..." />
            </div>
          ) : (
            <div className="space-y-5 text-sm">
              <div className="flex items-start justify-between pb-3 border-b border-[#E2E8F0]">
                <div>
                  <h3 className="text-lg font-bold text-[#142B4A] font-mono">{selectedRequest.requestCode}</h3>
                  <p className="text-xs text-[#64748B]">
                    Hospital: <span className="font-semibold text-[#142B4A]">{selectedRequest.hospitalId?.legalName || 'Partner Hospital'}</span>
                  </p>
                  <p className="text-xs text-[#64748B]">
                    Required Date: <span className="font-semibold text-rose-700">{selectedRequest.requiredBy ? new Date(selectedRequest.requiredBy).toLocaleString() : 'Immediate'}</span>
                  </p>
                </div>
                <div className="text-right space-y-1">
                  <div>{getStatusBadge(selectedRequest.status)}</div>
                  <div>{getUrgencyBadge(selectedRequest.urgency)}</div>
                </div>
              </div>

              {/* Four-field distinct breakout banner */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#F5F7FA] p-3.5 rounded-lg border border-[#E2E8F0] text-center">
                <div>
                  <span className="block text-[11px] uppercase font-bold text-[#64748B]">Workflow State</span>
                  <span className="text-xs font-bold text-[#142B4A]">{selectedRequest.status}</span>
                </div>
                <div>
                  <span className="block text-[11px] uppercase font-bold text-[#64748B]">Emergency Priority</span>
                  <span className="text-xs font-bold text-[#142B4A]">{selectedRequest.urgency}</span>
                </div>
                <div>
                  <span className="block text-[11px] uppercase font-bold text-[#64748B]">Units Reserved</span>
                  <span className="text-xs font-bold text-[#0D9488]">{selectedRequest.reservedUnits || 0} / {selectedRequest.unitsRequested}</span>
                </div>
                <div>
                  <span className="block text-[11px] uppercase font-bold text-[#64748B]">Units Fulfilled</span>
                  <span className="text-xs font-bold text-emerald-700">{selectedRequest.fulfilledUnits || 0} / {selectedRequest.unitsRequested}</span>
                </div>
              </div>

              {/* Linked Emergency Request Section */}
              {selectedRequest.linkedEmergency && (
                <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-lg space-y-1 text-xs">
                  <div className="flex items-center justify-between font-bold text-rose-800">
                    <span className="flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-rose-600" />
                      Linked Emergency Alert: {selectedRequest.linkedEmergency.emergencyCode}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-rose-200 text-rose-900 font-mono">
                      SEVERITY: {selectedRequest.linkedEmergency.severity}
                    </span>
                  </div>
                  <p className="text-rose-700">
                    Emergency Status: <b>{selectedRequest.linkedEmergency.status}</b> | Alert Dispatch: <b>{selectedRequest.linkedEmergency.alertStatus}</b>
                  </p>
                  {selectedRequest.linkedEmergency.incidentDetails && (
                    <p className="text-rose-600 italic">"{selectedRequest.linkedEmergency.incidentDetails}"</p>
                  )}
                </div>
              )}

              {/* Clinical & Patient Section */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-[#F5F7FA] p-3.5 rounded-lg border border-[#E2E8F0] space-y-2 text-xs">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#142B4A]">
                    Requisition Specifications
                  </h4>
                  <p className="text-[#172B4D]">
                    <span className="font-semibold">Blood Group:</span> {formatBloodGroup(selectedRequest.bloodGroup)} ({selectedRequest.rhFactor || 'POSITIVE'})
                  </p>
                  <p className="text-[#172B4D]">
                    <span className="font-semibold">Component Type:</span> {formatComponent(selectedRequest.componentType)}
                  </p>
                  <p className="text-[#172B4D]">
                    <span className="font-semibold">Demanded Quantity:</span> {selectedRequest.unitsRequested} units
                  </p>
                  {selectedRequest.clinicalIndication && (
                    <p className="text-[#64748B]">Indication: {selectedRequest.clinicalIndication}</p>
                  )}
                </div>

                <div className="bg-[#F5F7FA] p-3.5 rounded-lg border border-[#E2E8F0] space-y-2 text-xs">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#142B4A]">
                    Patient & Attending Doctor
                  </h4>
                  <p className="text-[#172B4D]">
                    <span className="font-semibold">Patient Code:</span> {selectedRequest.patientId?.patientCode || 'Confidential'}
                  </p>
                  <p className="text-[#172B4D]">
                    <span className="font-semibold">Attending Doctor:</span> {selectedRequest.doctorName || 'Attending Physician'}
                  </p>
                  <p className="text-[#64748B]">Doctor Contact: {selectedRequest.doctorContact || 'Hospital Desk'}</p>
                  {selectedRequest.requestNotes && (
                    <p className="text-[#64748B] italic">Notes: {selectedRequest.requestNotes}</p>
                  )}
                </div>
              </div>

              {/* Regulatory Notice */}
              <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <p>
                  <b>Administrative Access:</b> Direct allocation, compatibility testing and cold-chain issuance must be executed through clinical laboratory protocols to preserve blood safety regulations.
                </p>
              </div>

              <div className="pt-2 text-xs text-[#64748B] border-t border-[#E2E8F0] flex justify-between">
                <span>Submitted: {selectedRequest.createdAt ? new Date(selectedRequest.createdAt).toLocaleString() : 'N/A'}</span>
                {selectedRequest.fulfilledAt && <span>Fulfilled: {new Date(selectedRequest.fulfilledAt).toLocaleString()}</span>}
              </div>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
