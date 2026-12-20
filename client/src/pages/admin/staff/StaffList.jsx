import React, { useState, useEffect, useCallback } from 'react';
import { 
  Shield, Search, Plus, Eye, RefreshCw, 
  CheckCircle2, XCircle, Mail
} from 'lucide-react';
import { getStaffList, createStaff, updateStaffStatus } from '../../../features/staff/services/staffApi';
import { getBloodBanks } from '../../../features/bloodBanks/services/bloodBankApi';
import { getBranches } from '../../../features/branches/services/branchApi';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Badge } from '../../../components/ui/Badge';
import { Modal } from '../../../components/ui/Modal';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { EmptyState } from '../../../components/ui/EmptyState';
import { LoadingSpinner } from '../../../components/ui/LoadingSpinner';
import { toast } from '../../../components/ui/Toast';
import useAuthStore from '../../../store/authStore';

export default function StaffList() {
  const { user } = useAuthStore();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  const [staffList, setStaffList] = useState([]);
  const [bloodBanks, setBloodBanks] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 1 });
  
  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [bankFilter, setBankFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Modals state
  const [selectedStaff, setSelectedStaff] = useState(null);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [confirmStatusStaff, setConfirmStatusStaff] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Form states
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    role: 'STAFF',
    bloodBankId: '',
    branchId: '',
    designation: 'Laboratory Technician',
    department: 'Blood Bank Operations'
  });

  // Load blood banks & branches for dropdowns
  useEffect(() => {
    async function loadFacilities() {
      try {
        const [banksRes, branchesRes] = await Promise.all([
          getBloodBanks({ limit: 100, status: 'ACTIVE' }),
          getBranches({ limit: 100, status: 'ACTIVE' })
        ]);
        setBloodBanks(banksRes.data?.data?.bloodBanks || banksRes.data?.data?.items || []);
        setBranches(branchesRes.data?.data?.items || branchesRes.data?.data?.branches || []);
      } catch (err) {
        console.error('Failed to load facility references for staff management', err);
      }
    }
    loadFacilities();
  }, []);

  const fetchStaff = useCallback(async (page = 1, search = searchTerm, role = roleFilter, bloodBankId = bankFilter, status = statusFilter) => {
    setLoading(true);
    try {
      const params = { page, limit: 10 };
      if (search.trim()) params.search = search.trim();
      if (role) params.role = role;
      if (bloodBankId) params.bloodBankId = bloodBankId;
      if (status) params.employmentStatus = status;

      const res = await getStaffList(params);
      const data = res.data?.data || {};
      setStaffList(data.staff || data.items || []);
      if (data.pagination) {
        setPagination(data.pagination);
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to load staff directory');
    } finally {
      setLoading(false);
    }
  }, [searchTerm, roleFilter, bankFilter, statusFilter]);

  useEffect(() => {
    fetchStaff(1, searchTerm, roleFilter, bankFilter, statusFilter);
  }, [roleFilter, bankFilter, statusFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchStaff(1, searchTerm, roleFilter, bankFilter, statusFilter);
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!formData.bloodBankId) {
      toast.error('Please assign a blood bank facility');
      return;
    }
    setSubmitting(true);
    try {
      await createStaff(formData);
      toast.success('Staff account provisioned successfully');
      setCreateModalOpen(false);
      fetchStaff(pagination.page);
    } catch (err) {
      console.error(err);
      const msg = err.response?.data?.message || err.response?.data?.error || 'Staff creation failed';
      toast.error(typeof msg === 'string' ? msg : 'Validation error creating staff account');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!confirmStatusStaff) return;
    const newStatus = confirmStatusStaff.employmentStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await updateStaffStatus(confirmStatusStaff._id, { status: newStatus });
      toast.success(`Staff member marked as ${newStatus}`);
      setConfirmStatusStaff(null);
      fetchStaff(pagination.page);
    } catch (err) {
      console.error(err);
      toast.error('Failed to change staff status');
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
      case 'TERMINATED':
        return <Badge variant="danger" className="bg-slate-100 text-slate-700 border-slate-300">TERMINATED</Badge>;
      default:
        return <Badge>{status || 'ACTIVE'}</Badge>;
    }
  };

  const getRoleBadge = (role) => {
    switch (role) {
      case 'SUPER_ADMIN':
        return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200">SUPER ADMIN</span>;
      case 'BLOOD_BANK_ADMIN':
        return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">BANK ADMIN</span>;
      case 'STAFF':
        return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-teal-50 text-teal-700 border border-teal-200">STAFF</span>;
      default:
        return <span className="px-2 py-0.5 rounded text-xs font-semibold bg-slate-100 text-slate-700">{role}</span>;
    }
  };

  // Filter branches based on selected blood bank in creation modal
  const availableBranches = branches.filter(b => 
    !formData.bloodBankId || b.bloodBankId?._id === formData.bloodBankId || b.bloodBankId === formData.bloodBankId
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-[#E2E8F0]">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-[#142B4A]">Staff Management</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-teal-50 text-[#0D9488] font-semibold border border-teal-200">
              {pagination.total} Total Personnel
            </span>
          </div>
          <p className="text-sm text-[#64748B] mt-1">
            {isSuperAdmin ? 'Platform-wide staff directory, branch assignments and credential provisioning.' : 'Staff members assigned to your blood bank.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            onClick={() => fetchStaff(pagination.page)}
            className="border-[#E2E8F0] text-[#172B4D] hover:bg-slate-50"
          >
            <RefreshCw className="w-4 h-4 mr-2" /> Refresh
          </Button>
          <Button 
            onClick={() => {
              setFormData({
                firstName: '',
                lastName: '',
                email: '',
                phone: '',
                password: '',
                role: 'STAFF',
                bloodBankId: bloodBanks[0]?._id || '',
                branchId: '',
                designation: 'Laboratory Technician',
                department: 'Blood Bank Operations'
              });
              setCreateModalOpen(true);
            }} 
            className="bg-[#0D9488] hover:bg-[#0b7a6f] text-white"
          >
            <Plus className="w-4 h-4 mr-2" /> Create Staff Account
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
              placeholder="Search by name, email, employee code, or designation..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 bg-[#F5F7FA] border-[#E2E8F0] text-sm focus:bg-white"
            />
          </div>
          <Button type="submit" className="bg-[#142B4A] hover:bg-[#1a385f] text-white">
            Search
          </Button>
        </form>

        <div className="sm:w-44">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="w-full h-10 px-3 py-2 text-sm bg-[#F5F7FA] border border-[#E2E8F0] rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
          >
            <option value="">All Roles</option>
            <option value="STAFF">Clinical Staff</option>
            <option value="BLOOD_BANK_ADMIN">Blood Bank Admin</option>
          </select>
        </div>

        {isSuperAdmin && (
          <div className="sm:w-56">
            <select
              value={bankFilter}
              onChange={(e) => setBankFilter(e.target.value)}
              className="w-full h-10 px-3 py-2 text-sm bg-[#F5F7FA] border border-[#E2E8F0] rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
            >
              <option value="">All Blood Banks</option>
              {bloodBanks.map((b) => (
                <option key={b._id} value={b._id}>{b.name}</option>
              ))}
            </select>
          </div>
        )}

        <div className="sm:w-40">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full h-10 px-3 py-2 text-sm bg-[#F5F7FA] border border-[#E2E8F0] rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
          >
            <option value="">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
        </div>
      </div>

      {/* Staff Directory Table */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-20 flex justify-center items-center">
            <LoadingSpinner text="Loading staff directory..." />
          </div>
        ) : staffList.length === 0 ? (
          <EmptyState
            icon={Shield}
            title="No Staff Members Found"
            description={searchTerm || roleFilter || bankFilter || statusFilter ? "No staff records match your criteria." : "No staff accounts provisioned yet."}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
              <thead className="bg-[#F5F7FA] text-[#64748B] font-semibold text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-3.5">Staff Member</th>
                  <th className="px-5 py-3.5">Employee ID</th>
                  <th className="px-5 py-3.5">Role</th>
                  <th className="px-5 py-3.5">Blood Bank & Branch</th>
                  <th className="px-5 py-3.5">Designation</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-[#172B4D]">
                {staffList.map((st) => (
                  <tr key={st._id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-4 font-medium text-[#142B4A]">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center font-bold text-xs text-[#142B4A]">
                          {st.userId?.firstName?.charAt(0) || 'S'}{st.userId?.lastName?.charAt(0) || ''}
                        </div>
                        <div>
                          <span>{st.userId?.firstName} {st.userId?.lastName}</span>
                          <span className="block text-xs text-[#64748B]">{st.userId?.email}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-[#64748B]">
                      {st.employeeId || 'N/A'}
                    </td>
                    <td className="px-5 py-4">
                      {getRoleBadge(st.userId?.role || st.role || 'STAFF')}
                    </td>
                    <td className="px-5 py-4 text-xs">
                      <div>
                        <span className="font-semibold text-[#142B4A]">
                          {st.bloodBankId?.name || 'Central Facility'}
                        </span>
                        {st.branchId && (
                          <span className="block text-[#64748B]">
                            Branch: {st.branchId.name || st.branchId.branchCode || 'Main Unit'}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-xs">
                      <span className="text-[#172B4D] font-medium">{st.designation || 'Staff'}</span>
                      <span className="block text-[#64748B]">{st.department || 'Operations'}</span>
                    </td>
                    <td className="px-5 py-4">
                      {getStatusBadge(st.employmentStatus || st.userId?.status || 'ACTIVE')}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => {
                            setSelectedStaff(st);
                            setDetailsModalOpen(true);
                          }}
                          className="p-1.5 text-[#64748B] hover:text-[#142B4A] hover:bg-slate-100 rounded-md transition-colors"
                          title="View Staff Profile"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setConfirmStatusStaff(st)}
                          className={`p-1.5 rounded-md transition-colors ${
                            st.employmentStatus === 'ACTIVE' 
                              ? 'text-amber-600 hover:bg-amber-50' 
                              : 'text-emerald-600 hover:bg-emerald-50'
                          }`}
                          title={st.employmentStatus === 'ACTIVE' ? 'Suspend Staff Account' : 'Reactivate Staff Account'}
                        >
                          {st.employmentStatus === 'ACTIVE' ? <XCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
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
              <span className="font-semibold text-[#142B4A]">{pagination.pages}</span> ({pagination.total} total staff)
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page <= 1}
                onClick={() => fetchStaff(pagination.page - 1)}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page >= pagination.pages}
                onClick={() => fetchStaff(pagination.page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Staff Details Modal */}
      {selectedStaff && (
        <Modal
          isOpen={detailsModalOpen}
          onClose={() => setDetailsModalOpen(false)}
          title="Staff Member Profile"
          size="lg"
        >
          <div className="space-y-5 text-sm">
            <div className="flex items-start justify-between pb-3 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center font-bold text-base text-[#142B4A]">
                  {selectedStaff.userId?.firstName?.charAt(0)}{selectedStaff.userId?.lastName?.charAt(0)}
                </div>
                <div>
                  <h3 className="text-lg font-bold text-[#142B4A]">
                    {selectedStaff.userId?.firstName} {selectedStaff.userId?.lastName}
                  </h3>
                  <p className="text-xs font-mono text-[#64748B]">Employee Code: {selectedStaff.employeeId}</p>
                </div>
              </div>
              <div>{getStatusBadge(selectedStaff.employmentStatus)}</div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-[#F5F7FA] p-3.5 rounded-lg border border-[#E2E8F0] space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#142B4A] flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-[#0D9488]" /> Institutional Role & Assignment
                </h4>
                <p className="text-xs text-[#172B4D]">
                  <span className="font-semibold">Role:</span> {selectedStaff.userId?.role || 'STAFF'}
                </p>
                <p className="text-xs text-[#172B4D]">
                  <span className="font-semibold">Blood Bank:</span> {selectedStaff.bloodBankId?.name || 'Central Facility'}
                </p>
                <p className="text-xs text-[#172B4D]">
                  <span className="font-semibold">Branch:</span> {selectedStaff.branchId?.name || selectedStaff.branchId?.branchCode || 'All Branches'}
                </p>
                <p className="text-xs text-[#64748B]">
                  Designation: {selectedStaff.designation || 'Staff'} ({selectedStaff.department || 'Operations'})
                </p>
              </div>

              <div className="bg-[#F5F7FA] p-3.5 rounded-lg border border-[#E2E8F0] space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#142B4A] flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#0D9488]" /> Contact Credentials
                </h4>
                <p className="text-xs text-[#172B4D]">Email: {selectedStaff.userId?.email || 'N/A'}</p>
                <p className="text-xs text-[#172B4D]">Phone: {selectedStaff.userId?.phone || 'N/A'}</p>
                <p className="text-xs text-[#64748B]">
                  User Account State: {selectedStaff.userId?.status || 'ACTIVE'}
                </p>
              </div>
            </div>

            <div className="pt-2 text-xs text-[#64748B] border-t border-[#E2E8F0] flex justify-between">
              <span>Onboarded: {selectedStaff.createdAt ? new Date(selectedStaff.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'N/A'}</span>
              <span>Audit ID: #{selectedStaff._id?.slice(-8)}</span>
            </div>
          </div>
        </Modal>
      )}

      {/* Create Staff Account Modal */}
      <Modal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Provision New Staff Account"
        size="lg"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">First Name *</label>
              <Input
                name="firstName"
                required
                value={formData.firstName}
                onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                placeholder="Priya"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Last Name *</label>
              <Input
                name="lastName"
                required
                value={formData.lastName}
                onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                placeholder="Sharma"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Email *</label>
              <Input
                name="email"
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="priya.sharma@bloodcare.org"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Phone Number *</label>
              <Input
                name="phone"
                required
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="+91 98450 12345"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172B4D] mb-1">Initial Password *</label>
            <Input
              name="password"
              type="password"
              required
              minLength={8}
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              placeholder="Minimum 8 characters with upper, lower, number"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Assigned Blood Bank *</label>
              <select
                name="bloodBankId"
                required
                value={formData.bloodBankId}
                onChange={(e) => setFormData({ ...formData, bloodBankId: e.target.value, branchId: '' })}
                className="w-full h-10 px-3 py-2 text-sm bg-white border border-[#E2E8F0] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
              >
                <option value="">Select Blood Bank</option>
                {bloodBanks.map((b) => (
                  <option key={b._id} value={b._id}>{b.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Assigned Branch (Optional)</label>
              <select
                name="branchId"
                value={formData.branchId}
                onChange={(e) => setFormData({ ...formData, branchId: e.target.value })}
                className="w-full h-10 px-3 py-2 text-sm bg-white border border-[#E2E8F0] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
              >
                <option value="">No specific branch (Bank-wide)</option>
                {availableBranches.map((br) => (
                  <option key={br._id} value={br._id}>{br.name} ({br.branchCode})</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Role *</label>
              <select
                name="role"
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                className="w-full h-10 px-3 py-2 text-sm bg-white border border-[#E2E8F0] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
              >
                <option value="STAFF">Clinical Staff</option>
                <option value="BLOOD_BANK_ADMIN">Blood Bank Admin</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Designation</label>
              <Input
                value={formData.designation}
                onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                placeholder="e.g. Lab Technician"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Department</label>
              <Input
                value={formData.department}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                placeholder="e.g. Quality & Testing"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
            <Button type="button" variant="outline" onClick={() => setCreateModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={submitting} className="bg-[#0D9488] hover:bg-[#0b7a6f] text-white">
              Provision Staff Account
            </Button>
          </div>
        </form>
      </Modal>

      {/* Status Toggle Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(confirmStatusStaff)}
        onClose={() => setConfirmStatusStaff(null)}
        onConfirm={handleToggleStatus}
        title={confirmStatusStaff?.employmentStatus === 'ACTIVE' ? 'Suspend Staff Account' : 'Reactivate Staff Account'}
        message={
          confirmStatusStaff?.employmentStatus === 'ACTIVE'
            ? `Are you sure you want to suspend access for ${confirmStatusStaff?.userId?.firstName} ${confirmStatusStaff?.userId?.lastName}? Their active session and branch permissions will be disabled.`
            : `Are you sure you want to reactivate access for ${confirmStatusStaff?.userId?.firstName} ${confirmStatusStaff?.userId?.lastName}?`
        }
        confirmText={confirmStatusStaff?.employmentStatus === 'ACTIVE' ? 'Suspend Account' : 'Reactivate'}
        variant={confirmStatusStaff?.employmentStatus === 'ACTIVE' ? 'danger' : 'primary'}
      />
    </div>
  );
}
