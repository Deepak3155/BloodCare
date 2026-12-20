import React, { useState, useEffect, useCallback } from 'react';
import { 
  Building, Search, Plus, Eye, Edit3, CheckCircle2, XCircle, 
  RefreshCw, MapPin, Phone, Mail, Clock, Shield, Network, Compass
} from 'lucide-react';
import { 
  getBranches, createBranch, updateBranch 
} from '../../../features/branches/services/branchApi';
import { getBloodBanks } from '../../../features/bloodBanks/services/bloodBankApi';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Badge } from '../../../components/ui/Badge';
import { Modal } from '../../../components/ui/Modal';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { EmptyState } from '../../../components/ui/EmptyState';
import { LoadingSpinner } from '../../../components/ui/LoadingSpinner';
import { toast } from '../../../components/ui/Toast';
import LocationPicker from '../../../components/common/LocationPicker';

export default function BranchList() {
  const [branches, setBranches] = useState([]);
  const [bloodBanks, setBloodBanks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 1 });
  const [searchTerm, setSearchTerm] = useState('');
  const [bankFilter, setBankFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Modals state
  const [selectedBranch, setSelectedBranch] = useState(null);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [confirmStatusBranch, setConfirmStatusBranch] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Form states
  const [formData, setFormData] = useState({
    bloodBankId: '',
    name: '',
    registrationNumber: '',
    phone: '',
    email: '',
    address: '',
    city: '',
    state: '',
    country: 'India',
    postalCode: '',
    latitude: null,
    longitude: null,
    operatingHours: '08:00 - 20:00',
    storageFacilities: ['WALK_IN_FREEZER', 'PLATELET_AGITATOR'],
    status: 'ACTIVE'
  });

  // Load parent blood banks for dropdown selector
  useEffect(() => {
    async function loadBloodBanks() {
      try {
        const res = await getBloodBanks({ limit: 100, status: 'ACTIVE' });
        const list = res.data?.data?.bloodBanks || res.data?.data?.items || [];
        setBloodBanks(list);
      } catch (err) {
        console.error('Failed to load blood banks for dropdown', err);
      }
    }
    loadBloodBanks();
  }, []);

  const fetchBranches = useCallback(async (page = 1, search = searchTerm, bloodBankId = bankFilter, status = statusFilter) => {
    setLoading(true);
    try {
      const params = { page, limit: 10 };
      if (search.trim()) params.search = search.trim();
      if (bloodBankId) params.bloodBankId = bloodBankId;
      if (status) params.status = status;

      const res = await getBranches(params);
      const data = res.data?.data || {};
      setBranches(data.items || data.branches || []);
      if (data.pagination) {
        setPagination(data.pagination);
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to load branch directory');
    } finally {
      setLoading(false);
    }
  }, [searchTerm, bankFilter, statusFilter]);

  useEffect(() => {
    fetchBranches(1, searchTerm, bankFilter, statusFilter);
  }, [bankFilter, statusFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchBranches(1, searchTerm, bankFilter, statusFilter);
  };

  const handleOpenEdit = (branch) => {
    setFormData({
      bloodBankId: branch.bloodBankId?._id || branch.bloodBankId || '',
      name: branch.name || '',
      registrationNumber: branch.registrationNumber || '',
      phone: branch.phone || '',
      email: branch.email || '',
      address: branch.address || '',
      city: branch.city || '',
      state: branch.state || '',
      country: branch.country || 'India',
      postalCode: branch.postalCode || '',
      latitude: branch.latitude ?? null,
      longitude: branch.longitude ?? null,
      operatingHours: branch.operatingHours || '08:00 - 20:00',
      storageFacilities: branch.storageFacilities || ['WALK_IN_FREEZER'],
      status: branch.status || 'ACTIVE'
    });
    setSelectedBranch(branch);
    setEditModalOpen(true);
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!formData.bloodBankId) {
      toast.error('Please select a parent blood bank facility');
      return;
    }
    setSubmitting(true);
    try {
      await createBranch(formData);
      toast.success('Branch facility created successfully');
      setCreateModalOpen(false);
      fetchBranches(pagination.page);
    } catch (err) {
      console.error(err);
      const msg = err.response?.data?.message || err.response?.data?.error || 'Branch creation failed';
      toast.error(typeof msg === 'string' ? msg : 'Branch creation validation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!selectedBranch) return;
    setSubmitting(true);
    try {
      const payload = { ...formData };
      delete payload.bloodBankId; // Immutable parent reference
      delete payload.branchCode;  // Immutable system identifier
      await updateBranch(selectedBranch._id, payload);
      toast.success('Branch details updated successfully');
      setEditModalOpen(false);
      fetchBranches(pagination.page);
    } catch (err) {
      console.error(err);
      const msg = err.response?.data?.message || err.response?.data?.error || 'Update failed';
      toast.error(typeof msg === 'string' ? msg : 'Branch update failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!confirmStatusBranch) return;
    const newStatus = confirmStatusBranch.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await updateBranch(confirmStatusBranch._id, { status: newStatus });
      toast.success(`Branch status updated to ${newStatus}`);
      setConfirmStatusBranch(null);
      fetchBranches(pagination.page);
    } catch (err) {
      console.error(err);
      toast.error('Failed to change branch status');
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'ACTIVE':
        return <Badge variant="success" className="bg-emerald-50 text-emerald-700 border-emerald-200">ACTIVE</Badge>;
      case 'INACTIVE':
        return <Badge variant="warning" className="bg-amber-50 text-amber-700 border-amber-200">INACTIVE</Badge>;
      case 'SUSPENDED':
        return <Badge variant="danger" className="bg-rose-50 text-rose-700 border-rose-200">SUSPENDED</Badge>;
      default:
        return <Badge>{status || 'UNKNOWN'}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-[#E2E8F0]">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-[#142B4A]">Branch Management</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-teal-50 text-[#0D9488] font-semibold border border-teal-200">
              {pagination.total} Registered Branches
            </span>
          </div>
          <p className="text-sm text-[#64748B] mt-1">
            Satellite collection centers, processing units and distribution nodes across Karnataka.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            onClick={() => fetchBranches(pagination.page)}
            className="border-[#E2E8F0] text-[#172B4D] hover:bg-slate-50"
          >
            <RefreshCw className="w-4 h-4 mr-2" /> Refresh
          </Button>
          <Button 
            onClick={() => {
              setFormData({
                bloodBankId: bloodBanks[0]?._id || '',
                name: '',
                registrationNumber: '',
                phone: '',
                email: '',
                address: '',
                city: '',
                state: 'Karnataka',
                country: 'India',
                postalCode: '',
                latitude: null,
                longitude: null,
                operatingHours: '08:00 - 20:00',
                storageFacilities: ['WALK_IN_FREEZER', 'PLATELET_AGITATOR'],
                status: 'ACTIVE'
              });
              setCreateModalOpen(true);
            }} 
            className="bg-[#0D9488] hover:bg-[#0b7a6f] text-white"
          >
            <Plus className="w-4 h-4 mr-2" /> Create Branch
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
              placeholder="Search by branch name, code, or city..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 bg-[#F5F7FA] border-[#E2E8F0] text-sm focus:bg-white"
            />
          </div>
          <Button type="submit" className="bg-[#142B4A] hover:bg-[#1a385f] text-white">
            Search
          </Button>
        </form>

        <div className="sm:w-60">
          <select
            value={bankFilter}
            onChange={(e) => setBankFilter(e.target.value)}
            className="w-full h-10 px-3 py-2 text-sm bg-[#F5F7FA] border border-[#E2E8F0] rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
          >
            <option value="">All Parent Facilities</option>
            {bloodBanks.map((b) => (
              <option key={b._id} value={b._id}>{b.name}</option>
            ))}
          </select>
        </div>

        <div className="sm:w-44">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full h-10 px-3 py-2 text-sm bg-[#F5F7FA] border border-[#E2E8F0] rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
          >
            <option value="">All Statuses</option>
            <option value="ACTIVE">Active Branches</option>
            <option value="INACTIVE">Inactive Branches</option>
            <option value="SUSPENDED">Suspended Branches</option>
          </select>
        </div>
      </div>

      {/* Branch Directory Table */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-20 flex justify-center items-center">
            <LoadingSpinner text="Loading branch directory..." />
          </div>
        ) : branches.length === 0 ? (
          <EmptyState
            icon={Building}
            title="No Branches Found"
            description={searchTerm || bankFilter || statusFilter ? "No branches match your current filters." : "No branches registered yet."}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
              <thead className="bg-[#F5F7FA] text-[#64748B] font-semibold text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-3.5">Branch Name & Code</th>
                  <th className="px-5 py-3.5">Parent Blood Bank</th>
                  <th className="px-5 py-3.5">Location</th>
                  <th className="px-5 py-3.5">Contact</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Operating Hours</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-[#172B4D]">
                {branches.map((br) => (
                  <tr key={br._id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-4 font-medium text-[#142B4A]">
                      <div className="flex items-center gap-2">
                        <Building className="w-4 h-4 text-[#0D9488] shrink-0" />
                        <div>
                          <span>{br.name}</span>
                          <span className="block font-mono text-xs text-[#64748B]">Code: {br.branchCode}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-1.5 text-xs text-[#172B4D]">
                        <Network className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                        <span className="font-semibold">{br.bloodBankId?.name || 'Assigned Blood Bank'}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-1.5 text-xs text-[#64748B]">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{br.city || 'Regional'}, {br.state || 'Karnataka'}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="text-xs space-y-0.5 text-[#64748B]">
                        <div className="flex items-center gap-1">
                          <Phone className="w-3 h-3 text-slate-400" />
                          <span>{br.phone || 'N/A'}</span>
                        </div>
                        <div className="flex items-center gap-1 truncate max-w-[150px]">
                          <Mail className="w-3 h-3 text-slate-400" />
                          <span>{br.email || 'N/A'}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      {getStatusBadge(br.status)}
                    </td>
                    <td className="px-5 py-4 text-xs text-[#64748B]">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>{br.operatingHours || '08:00 - 20:00'}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => {
                            setSelectedBranch(br);
                            setDetailsModalOpen(true);
                          }}
                          className="p-1.5 text-[#64748B] hover:text-[#142B4A] hover:bg-slate-100 rounded-md transition-colors"
                          title="View Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleOpenEdit(br)}
                          className="p-1.5 text-[#64748B] hover:text-[#0D9488] hover:bg-teal-50 rounded-md transition-colors"
                          title="Edit Branch"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setConfirmStatusBranch(br)}
                          className={`p-1.5 rounded-md transition-colors ${
                            br.status === 'ACTIVE' 
                              ? 'text-amber-600 hover:bg-amber-50' 
                              : 'text-emerald-600 hover:bg-emerald-50'
                          }`}
                          title={br.status === 'ACTIVE' ? 'Deactivate Branch' : 'Activate Branch'}
                        >
                          {br.status === 'ACTIVE' ? <XCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                        </button>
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
              <span className="font-semibold text-[#142B4A]">{pagination.pages}</span> ({pagination.total} total branches)
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page <= 1}
                onClick={() => fetchBranches(pagination.page - 1)}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page >= pagination.pages}
                onClick={() => fetchBranches(pagination.page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Details Modal */}
      {selectedBranch && (
        <Modal
          isOpen={detailsModalOpen}
          onClose={() => setDetailsModalOpen(false)}
          title="Branch Node Details"
          size="lg"
        >
          <div className="space-y-5 text-sm">
            <div className="flex items-start justify-between pb-3 border-b border-[#E2E8F0]">
              <div>
                <h3 className="text-lg font-bold text-[#142B4A]">{selectedBranch.name}</h3>
                <p className="text-xs font-mono text-[#64748B]">Branch Identifier: {selectedBranch.branchCode}</p>
                <p className="text-xs text-teal-700 font-semibold mt-0.5">
                  Parent Repository: {selectedBranch.bloodBankId?.name || 'Central Blood Bank'}
                </p>
              </div>
              <div>{getStatusBadge(selectedBranch.status)}</div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-[#F5F7FA] p-3.5 rounded-lg border border-[#E2E8F0] space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#142B4A] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#0D9488]" /> Facility Location
                </h4>
                <p className="text-xs text-[#172B4D]">{selectedBranch.address || 'Address unrecorded'}</p>
                <p className="text-xs text-[#64748B]">
                  {selectedBranch.city}, {selectedBranch.state} - {selectedBranch.postalCode}
                </p>
                <p className="text-xs text-[#64748B]">{selectedBranch.country || 'India'}</p>
                {selectedBranch.latitude != null && selectedBranch.longitude != null && (
                  <p className="text-xs text-[#0D9488] font-mono flex items-center gap-1 pt-1">
                    <Compass className="w-3 h-3" />
                    <span>GPS: {selectedBranch.latitude.toFixed(4)}°, {selectedBranch.longitude.toFixed(4)}°</span>
                  </p>
                )}
              </div>

              <div className="bg-[#F5F7FA] p-3.5 rounded-lg border border-[#E2E8F0] space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#142B4A] flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-[#0D9488]" /> Operational Specifications
                </h4>
                <p className="text-xs text-[#172B4D]">Direct Phone: {selectedBranch.phone || 'N/A'}</p>
                <p className="text-xs text-[#172B4D]">Contact Email: {selectedBranch.email || 'N/A'}</p>
                <p className="text-xs text-[#64748B] flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Operating Hours: {selectedBranch.operatingHours || '08:00 - 20:00'}
                </p>
              </div>
            </div>

            {selectedBranch.storageFacilities && selectedBranch.storageFacilities.length > 0 && (
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#142B4A] mb-2">
                  Configured Cold Storage Capabilities
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {selectedBranch.storageFacilities.map((fac, idx) => (
                    <span key={idx} className="px-2 py-0.5 rounded text-xs bg-white border border-slate-200 text-[#172B4D] font-mono">
                      {fac}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-2 text-xs text-[#64748B] border-t border-[#E2E8F0] flex justify-between">
              <span>Commissioned: {selectedBranch.createdAt ? new Date(selectedBranch.createdAt).toLocaleString() : 'N/A'}</span>
              <span>Updated: {selectedBranch.updatedAt ? new Date(selectedBranch.updatedAt).toLocaleString() : 'N/A'}</span>
            </div>
          </div>
        </Modal>
      )}

      {/* Create Branch Modal */}
      <Modal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Commission New Satellite Branch"
        size="lg"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-[#172B4D] mb-1">Parent Blood Bank *</label>
            <select
              name="bloodBankId"
              required
              value={formData.bloodBankId}
              onChange={(e) => setFormData({ ...formData, bloodBankId: e.target.value })}
              className="w-full h-10 px-3 py-2 text-sm bg-white border border-[#E2E8F0] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
            >
              <option value="">Select Parent Blood Bank</option>
              {bloodBanks.map((b) => (
                <option key={b._id} value={b._id}>{b.name} ({b.city || 'Karnataka'})</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Branch Name *</label>
              <Input
                name="name"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Indiranagar Collection Centre"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Registration / Permit No.</label>
              <Input
                value={formData.registrationNumber}
                onChange={(e) => setFormData({ ...formData, registrationNumber: e.target.value })}
                placeholder="Optional legal reference"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Phone Contact</label>
              <Input
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="+91 80 9876 5432"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Branch Email</label>
              <Input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="branch.indiranagar@bloodcare.org"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-[#172B4D]">Facility Location & Address *</label>
            </div>
            <div className="mb-2">
              <LocationPicker
                compact
                buttonLabel="Detect Facility GPS Location"
                currentLocation={{
                  city: formData.city,
                  state: formData.state,
                  postalCode: formData.postalCode,
                  latitude: formData.latitude,
                  longitude: formData.longitude
                }}
                onLocationConfirmed={(loc) => {
                  setFormData((prev) => ({
                    ...prev,
                    address: loc.address || prev.address,
                    city: loc.city || prev.city,
                    state: loc.state || prev.state,
                    postalCode: loc.postalCode || prev.postalCode,
                    country: loc.country || prev.country,
                    latitude: loc.latitude,
                    longitude: loc.longitude
                  }));
                  toast.success('Facility GPS coordinates and address updated.');
                }}
              />
            </div>
            <Input
              name="address"
              required
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              placeholder="e.g. 45 100ft Road, HAL 2nd Stage"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">City *</label>
              <Input
                name="city"
                required
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                placeholder="Bengaluru"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">State *</label>
              <Input
                name="state"
                required
                value={formData.state}
                onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                placeholder="Karnataka"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Postal Code *</label>
              <Input
                name="postalCode"
                required
                value={formData.postalCode}
                onChange={(e) => setFormData({ ...formData, postalCode: e.target.value })}
                placeholder="560038"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Operating Hours</label>
              <Input
                value={formData.operatingHours}
                onChange={(e) => setFormData({ ...formData, operatingHours: e.target.value })}
                placeholder="08:00 - 20:00"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Initial Status</label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="w-full h-10 px-3 py-2 text-sm bg-white border border-[#E2E8F0] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="INACTIVE">INACTIVE</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
            <Button type="button" variant="outline" onClick={() => setCreateModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={submitting} className="bg-[#0D9488] hover:bg-[#0b7a6f] text-white">
              Commission Branch
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Branch Modal */}
      <Modal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title="Edit Branch Node"
        size="lg"
      >
        <form onSubmit={handleEditSubmit} className="space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Branch Name *</label>
              <Input
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Branch Code (Locked)</label>
              <Input
                disabled
                value={selectedBranch?.branchCode || ''}
                className="bg-slate-100 text-slate-500 cursor-not-allowed"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Direct Phone</label>
              <Input
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Branch Email</label>
              <Input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-[#172B4D]">Facility Location & Address *</label>
            </div>
            <div className="mb-2">
              <LocationPicker
                compact
                buttonLabel="Update Facility GPS Location"
                currentLocation={{
                  city: formData.city,
                  state: formData.state,
                  postalCode: formData.postalCode,
                  latitude: formData.latitude,
                  longitude: formData.longitude
                }}
                onLocationConfirmed={(loc) => {
                  setFormData((prev) => ({
                    ...prev,
                    address: loc.address || prev.address,
                    city: loc.city || prev.city,
                    state: loc.state || prev.state,
                    postalCode: loc.postalCode || prev.postalCode,
                    country: loc.country || prev.country,
                    latitude: loc.latitude,
                    longitude: loc.longitude
                  }));
                  toast.success('Updated GPS coordinates and address ready to save.');
                }}
              />
            </div>
            <Input
              required
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">City *</label>
              <Input
                required
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">State *</label>
              <Input
                required
                value={formData.state}
                onChange={(e) => setFormData({ ...formData, state: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Postal Code *</label>
              <Input
                required
                value={formData.postalCode}
                onChange={(e) => setFormData({ ...formData, postalCode: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Operating Hours</label>
              <Input
                value={formData.operatingHours}
                onChange={(e) => setFormData({ ...formData, operatingHours: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Status</label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="w-full h-10 px-3 py-2 text-sm bg-white border border-[#E2E8F0] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="INACTIVE">INACTIVE</option>
                <option value="SUSPENDED">SUSPENDED</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
            <Button type="button" variant="outline" onClick={() => setEditModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={submitting} className="bg-[#0D9488] hover:bg-[#0b7a6f] text-white">
              Save Branch Details
            </Button>
          </div>
        </form>
      </Modal>

      {/* Status Toggle Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(confirmStatusBranch)}
        onClose={() => setConfirmStatusBranch(null)}
        onConfirm={handleToggleStatus}
        title={confirmStatusBranch?.status === 'ACTIVE' ? 'Deactivate Branch Node' : 'Activate Branch Node'}
        message={
          confirmStatusBranch?.status === 'ACTIVE'
            ? `Are you sure you want to deactivate ${confirmStatusBranch?.name}? Staff assigned to this branch will have collection activities paused.`
            : `Are you sure you want to activate ${confirmStatusBranch?.name}?`
        }
        confirmText={confirmStatusBranch?.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
        variant={confirmStatusBranch?.status === 'ACTIVE' ? 'danger' : 'primary'}
      />
    </div>
  );
}
