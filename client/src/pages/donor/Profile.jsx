import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { 
  getMyProfile, 
  updateMyProfile, 
  updateAvailability, 
  updateEmergencyAvailability 
} from '../../features/donor/services/donorApi';
import { 
  User, 
  Mail, 
  Phone, 
  MapPin, 
  Calendar, 
  ShieldCheck, 
  CheckCircle2, 
  AlertCircle, 
  Fingerprint, 
  Activity, 
  HeartPulse, 
  RotateCcw, 
  Droplet, 
  Check
} from 'lucide-react';
import useAuthStore from '../../store/authStore';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Badge } from '../../components/ui/Badge';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { toast } from '../../components/ui/Toast';
import LocationPicker from '../../components/common/LocationPicker';

const FORMAT_BLOOD_GROUP = {
  'A_POSITIVE': 'A+',
  'A_NEGATIVE': 'A-',
  'B_POSITIVE': 'B+',
  'B_NEGATIVE': 'B-',
  'O_POSITIVE': 'O+',
  'O_NEGATIVE': 'O-',
  'AB_POSITIVE': 'AB+',
  'AB_NEGATIVE': 'AB-',
};

const Profile = () => {
  const [profile, setProfile] = useState(null);
  const [formData, setFormData] = useState({});
  const [initialData, setInitialData] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const { fetchCurrentUser } = useAuthStore();

  const loadProfile = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getMyProfile();
      const p = res.data?.data?.profile;
      if (!p) throw new Error('Profile payload missing');

      setProfile(p);
      const extracted = {
        firstName: p.user?.firstName || '',
        lastName: p.user?.lastName || '',
        phone: p.user?.phone || '',
        city: p.city || '',
        state: p.state || '',
        postalCode: p.postalCode || '',
        latitude: p.latitude ?? null,
        longitude: p.longitude ?? null,
        preferredContactMethod: p.preferredContactMethod || 'ANY',
        availabilityStatus: p.availabilityStatus || 'AVAILABLE',
        emergencyAvailability: Boolean(p.emergencyAvailability),
        notificationEmail: Boolean(p.notificationPreferences?.get ? p.notificationPreferences.get('email') : p.notificationPreferences?.email ?? true),
        notificationSms: Boolean(p.notificationPreferences?.get ? p.notificationPreferences.get('sms') : p.notificationPreferences?.sms ?? true)
      };

      setFormData(extracted);
      setInitialData(extracted);
      setFormErrors({});
    } catch (err) {
      console.error('Failed to load profile:', err);
      toast.error(err.response?.data?.message || 'Failed to load profile information');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  // Compute dirty state
  const isDirty = useMemo(() => {
    if (!profile) return false;
    return Object.keys(formData).some((key) => formData[key] !== initialData[key]);
  }, [formData, initialData, profile]);

  // Compute completion percentage based strictly on actual required & supported profile fields
  const completionStats = useMemo(() => {
    if (!profile) return { percentage: 0, completedCount: 0, totalCount: 10, checklist: [] };

    const checklist = [
      { name: 'First Name', completed: Boolean(formData.firstName?.trim()) },
      { name: 'Last Name', completed: Boolean(formData.lastName?.trim()) },
      { name: 'Email Address', completed: Boolean(profile.user?.email) },
      { name: 'Phone Number', completed: Boolean(formData.phone?.trim()) },
      { name: 'Blood Group', completed: Boolean(profile.bloodGroup) },
      { name: 'Date of Birth', completed: Boolean(profile.dateOfBirth) },
      { name: 'Gender', completed: Boolean(profile.gender) },
      { name: 'City / District', completed: Boolean(formData.city?.trim()) },
      { name: 'State / Province', completed: Boolean(formData.state?.trim()) },
      { name: 'Postal / PIN Code', completed: Boolean(formData.postalCode?.trim()) }
    ];

    const completedCount = checklist.filter((item) => item.completed).length;
    const percentage = Math.round((completedCount / checklist.length) * 100);

    return { percentage, completedCount, totalCount: checklist.length, checklist };
  }, [profile, formData]);

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (formErrors[field]) {
      setFormErrors((prev) => ({ ...prev, [field]: null }));
    }
  };

  const validateForm = () => {
    const errors = {};
    if (!formData.firstName || formData.firstName.trim().length < 2) {
      errors.firstName = 'First name must be at least 2 characters';
    }
    if (!formData.lastName || formData.lastName.trim().length < 2) {
      errors.lastName = 'Last name must be at least 2 characters';
    }
    if (!formData.phone || !/^\+?[0-9]{10,15}$/.test(formData.phone.trim())) {
      errors.phone = 'Valid phone number required (10-15 digits)';
    }
    if (!formData.city || formData.city.trim().length < 2) {
      errors.city = 'City is required';
    }
    if (!formData.state || formData.state.trim().length < 2) {
      errors.state = 'State is required';
    }
    if (!formData.postalCode || formData.postalCode.trim().length < 3) {
      errors.postalCode = 'Postal code is required';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleReset = () => {
    setFormData(initialData);
    setFormErrors({});
    toast.info('Changes discarded');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!validateForm()) {
      toast.error('Please correct the validation errors before saving');
      return;
    }

    setSaving(true);
    try {
      // 1. Update Core Profile & User fields
      const profileUpdates = {
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        phone: formData.phone.trim(),
        city: formData.city.trim(),
        state: formData.state.trim(),
        postalCode: formData.postalCode.trim(),
        latitude: formData.latitude != null ? Number(formData.latitude) : null,
        longitude: formData.longitude != null ? Number(formData.longitude) : null,
        preferredContactMethod: formData.preferredContactMethod,
        notificationPreferences: {
          email: formData.notificationEmail,
          sms: formData.notificationSms
        }
      };

      await updateMyProfile(profileUpdates);

      // 2. Update general donation availability if changed
      if (formData.availabilityStatus !== initialData.availabilityStatus) {
        await updateAvailability(formData.availabilityStatus);
      }

      // 3. Update emergency shortage availability preference if changed
      if (formData.emergencyAvailability !== initialData.emergencyAvailability) {
        await updateEmergencyAvailability(formData.emergencyAvailability);
      }

      toast.success('Donor profile updated successfully');
      await fetchCurrentUser();
      await loadProfile();
    } catch (err) {
      console.error('Failed to update profile:', err);
      const errMsg = err.response?.data?.message || err.message || 'Error updating profile';
      toast.error(errMsg);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[360px] p-12">
        <LoadingSpinner size="lg" text="Loading donor profile & records..." />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[360px] bg-white rounded-2xl border border-[#E2E8F0] shadow-xs p-8 text-center">
        <div className="w-14 h-14 rounded-2xl bg-red-50 text-[#F06464] flex items-center justify-center mb-4">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h3 className="text-lg font-bold text-[#172B4D]">Donor Profile Unavailable</h3>
        <p className="mt-2 text-sm text-[#64748B] font-medium max-w-md">
          Unable to load profile data. Please refresh or verify your session.
        </p>
        <Button variant="teal" size="md" className="mt-6 shadow-xs font-bold" onClick={loadProfile}>
          Retry Loading
        </Button>
      </div>
    );
  }

  const bloodGroupFormatted = FORMAT_BLOOD_GROUP[profile.bloodGroup] || profile.bloodGroup || 'Not Specified';
  const fullName = `${profile.user?.firstName || ''} ${profile.user?.lastName || ''}`.trim() || 'Registered Donor';
  const initials = `${(profile.user?.firstName?.[0] || 'D')}${(profile.user?.lastName?.[0] || 'R')}`.toUpperCase();

  const isEmailVerified = Boolean(profile.user?.emailVerified);
  const isPhoneVerified = Boolean(profile.user?.phoneVerified);

  return (
    <div className="space-y-4 max-w-[1400px] w-full pb-8">
      {/* 1. Profile Overview Header Hero Card matching Dashboard */}
      <div className="rounded-xl bg-white border border-[#E2E8F0] p-4 sm:p-4.5 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            {/* Avatar / Monogram */}
            <div className="relative shrink-0">
              {profile.user?.avatar ? (
                <img 
                  src={profile.user.avatar} 
                  alt={fullName} 
                  className="w-12 h-12 rounded-xl object-cover border border-[#E2E8F0] shadow-xs" 
                />
              ) : (
                <div className="w-12 h-12 rounded-xl bg-[#142B4A] text-white flex items-center justify-center text-lg font-bold shadow-xs">
                  {initials}
                </div>
              )}
              {profile.bloodGroupVerified && (
                <span 
                  className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#0D9488] text-white flex items-center justify-center shadow-xs" 
                  title="Verified Clinical Record"
                >
                  <CheckCircle2 className="w-2.5 h-2.5" />
                </span>
              )}
            </div>

            {/* Profile Info & Status Badges */}
            <div className="flex flex-col min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-[#172B4D] tracking-tight">{fullName}</h1>
                {profile.donorCode && (
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[#142B4A] font-mono font-semibold text-xs border border-slate-200">
                    #{profile.donorCode}
                  </span>
                )}
                {profile.bloodGroupVerified && (
                  <Badge variant="teal" className="text-[11px] py-0.5">
                    Lab Verified
                  </Badge>
                )}
              </div>

              {/* Status Badges Row */}
              <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-[#64748B]">
                <span className="flex items-center gap-1 font-medium">
                  <Activity className="w-3.5 h-3.5 text-[#0D9488]" />
                  <span>Availability: <strong className="text-[#172B4D]">{profile.availabilityStatus || 'Active'}</strong></span>
                </span>
                <span>•</span>
                <span className="flex items-center gap-1 font-medium">
                  <MapPin className="w-3.5 h-3.5 text-[#0D9488]" />
                  <span>{formData.city ? `${formData.city}${formData.state ? `, ${formData.state}` : ''}` : 'Location on file'}</span>
                </span>
              </div>
            </div>
          </div>

          {/* Quick Metrics Pillar */}
          <div className="flex items-center gap-3 shrink-0">
            {/* Prominent Blood Group Badge */}
            <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-red-50/60 border border-red-100">
              <div className="w-8 h-8 rounded-lg bg-[#F06464] text-white flex items-center justify-center shadow-xs shrink-0">
                <Droplet className="w-4 h-4 fill-white" />
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-extrabold text-[#172B4D] leading-tight">
                  {bloodGroupFormatted}
                </span>
                <span className="text-[10px] text-[#dc3e3e] font-bold">
                  {profile.rhFactor ? `Rh(${profile.rhFactor})` : 'Type On Record'}
                </span>
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-2.5 border-l border-[#E2E8F0] pl-3">
              <div className="text-center px-2">
                <div className="text-xl font-bold text-[#142B4A]">{profile.totalDonations || 0}</div>
                <div className="text-[9.5px] font-bold uppercase tracking-wider text-[#64748B]">Donations</div>
              </div>
              <div className="w-px h-7 bg-[#E2E8F0]" />
              <div className="text-center px-2">
                <div className="text-xl font-bold text-[#0D9488]">{profile.totalPoints || 0}</div>
                <div className="text-[9.5px] font-bold uppercase tracking-wider text-[#64748B]">Points</div>
              </div>
            </div>
          </div>
        </div>

        {/* Profile Completion Bar */}
        <div className="mt-3 pt-3 border-t border-[#E2E8F0]">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <div className="flex items-center gap-1.5 font-bold text-[#172B4D]">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#0D9488]" />
              <span>Profile Health Registry Completeness</span>
              <span className="text-[#64748B] font-normal text-[11px]">({completionStats.completedCount}/{completionStats.totalCount} completed)</span>
            </div>
            <span className="font-bold text-[#0D9488] text-xs">{completionStats.percentage}%</span>
          </div>

          <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
            <div 
              className="h-full rounded-full bg-[#0D9488] transition-all duration-500 ease-out" 
              style={{ width: `${completionStats.percentage}%` }}
            />
          </div>
        </div>
      </div>

      {/* 2. Four Bento Metric Cards matching Dashboard */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Metric 1: Completeness */}
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Completeness</span>
            <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#0D9488] flex items-center justify-center">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="my-2">
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-[#0D9488] tracking-tight">{completionStats.percentage}%</span>
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">Verified registry fields</p>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Registry Status</span>
            <strong className="text-[#0D9488] font-bold">{completionStats.percentage === 100 ? 'Fully Complete' : 'Active Profile'}</strong>
          </div>
        </div>

        {/* Metric 2: Blood Type */}
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Blood Profile</span>
            <div className="w-7 h-7 rounded-lg bg-red-50 text-[#F06464] flex items-center justify-center">
              <Droplet className="w-3.5 h-3.5 fill-[#F06464]" />
            </div>
          </div>
          <div className="my-2">
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-[#dc3e3e] tracking-tight">{bloodGroupFormatted}</span>
              <span className="text-xs font-semibold text-[#64748B]">Type</span>
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">{profile.bloodGroupVerified ? 'Lab serology verified' : 'Self reported type'}</p>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Verification Status</span>
            <strong className="text-[#142B4A] font-bold">{profile.bloodGroupVerified ? 'Confirmed' : 'Pending Screening'}</strong>
          </div>
        </div>

        {/* Metric 3: Total Contributions */}
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Total Sessions</span>
            <div className="w-7 h-7 rounded-lg bg-blue-50 text-[#142B4A] flex items-center justify-center">
              <Calendar className="w-3.5 h-3.5 text-[#142B4A]" />
            </div>
          </div>
          <div className="my-2">
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-[#172B4D] tracking-tight">{profile.totalDonations || 0}</span>
              <span className="text-xs font-semibold text-[#64748B]">Donations</span>
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">Verified lifetime contributions</p>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Impact Score</span>
            <strong className="text-[#0D9488] font-bold">{profile.totalPoints || 0} Points</strong>
          </div>
        </div>

        {/* Metric 4: Shortage Alerts */}
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Shortage Alerts</span>
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${formData.emergencyAvailability ? 'bg-red-50 text-[#F06464]' : 'bg-slate-100 text-slate-400'}`}>
              <HeartPulse className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="my-2">
            <div className="flex items-baseline gap-2">
              <Badge variant={formData.emergencyAvailability ? 'coral' : 'secondary'} className="text-xs py-0.5 px-2">
                {formData.emergencyAvailability ? 'Subscribed' : 'Disabled'}
              </Badge>
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">
              {formData.emergencyAvailability ? 'Active for urgent needs' : 'Muted notifications'}
            </p>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Subscription Preference</span>
            <strong className="text-[#142B4A] font-bold">{formData.emergencyAvailability ? 'Active' : 'Off'}</strong>
          </div>
        </div>
      </div>

      {/* 3. Main Profile Form */}
      <form onSubmit={handleSave} className="space-y-4">
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 sm:p-5 shadow-xs divide-y divide-[#E2E8F0]">
          {/* Section 1: Personal Details & Medical Record */}
          <div className="pb-4 sm:pb-5">
            <div className="flex items-center gap-2.5 mb-3.5">
              <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#0D9488] flex items-center justify-center">
                <Fingerprint className="w-3.5 h-3.5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#172B4D]">Personal Details & Medical Record</h2>
                <p className="text-[11px] text-[#64748B]">Authoritative identity and blood bank registry information</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
              <div>
                <label className="block font-bold text-[#172B4D] mb-1">
                  First Name <span className="text-[#F06464]">*</span>
                </label>
                <Input 
                  value={formData.firstName || ''} 
                  onChange={(e) => handleInputChange('firstName', e.target.value)} 
                  placeholder="First name"
                  className={`rounded-xl h-9 text-xs bg-white ${formErrors.firstName ? 'border-[#F06464]' : ''}`}
                  required
                />
                {formErrors.firstName && (
                  <p className="text-[10px] text-[#F06464] mt-0.5">{formErrors.firstName}</p>
                )}
              </div>

              <div>
                <label className="block font-bold text-[#172B4D] mb-1">
                  Last Name <span className="text-[#F06464]">*</span>
                </label>
                <Input 
                  value={formData.lastName || ''} 
                  onChange={(e) => handleInputChange('lastName', e.target.value)} 
                  placeholder="Last name"
                  className={`rounded-xl h-9 text-xs bg-white ${formErrors.lastName ? 'border-[#F06464]' : ''}`}
                  required
                />
                {formErrors.lastName && (
                  <p className="text-[10px] text-[#F06464] mt-0.5">{formErrors.lastName}</p>
                )}
              </div>

              <div>
                <label className="flex items-center justify-between font-bold text-[#172B4D] mb-1">
                  <span>Date of Birth</span>
                  <span className="text-[10px] text-[#64748B] font-normal">Immutable Online</span>
                </label>
                <div className="relative">
                  <Calendar className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <Input 
                    value={profile.dateOfBirth ? new Date(profile.dateOfBirth).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Not on file'}
                    disabled
                    className="rounded-xl pl-9 h-9 text-xs bg-slate-50 text-[#64748B] cursor-not-allowed"
                  />
                </div>
              </div>

              <div>
                <label className="flex items-center justify-between font-bold text-[#172B4D] mb-1">
                  <span>Gender</span>
                  <span className="text-[10px] text-[#64748B] font-normal">Clinical Record</span>
                </label>
                <div className="relative">
                  <User className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <Input 
                    value={profile.gender ? (profile.gender.charAt(0) + profile.gender.slice(1).toLowerCase()) : 'Not on file'}
                    disabled
                    className="rounded-xl pl-9 h-9 text-xs bg-slate-50 text-[#64748B] cursor-not-allowed"
                  />
                </div>
              </div>

              <div>
                <label className="flex items-center justify-between font-bold text-[#172B4D] mb-1">
                  <span>Blood Group & Rh</span>
                  <span className="text-[10px] text-[#64748B] font-normal">Locked</span>
                </label>
                <div className="relative">
                  <Droplet className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#F06464]" />
                  <Input 
                    value={`${bloodGroupFormatted} (${profile.rhFactor || 'Standard'})`}
                    disabled
                    className="rounded-xl pl-9 h-9 text-xs font-bold bg-slate-50 text-[#172B4D] cursor-not-allowed"
                  />
                </div>
              </div>

              <div>
                <label className="flex items-center justify-between font-bold text-[#172B4D] mb-1">
                  <span>Donor ID Code</span>
                  <span className="text-[10px] text-[#0D9488] font-semibold">Official</span>
                </label>
                <div className="relative">
                  <Fingerprint className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#142B4A]" />
                  <Input 
                    value={profile.donorCode || 'DNR-PENDING'}
                    disabled
                    className="rounded-xl pl-9 h-9 font-mono font-bold text-xs bg-slate-50 text-[#142B4A] cursor-not-allowed"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Contact Information & Channels */}
          <div className="py-4 sm:py-5">
            <div className="flex items-center gap-2.5 mb-3.5">
              <div className="w-7 h-7 rounded-lg bg-blue-50 text-[#142B4A] flex items-center justify-center">
                <Mail className="w-3.5 h-3.5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#172B4D]">Contact Information</h2>
                <p className="text-[11px] text-[#64748B]">Communication channels for appointment reminders and shortage alerts</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-[#172B4D]">Registered Email</label>
                  <Badge variant={isEmailVerified ? 'success' : 'warning'} className="text-[10px] py-0 px-2">
                    {isEmailVerified ? 'Verified' : 'Unverified'}
                  </Badge>
                </div>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <Input 
                    type="email"
                    value={profile.user?.email || ''} 
                    disabled 
                    className="rounded-xl pl-9 h-9 text-xs bg-slate-50 text-[#64748B] cursor-not-allowed"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-[#172B4D]">
                    Phone Number <span className="text-[#F06464]">*</span>
                  </label>
                  <Badge variant={isPhoneVerified ? 'success' : 'secondary'} className="text-[10px] py-0 px-2">
                    {isPhoneVerified ? 'Verified' : 'On File'}
                  </Badge>
                </div>
                <div className="relative">
                  <Phone className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <Input 
                    value={formData.phone || ''} 
                    onChange={(e) => handleInputChange('phone', e.target.value)} 
                    placeholder="+919876543210"
                    className={`rounded-xl pl-9 h-9 text-xs bg-white ${formErrors.phone ? 'border-[#F06464]' : ''}`}
                    required
                  />
                </div>
                {formErrors.phone && (
                  <p className="text-[10px] text-[#F06464] mt-0.5">{formErrors.phone}</p>
                )}
              </div>

              <div className="md:col-span-2">
                <label className="block font-bold text-[#172B4D] mb-1">
                  Preferred Contact Method
                </label>
                <Select 
                  value={formData.preferredContactMethod || 'ANY'} 
                  onChange={(e) => handleInputChange('preferredContactMethod', e.target.value)} 
                  className="rounded-xl h-9 text-xs bg-white w-full"
                >
                  <option value="ANY">Any Channel (Recommended: Email, Phone & SMS)</option>
                  <option value="PHONE">Phone Call (Direct voice coordination)</option>
                  <option value="SMS">SMS / Text Message (Automated reminders)</option>
                  <option value="EMAIL">Email Only (Digital notifications & receipts)</option>
                </Select>
              </div>
            </div>
          </div>

          {/* Section 3: Location Details */}
          <div className="py-4 sm:py-5">
            <div className="flex items-center gap-2.5 mb-3.5">
              <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#0D9488] flex items-center justify-center">
                <MapPin className="w-3.5 h-3.5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#172B4D]">Location & Regional Matching</h2>
                <p className="text-[11px] text-[#64748B]">Used to find nearby blood donation camps and regional centres</p>
              </div>
            </div>

            {/* GPS Detection & Confirmation */}
            <div className="mb-3.5">
              <LocationPicker
                compact
                buttonLabel="Detect My Location"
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
                    city: loc.city || prev.city,
                    state: loc.state || prev.state,
                    postalCode: loc.postalCode || prev.postalCode,
                    latitude: loc.latitude,
                    longitude: loc.longitude
                  }));
                  toast.success('Detected location applied. Click "Save Changes" to commit.');
                }}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs">
              <div>
                <label className="block font-bold text-[#172B4D] mb-1">
                  City / District <span className="text-[#F06464]">*</span>
                </label>
                <Input 
                  value={formData.city || ''} 
                  onChange={(e) => handleInputChange('city', e.target.value)} 
                  placeholder="e.g. Mumbai, Gurugram"
                  className={`rounded-xl h-9 text-xs bg-white ${formErrors.city ? 'border-[#F06464]' : ''}`}
                  required
                />
                {formErrors.city && (
                  <p className="text-[10px] text-[#F06464] mt-0.5">{formErrors.city}</p>
                )}
              </div>

              <div>
                <label className="block font-bold text-[#172B4D] mb-1">
                  State / Province <span className="text-[#F06464]">*</span>
                </label>
                <Input 
                  value={formData.state || ''} 
                  onChange={(e) => handleInputChange('state', e.target.value)} 
                  placeholder="e.g. Maharashtra, Haryana"
                  className={`rounded-xl h-9 text-xs bg-white ${formErrors.state ? 'border-[#F06464]' : ''}`}
                  required
                />
                {formErrors.state && (
                  <p className="text-[10px] text-[#F06464] mt-0.5">{formErrors.state}</p>
                )}
              </div>

              <div>
                <label className="block font-bold text-[#172B4D] mb-1">
                  Postal / PIN Code <span className="text-[#F06464]">*</span>
                </label>
                <Input 
                  value={formData.postalCode || ''} 
                  onChange={(e) => handleInputChange('postalCode', e.target.value)} 
                  placeholder="e.g. 400001, 122001"
                  className={`rounded-xl h-9 text-xs bg-white ${formErrors.postalCode ? 'border-[#F06464]' : ''}`}
                  required
                />
                {formErrors.postalCode && (
                  <p className="text-[10px] text-[#F06464] mt-0.5">{formErrors.postalCode}</p>
                )}
              </div>
            </div>
          </div>

          {/* Section 4: Preferences & Alerts */}
          <div className="pt-4 sm:pt-5 space-y-3.5">
            <div className="flex items-center gap-2.5 mb-2">
              <div className="w-7 h-7 rounded-lg bg-red-50 text-[#F06464] flex items-center justify-center">
                <HeartPulse className="w-3.5 h-3.5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#172B4D]">Donation Preferences & Shortage Alerts</h2>
                <p className="text-[11px] text-[#64748B]">Manage availability and emergency broadcast readiness</p>
              </div>
            </div>

            <div className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-[#172B4D] mb-1">
                  General Donation Availability
                </label>
                <Select 
                  value={formData.availabilityStatus || 'AVAILABLE'} 
                  onChange={(e) => handleInputChange('availabilityStatus', e.target.value)} 
                  className="rounded-xl h-9 text-xs md:w-1/2 bg-white"
                >
                  <option value="AVAILABLE">Available for Regular Donation Appointments</option>
                  <option value="UNAVAILABLE">Temporarily Unavailable (Resting / Traveling)</option>
                  <option value="EMERGENCY_ONLY">Emergency Only (Respond only during critical shortages)</option>
                  <option value="DO_NOT_CONTACT">Do Not Contact (Mute all outbound communications)</option>
                </Select>
              </div>

              {/* Emergency Alert Subscription Box */}
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8F9FF] p-3.5">
                <div className="flex items-start gap-3">
                  <input 
                    type="checkbox"
                    id="emergencyAvailability"
                    checked={formData.emergencyAvailability}
                    onChange={(e) => handleInputChange('emergencyAvailability', e.target.checked)}
                    className="w-4 h-4 mt-0.5 rounded text-[#0D9488] focus:ring-[#0D9488] cursor-pointer"
                  />
                  <div className="space-y-1">
                    <label htmlFor="emergencyAvailability" className="font-bold text-[#172B4D] cursor-pointer flex items-center gap-2">
                      Urgent ABO Shortage Broadcasts
                      <Badge variant={formData.emergencyAvailability ? 'coral' : 'secondary'} className="text-[10px] py-0.5 px-2">
                        {formData.emergencyAvailability ? 'Active' : 'Disabled'}
                      </Badge>
                    </label>
                    <p className="text-[#64748B] text-xs leading-relaxed">
                      Receive notifications during regional blood inventory deficits. Participation is voluntary and subject to medical officer screening.
                    </p>
                  </div>
                </div>
              </div>

              {/* Notification Channels */}
              <div className="pt-1.5 flex flex-wrap items-center gap-6 text-xs text-[#172B4D]">
                <label className="flex items-center gap-2 cursor-pointer font-medium">
                  <input 
                    type="checkbox"
                    checked={formData.notificationEmail}
                    onChange={(e) => handleInputChange('notificationEmail', e.target.checked)}
                    className="w-4 h-4 rounded text-[#0D9488] focus:ring-[#0D9488]"
                  />
                  <span>Email Notifications (Appointments & Statements)</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer font-medium">
                  <input 
                    type="checkbox"
                    checked={formData.notificationSms}
                    onChange={(e) => handleInputChange('notificationSms', e.target.checked)}
                    className="w-4 h-4 rounded text-[#0D9488] focus:ring-[#0D9488]"
                  />
                  <span>SMS Notifications (Urgent Shortage Alerts)</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* 4. Action Bar */}
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-3 sm:p-3.5 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs text-[#64748B]">
            {isDirty ? (
              <span className="flex items-center gap-1.5 text-amber-600 font-bold">
                <AlertCircle className="w-4 h-4" /> You have unsaved profile changes
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-[#0D9488] font-semibold">
                <Check className="w-4 h-4" /> Profile is up to date
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!isDirty || saving}
              onClick={handleReset}
              className="gap-1.5 w-full sm:w-auto text-xs h-8.5 px-3.5 font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Discard
            </Button>

            <Button
              type="submit"
              variant="teal"
              size="sm"
              isLoading={saving}
              disabled={!isDirty || saving}
              className="gap-1.5 w-full sm:w-auto text-xs font-bold h-8.5 px-4.5 shadow-xs"
            >
              <ShieldCheck className="w-3.5 h-3.5" /> Save Changes
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default Profile;
