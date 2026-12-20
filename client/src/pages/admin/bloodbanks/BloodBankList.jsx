import React, { useState, useEffect, useCallback } from 'react';
import { 
  Building2, Search, Plus, Eye, Edit3, CheckCircle2, XCircle, 
  RefreshCw, MapPin, Phone, Mail, Clock, Shield, Compass
} from 'lucide-react';
import { 
  getBloodBanks, getBloodBank, createBloodBank, updateBloodBank 
} from '../../../features/bloodBanks/services/bloodBankApi';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Badge } from '../../../components/ui/Badge';
import { Modal } from '../../../components/ui/Modal';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { EmptyState } from '../../../components/ui/EmptyState';
import { LoadingSpinner } from '../../../components/ui/LoadingSpinner';
import { toast } from '../../../components/ui/Toast';
import LocationPicker from '../../../components/common/LocationPicker';

export default function BloodBankList() {
  const [bloodBanks, setBloodBanks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 1 });
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  
  // Modals state
  const [selectedBank, setSelectedBank] = useState(null);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [confirmStatusBank, setConfirmStatusBank] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Form states
  const [formData, setFormData] = useState({
    name: '',
    registrationNumber: '',
    licenseNumber: '',
    contactPhone: '',
    contactEmail: '',
    address: '',
    city: '',
    state: '',
    country: 'India',
    postalCode: '',
    latitude: null,
    longitude: null,
    operatingHours: '24/7 Service',
    status: 'ACTIVE'
  });

  const fetchBloodBanks = useCallback(async (page = 1, search = searchTerm, status = statusFilter) => {
    setLoading(true);
    try {
      const params = { page, limit: 10 };
      if (search.trim()) params.search = search.trim();
      if (status) params.status = status;
      
      const res = await getBloodBanks(params);
      const data = res.data?.data || {};
      setBloodBanks(data.bloodBanks || data.items || []);
      if (data.pagination) {
        setPagination(data.pagination);
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to load blood banks directory');
    } finally {
      setLoading(false);
    }
  }, [searchTerm, statusFilter]);

  useEffect(() => {
    fetchBloodBanks(1, searchTerm, statusFilter);
  }, [statusFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchBloodBanks(1, searchTerm, statusFilter);
  };

  const handleOpenDetails = async (bank) => {
    try {
      const res = await getBloodBank(bank._id);
      setSelectedBank(res.data?.data || bank);
      setDetailsModalOpen(true);
    } catch (err) {
      console.error(err);
      setSelectedBank(bank);
      setDetailsModalOpen(true);
    }
  };

  const handleOpenEdit = (bank) => {
    setFormData({
      name: bank.name || '',
      registrationNumber: bank.registrationNumber || '',
      licenseNumber: bank.licenseNumber || '',
      contactPhone: bank.contactPhone || '',
      contactEmail: bank.contactEmail || '',
      address: bank.address || '',
      city: bank.city || '',
      state: bank.state || '',
      country: bank.country || 'India',
      postalCode: bank.postalCode || '',
      latitude: bank.latitude ?? null,
      longitude: bank.longitude ?? null,
      operatingHours: bank.operatingHours || '24/7 Service',
      status: bank.status || 'ACTIVE'
    });
    setSelectedBank(bank);
    setEditModalOpen(true);
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await createBloodBank(formData);
      toast.success('Blood Bank registered successfully');
      setCreateModalOpen(false);
      fetchBloodBanks(pagination.page);
    } catch (err) {
      console.error(err);
      const msg = err.response?.data?.message || err.response?.data?.error || 'Registration failed';
      toast.error(typeof msg === 'string' ? msg : 'Registration validation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!selectedBank) return;
    setSubmitting(true);
    try {
      const payload = { ...formData };
      delete payload.registrationNumber; // registrationNumber is immutable in existing schema
      await updateBloodBank(selectedBank._id, payload);
      toast.success('Blood Bank updated successfully');
      setEditModalOpen(false);
      fetchBloodBanks(pagination.page);
    } catch (err) {
      console.error(err);
      const msg = err.response?.data?.message || err.response?.data?.error || 'Update failed';
      toast.error(typeof msg === 'string' ? msg : 'Update validation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!confirmStatusBank) return;
    const newStatus = confirmStatusBank.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await updateBloodBank(confirmStatusBank._id, { status: newStatus });
      toast.success(`Facility marked as ${newStatus}`);
      setConfirmStatusBank(null);
      fetchBloodBanks(pagination.page);
    } catch (err) {
      console.error(err);
      toast.error('Failed to change facility status');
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
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-[#E2E8F0]">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-[#142B4A]">Blood Bank Management</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-teal-50 text-[#0D9488] font-semibold border border-teal-200">
              {pagination.total} Registered
            </span>
          </div>
          <p className="text-sm text-[#64748B] mt-1">
            Statewide directory of registered blood centers, parent repositories and cold-chain facilities.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            onClick={() => fetchBloodBanks(pagination.page)} 
            className="border-[#E2E8F0] text-[#172B4D] hover:bg-slate-50"
          >
            <RefreshCw className="w-4 h-4 mr-2" /> Refresh
          </Button>
          <Button 
            onClick={() => {
              setFormData({
                name: '',
                registrationNumber: `BB-REG-${Date.now().toString().slice(-4)}`,
                licenseNumber: '',
                contactPhone: '',
                contactEmail: '',
                address: '',
                city: '',
                state: 'Karnataka',
                country: 'India',
                postalCode: '',
                latitude: null,
                longitude: null,
                operatingHours: '24/7 Service',
                status: 'ACTIVE'
              });
              setCreateModalOpen(true);
            }} 
            className="bg-[#0D9488] hover:bg-[#0b7a6f] text-white"
          >
            <Plus className="w-4 h-4 mr-2" /> Register Blood Bank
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
              placeholder="Search by name, city, or registration number..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 bg-[#F5F7FA] border-[#E2E8F0] text-sm focus:bg-white"
            />
          </div>
          <Button type="submit" className="bg-[#142B4A] hover:bg-[#1a385f] text-white">
            Search
          </Button>
        </form>
        <div className="sm:w-48">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full h-10 px-3 py-2 text-sm bg-[#F5F7FA] border border-[#E2E8F0] rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
          >
            <option value="">All Statuses</option>
            <option value="ACTIVE">Active Facilities</option>
            <option value="INACTIVE">Inactive Facilities</option>
            <option value="SUSPENDED">Suspended Facilities</option>
          </select>
        </div>
      </div>

      {/* Blood Bank Directory Table */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-20 flex justify-center items-center">
            <LoadingSpinner text="Loading blood banks directory..." />
          </div>
        ) : bloodBanks.length === 0 ? (
          <EmptyState
            icon={Building2}
            title="No Blood Banks Found"
            description={searchTerm || statusFilter ? "No blood centers match your filter criteria." : "No blood centers registered yet."}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
              <thead className="bg-[#F5F7FA] text-[#64748B] font-semibold text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-3.5">Facility Name</th>
                  <th className="px-5 py-3.5">Registration Code</th>
                  <th className="px-5 py-3.5">Location</th>
                  <th className="px-5 py-3.5">Contact</th>
                  <th className="px-5 py-3.5 text-center">Branches</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Enrolled Date</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-[#172B4D]">
                {bloodBanks.map((bank) => (
                  <tr key={bank._id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-4 font-medium text-[#142B4A]">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-[#0D9488] shrink-0" />
                        <span>{bank.name}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-[#64748B]">
                      {bank.registrationNumber || 'N/A'}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-1.5 text-xs text-[#64748B]">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{bank.city || 'Regional'}, {bank.state || 'Karnataka'}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="text-xs space-y-0.5 text-[#64748B]">
                        <div className="flex items-center gap-1">
                          <Phone className="w-3 h-3 text-slate-400" />
                          <span>{bank.contactPhone || 'N/A'}</span>
                        </div>
                        <div className="flex items-center gap-1 truncate max-w-[160px]">
                          <Mail className="w-3 h-3 text-slate-400" />
                          <span>{bank.contactEmail || 'N/A'}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-center">
                      <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-[#172B4D]">
                        {bank.branchCount || bank.branches?.length || 0}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      {getStatusBadge(bank.status)}
                    </td>
                    <td className="px-5 py-4 text-xs text-[#64748B]">
                      {bank.createdAt ? new Date(bank.createdAt).toLocaleDateString() : 'N/A'}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => handleOpenDetails(bank)}
                          className="p-1.5 text-[#64748B] hover:text-[#142B4A] hover:bg-slate-100 rounded-md transition-colors"
                          title="View Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleOpenEdit(bank)}
                          className="p-1.5 text-[#64748B] hover:text-[#0D9488] hover:bg-teal-50 rounded-md transition-colors"
                          title="Edit Details"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setConfirmStatusBank(bank)}
                          className={`p-1.5 rounded-md transition-colors ${
                            bank.status === 'ACTIVE' 
                              ? 'text-amber-600 hover:bg-amber-50' 
                              : 'text-emerald-600 hover:bg-emerald-50'
                          }`}
                          title={bank.status === 'ACTIVE' ? 'Deactivate Facility' : 'Activate Facility'}
                        >
                          {bank.status === 'ACTIVE' ? <XCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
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
              <span className="font-semibold text-[#142B4A]">{pagination.pages}</span> ({pagination.total} total facilities)
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page <= 1}
                onClick={() => fetchBloodBanks(pagination.page - 1)}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page >= pagination.pages}
                onClick={() => fetchBloodBanks(pagination.page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Details Modal */}
      {selectedBank && (
        <Modal
          isOpen={detailsModalOpen}
          onClose={() => setDetailsModalOpen(false)}
          title="Blood Bank Facility Dossier"
          size="lg"
        >
          <div className="space-y-5 text-sm">
            <div className="flex items-start justify-between pb-3 border-b border-[#E2E8F0]">
              <div>
                <h3 className="text-lg font-bold text-[#142B4A]">{selectedBank.name}</h3>
                <p className="text-xs font-mono text-[#64748B]">Legal Code: {selectedBank.registrationNumber}</p>
                {selectedBank.licenseNumber && (
                  <p className="text-xs text-[#64748B]">Facility License: {selectedBank.licenseNumber}</p>
                )}
              </div>
              <div>{getStatusBadge(selectedBank.status)}</div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-[#F5F7FA] p-3.5 rounded-lg border border-[#E2E8F0] space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#142B4A] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#0D9488]" /> Facility Location
                </h4>
                <p className="text-xs text-[#172B4D]">{selectedBank.address || 'Address unrecorded'}</p>
                <p className="text-xs text-[#64748B]">
                  {selectedBank.city}, {selectedBank.state} - {selectedBank.postalCode}
                </p>
                <p className="text-xs text-[#64748B]">{selectedBank.country || 'India'}</p>
                {selectedBank.latitude != null && selectedBank.longitude != null && (
                  <p className="text-xs text-[#0D9488] font-mono flex items-center gap-1 pt-1">
                    <Compass className="w-3 h-3" />
                    <span>GPS: {selectedBank.latitude.toFixed(4)}°, {selectedBank.longitude.toFixed(4)}°</span>
                  </p>
                )}
              </div>

              <div className="bg-[#F5F7FA] p-3.5 rounded-lg border border-[#E2E8F0] space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#142B4A] flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-[#0D9488]" /> Administrative Contacts
                </h4>
                <p className="text-xs text-[#172B4D]">Phone: {selectedBank.contactPhone || 'N/A'}</p>
                <p className="text-xs text-[#172B4D]">Email: {selectedBank.contactEmail || 'N/A'}</p>
                <p className="text-xs text-[#64748B] flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Hours: {selectedBank.operatingHours || '24/7 Service'}
                </p>
              </div>
            </div>

            {/* Associated Branches Section */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#142B4A] mb-2 flex items-center justify-between">
                <span>Associated Operating Branches</span>
                <span className="text-xs font-normal text-[#64748B]">
                  {selectedBank.branches?.length || 0} Connected
                </span>
              </h4>
              {selectedBank.branches && selectedBank.branches.length > 0 ? (
                <div className="border border-[#E2E8F0] rounded-lg divide-y divide-[#E2E8F0] max-h-48 overflow-y-auto">
                  {selectedBank.branches.map((br) => (
                    <div key={br._id} className="p-2.5 flex items-center justify-between text-xs hover:bg-slate-50">
                      <div>
                        <span className="font-semibold text-[#142B4A]">{br.name}</span>
                        <span className="ml-2 font-mono text-slate-500">({br.branchCode})</span>
                        <p className="text-slate-500">{br.city}, {br.state}</p>
                      </div>
                      <div>{getStatusBadge(br.status)}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#64748B] italic p-3 bg-[#F5F7FA] rounded-md border border-dashed border-[#E2E8F0]">
                  No satellite branches registered under this parent facility yet.
                </p>
              )}
            </div>

            <div className="pt-2 text-xs text-[#64748B] border-t border-[#E2E8F0] flex justify-between">
              <span>Enrolled: {selectedBank.createdAt ? new Date(selectedBank.createdAt).toLocaleString() : 'N/A'}</span>
              <span>Last Modified: {selectedBank.updatedAt ? new Date(selectedBank.updatedAt).toLocaleString() : 'N/A'}</span>
            </div>
          </div>
        </Modal>
      )}

      {/* Create Blood Bank Modal */}
      <Modal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Register New Blood Bank"
        size="lg"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Facility Name *</label>
              <Input
                name="name"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Bangalore Cryo-Vault Central"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Registration Code *</label>
              <Input
                name="registrationNumber"
                required
                value={formData.registrationNumber}
                onChange={(e) => setFormData({ ...formData, registrationNumber: e.target.value })}
                placeholder="e.g. BB-REG-9801"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Contact Phone *</label>
              <Input
                name="contactPhone"
                required
                value={formData.contactPhone}
                onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
                placeholder="+91 80 2345 6789"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Contact Email *</label>
              <Input
                name="contactEmail"
                type="email"
                required
                value={formData.contactEmail}
                onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
                placeholder="admin@cryovault.org"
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
                  toast.success('Facility location & coordinates auto-filled.');
                }}
              />
            </div>
            <Input
              name="address"
              required
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              placeholder="e.g. 102 Healthcare Avenue, Medical District"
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
                placeholder="560001"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Operating Hours</label>
              <Input
                value={formData.operatingHours}
                onChange={(e) => setFormData({ ...formData, operatingHours: e.target.value })}
                placeholder="24/7 Service"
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
              Register Facility
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Blood Bank Modal */}
      <Modal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title="Edit Blood Bank Facility"
        size="lg"
      >
        <form onSubmit={handleEditSubmit} className="space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Facility Name *</label>
              <Input
                name="name"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Registration Code (Locked)</label>
              <Input
                disabled
                value={formData.registrationNumber}
                className="bg-slate-100 text-slate-500 cursor-not-allowed"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Contact Phone *</label>
              <Input
                required
                value={formData.contactPhone}
                onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Contact Email *</label>
              <Input
                type="email"
                required
                value={formData.contactEmail}
                onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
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
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Facility Status</label>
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
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      {/* Status Toggle Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(confirmStatusBank)}
        onClose={() => setConfirmStatusBank(null)}
        onConfirm={handleToggleStatus}
        title={confirmStatusBank?.status === 'ACTIVE' ? 'Deactivate Blood Bank Facility' : 'Activate Blood Bank Facility'}
        message={
          confirmStatusBank?.status === 'ACTIVE'
            ? `Are you sure you want to mark ${confirmStatusBank?.name} as INACTIVE? This will prevent new inventory allocations until reactivated.`
            : `Are you sure you want to mark ${confirmStatusBank?.name} as ACTIVE?`
        }
        confirmText={confirmStatusBank?.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
        variant={confirmStatusBank?.status === 'ACTIVE' ? 'danger' : 'primary'}
      />
    </div>
  );
}
