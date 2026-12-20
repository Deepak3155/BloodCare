import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { getBloodRequests } from '../../../features/bloodRequests/services/bloodRequestApi';
import { getInventoryList, reserveComponent } from '../../../features/inventory/services/inventoryApi';
import { Card, CardContent } from '../../../components/ui/Card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../components/ui/Table';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Modal } from '../../../components/ui/Modal';
import { 
  FileText, CheckCircle2, Lock, 
  Search, RefreshCw, Droplet, Building2,
  ShieldAlert
} from 'lucide-react';
import { toast } from '../../../components/ui/Toast';

const STATUS_FILTERS = [
  { value: 'ALL', label: 'All Requests' },
  { value: 'SUBMITTED', label: 'Pending / Submitted' },
  { value: 'PARTIALLY_RESERVED', label: 'Partially Reserved' },
  { value: 'RESERVED', label: 'Fully Reserved' },
  { value: 'FULFILLED', label: 'Fulfilled / Issued' },
];

const StaffRequestList = () => {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [urgencyFilter, setUrgencyFilter] = useState('ALL');

  // Reservation modal state
  const [reservingRequest, setReservingRequest] = useState(null);
  const [availableComponents, setAvailableComponents] = useState([]);
  const [selectedComponentId, setSelectedComponentId] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getBloodRequests({ limit: 100 });
      setRequests(res.data.data?.items || res.data.data || []);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load hospital blood requests');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const openReserveModal = async (req) => {
    setReservingRequest(req);
    setSelectedComponentId('');
    setActionLoading(true);
    try {
      // Find matching available components for this blood group and component type
      const params = {
        status: 'AVAILABLE',
        limit: 50,
      };
      if (req.bloodGroup) params.bloodGroup = req.bloodGroup;
      if (req.componentType && req.componentType !== 'WHOLE_BLOOD') {
        params.componentType = req.componentType;
      }
      const res = await getInventoryList(params);
      const items = res.data.data?.items || [];
      setAvailableComponents(items);
      if (items.length > 0) {
        setSelectedComponentId(items[0]._id);
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to load available inventory for reservation');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReserve = async (e) => {
    e.preventDefault();
    if (!reservingRequest || !selectedComponentId) {
      toast.error('Please select an available component unit to reserve');
      return;
    }

    setActionLoading(true);
    try {
      await reserveComponent(reservingRequest._id, { componentId: selectedComponentId });
      toast.success('Unit successfully locked and reserved for this hospital request.');
      setReservingRequest(null);
      loadRequests();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reserve blood unit');
    } finally {
      setActionLoading(false);
    }
  };

  const counts = useMemo(() => {
    return {
      total: requests.length,
      emergency: requests.filter((r) => r.urgency === 'EMERGENCY' || r.urgency === 'URGENT').length,
      reserved: requests.filter((r) => r.status === 'RESERVED' || r.status === 'PARTIALLY_RESERVED').length,
      fulfilled: requests.filter((r) => r.status === 'FULFILLED').length,
    };
  }, [requests]);

  const filteredRequests = useMemo(() => {
    return requests.filter((r) => {
      const query = searchTerm.trim().toLowerCase();
      const code = (r.requestCode || '').toLowerCase();
      const hosp = (r.hospitalId?.name || '').toLowerCase();
      const patient = (r.patientId?.name || r.patientId?.patientIdNumber || '').toLowerCase();

      const matchesSearch = !query || code.includes(query) || hosp.includes(query) || patient.includes(query);
      const matchesStatus = statusFilter === 'ALL' || r.status === statusFilter;
      const matchesUrgency = urgencyFilter === 'ALL' || r.urgency === urgencyFilter;

      return matchesSearch && matchesStatus && matchesUrgency;
    });
  }, [requests, searchTerm, statusFilter, urgencyFilter]);

  const getUrgencyBadge = (urgency) => {
    switch (urgency) {
      case 'EMERGENCY':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
            <ShieldAlert className="w-3 h-3 mr-1 text-rose-600" />
            EMERGENCY
          </span>
        );
      case 'URGENT':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            URGENT
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200">
            ROUTINE
          </span>
        );
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'SUBMITTED':
      case 'PENDING':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200">
            SUBMITTED
          </span>
        );
      case 'PARTIALLY_RESERVED':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
            PARTIALLY RESERVED
          </span>
        );
      case 'RESERVED':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-50 text-[#0D9488] border border-teal-200">
            FULLY RESERVED
          </span>
        );
      case 'FULFILLED':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            FULFILLED / ISSUED
          </span>
        );
      case 'CANCELLED':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            CANCELLED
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

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#142B4A] tracking-tight">Hospital Requests & Blood Issues</h1>
          <p className="text-sm text-slate-500 mt-1">
            Fulfill incoming hospital clinical blood requests, reserve inventory, and record unit dispatch
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={loadRequests}
            disabled={loading}
            className="rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs flex items-center">
          <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center mr-3 shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Orders</p>
            <p className="text-xl font-bold text-[#142B4A] mt-0.5">{counts.total}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs flex items-center">
          <div className="w-10 h-10 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center mr-3 shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Urgent / Emergency</p>
            <p className="text-xl font-bold text-[#142B4A] mt-0.5">{counts.emergency}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs flex items-center">
          <div className="w-10 h-10 rounded-lg bg-teal-50 text-[#0D9488] flex items-center justify-center mr-3 shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Reserved Stock</p>
            <p className="text-xl font-bold text-[#142B4A] mt-0.5">{counts.reserved}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs flex items-center">
          <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center mr-3 shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Fulfilled</p>
            <p className="text-xl font-bold text-[#142B4A] mt-0.5">{counts.fulfilled}</p>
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
            placeholder="Search request code, hospital, patient..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs border border-slate-200 rounded-lg px-2.5 py-2 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
          >
            {STATUS_FILTERS.map((f) => (
              <option key={f.value} value={f.value}>{f.label}</option>
            ))}
          </select>

          <select
            value={urgencyFilter}
            onChange={(e) => setUrgencyFilter(e.target.value)}
            className="text-xs border border-slate-200 rounded-lg px-2.5 py-2 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
          >
            <option value="ALL">All Urgencies</option>
            <option value="EMERGENCY">Emergency</option>
            <option value="URGENT">Urgent</option>
            <option value="ROUTINE">Routine</option>
          </select>
        </div>
      </div>

      {/* Table Card */}
      <Card className="border border-slate-200/80 shadow-xs overflow-hidden">
        <CardContent className="p-0">
          {loading ? (
            <div className="flex flex-col items-center justify-center h-64 space-y-3">
              <div className="w-8 h-8 border-3 border-[#0D9488]/20 border-t-[#0D9488] rounded-full animate-spin" />
              <p className="text-sm text-slate-500 font-medium">Loading requests queue...</p>
            </div>
          ) : filteredRequests.length === 0 ? (
            <div className="p-16">
              <EmptyState
                icon={FileText}
                title="No blood requests found"
                description={
                  searchTerm || statusFilter !== 'ALL' || urgencyFilter !== 'ALL'
                    ? 'No requests match your current filters. Clear filters to see all requests.'
                    : 'There are currently no clinical blood requests submitted by hospitals.'
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="min-w-[900px]">
                <TableHeader>
                  <TableRow className="bg-slate-50/70 border-b border-slate-200/80">
                    <TableHead className="font-semibold text-slate-700">Request Code</TableHead>
                    <TableHead className="font-semibold text-slate-700">Hospital</TableHead>
                    <TableHead className="font-semibold text-slate-700">Patient</TableHead>
                    <TableHead className="font-semibold text-slate-700">Requested Product</TableHead>
                    <TableHead className="font-semibold text-slate-700">Units Progress</TableHead>
                    <TableHead className="font-semibold text-slate-700">Urgency</TableHead>
                    <TableHead className="font-semibold text-slate-700">Status</TableHead>
                    <TableHead className="font-semibold text-slate-700 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRequests.map((req) => {
                    const bloodGroup = req.bloodGroup;
                    const rh = req.rhFactor === 'NEGATIVE' ? '-' : '+';
                    const displayGroup = bloodGroup ? `${bloodGroup.replace(/_/g, '')} ${rh}` : 'Unknown';
                    const isFullyReserved = req.reservedUnits >= req.unitsRequested;
                    const isFulfilled = req.status === 'FULFILLED';

                    return (
                      <TableRow key={req._id} className="hover:bg-slate-50/50 border-b border-slate-100 transition-colors">
                        <TableCell>
                          <span className="font-mono text-xs font-bold text-[#142B4A] bg-slate-100 px-2 py-0.5 rounded">
                            {req.requestCode}
                          </span>
                        </TableCell>

                        <TableCell>
                          <div className="flex items-center text-xs font-semibold text-slate-800">
                            <Building2 className="w-3.5 h-3.5 text-slate-400 mr-1.5 shrink-0" />
                            {req.hospitalId?.name || 'Hospital'}
                          </div>
                        </TableCell>

                        <TableCell>
                          <div className="text-xs font-semibold text-slate-800">
                            {req.patientId?.name || 'Patient'}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono">
                            {req.patientId?.patientIdNumber || 'ID: ' + req.patientId?._id?.slice(-6)}
                          </div>
                        </TableCell>

                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                              <Droplet className="w-2.5 h-2.5 mr-0.5 fill-rose-500 text-rose-500" />
                              {displayGroup}
                            </span>
                            <span className="text-xs text-slate-700 font-medium">
                              {(req.componentType || 'PRBC').replace(/_/g, ' ')}
                            </span>
                          </div>
                        </TableCell>

                        <TableCell>
                          <div className="text-xs">
                            <span className="font-bold text-slate-900">{req.reservedUnits || 0}</span>
                            <span className="text-slate-400"> / {req.unitsRequested} res</span>
                            {req.fulfilledUnits > 0 && (
                              <span className="ml-1 text-emerald-600 font-semibold">({req.fulfilledUnits} issued)</span>
                            )}
                          </div>
                        </TableCell>

                        <TableCell>{getUrgencyBadge(req.urgency)}</TableCell>

                        <TableCell>{getStatusBadge(req.status)}</TableCell>

                        <TableCell className="text-right">
                          {!isFullyReserved && !isFulfilled && (
                            <Button
                              size="sm"
                              className="rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white shadow-xs text-xs"
                              onClick={() => openReserveModal(req)}
                            >
                              <Lock className="w-3 h-3 mr-1" />
                              Reserve Unit
                            </Button>
                          )}

                          {isFullyReserved && !isFulfilled && (
                            <span className="text-xs font-semibold text-teal-700 bg-teal-50 px-2 py-1 rounded-md border border-teal-200">
                              Ready for Issue
                            </span>
                          )}

                          {isFulfilled && (
                            <span className="text-xs font-semibold text-emerald-600 flex items-center justify-end">
                              <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Completed
                            </span>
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

      {/* Reservation Modal */}
      <Modal
        isOpen={!!reservingRequest}
        onClose={() => setReservingRequest(null)}
        title="Reserve Blood Unit for Request"
        className="sm:max-w-lg"
      >
        <form onSubmit={handleReserve} className="space-y-4">
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80">
            <div className="flex items-center justify-between text-xs text-slate-600 mb-1">
              <span>Request Reference:</span>
              <span className="font-mono font-bold text-slate-900">{reservingRequest?.requestCode}</span>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-600 mb-1">
              <span>Hospital:</span>
              <span className="font-semibold text-slate-800">{reservingRequest?.hospitalId?.name}</span>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>Target Component:</span>
              <span className="font-semibold text-slate-800">
                {reservingRequest?.bloodGroup} ({(reservingRequest?.componentType || 'PRBC').replace(/_/g, ' ')})
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wider">
              Select Available Stock Unit to Lock & Reserve
            </label>
            {actionLoading ? (
              <div className="py-6 text-center text-xs text-slate-500">Checking inventory availability...</div>
            ) : availableComponents.length === 0 ? (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-xs">
                No matching available units found in stock for this blood group and component. Ensure units are released in the laboratory.
              </div>
            ) : (
              <select
                value={selectedComponentId}
                onChange={(e) => setSelectedComponentId(e.target.value)}
                className="w-full text-xs font-mono border border-slate-200 rounded-lg p-2.5 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
              >
                {availableComponents.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.componentCode} — {c.bloodGroup} {c.rhFactor} — {c.volume || 250}ml (Exp: {new Date(c.expiryDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })})
                  </option>
                ))}
              </select>
            )}
            <p className="text-[11px] text-slate-500 mt-1">
              Reserving atomic locks this unit, preventing double-allocation and moving it out of general availability.
            </p>
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-lg"
              onClick={() => setReservingRequest(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={availableComponents.length === 0 || actionLoading}
              isLoading={actionLoading}
              className="rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white shadow-xs"
            >
              Confirm Reservation Lock
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default StaffRequestList;
