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
      <div className="flex flex-col items-center justify-center min-h-[300px] p-8">
        <LoadingSpinner size="lg" text="Loading donor profile & records..." />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="max-w-4xl mx-auto py-12 text-center">
        <div className="w-10 h-10 rounded-xl bg-red-50 text-[#F06464] flex items-center justify-center mx-auto mb-2">
          <AlertCircle className="w-5 h-5" />
        </div>
        <h3 className="text-sm font-bold text-[#172B4D]">Donor Profile Unavailable</h3>
        <p className="text-xs text-[#64748B] mt-0.5">Unable to load profile data. Please refresh or log in again.</p>
        <Button variant="teal" size="sm" className="mt-3 text-xs h-8" onClick={loadProfile}>
          Retry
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
    <div className="space-y-5 pb-12 max-w-5xl mx-auto">
      {/* 1. Profile Overview Header */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4">
            {/* Avatar / Initials */}
            <div className="relative shrink-0">
              {profile.user?.avatar ? (
                <img 
                  src={profile.user.avatar} 
                  alt={fullName} 
                  className="w-14 h-14 rounded-2xl object-cover border border-[#E2E8F0]" 
                />
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-[#142B4A] text-white flex items-center justify-center text-lg font-bold tracking-wider">
                  {initials}
                </div>
              )}
              <div 
                className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-white border border-[#E2E8F0] flex items-center justify-center"
                title={`Blood Group: ${bloodGroupFormatted}`}
              >
                <span className="text-[9px] font-black text-[#F06464]">{bloodGroupFormatted}</span>
              </div>
            </div>

            {/* Profile Info & Status Badges */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-[#172B4D] tracking-tight">{fullName}</h1>
                {profile.donorCode && (
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[#142B4A] font-mono font-semibold text-xs border border-slate-200">
                    {profile.donorCode}
                  </span>
                )}
              </div>

              {/* Status Badges Row */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <Badge 
                  variant={profile.donorStatus === 'ACTIVE' ? 'teal' : profile.donorStatus === 'SUSPENDED' ? 'coral' : 'secondary'}
                  className="text-[10px] py-0 px-2"
                >
                  <Activity className="w-3 h-3 mr-1" />
                  Status: {profile.donorStatus || 'ACTIVE'}
                </Badge>

                <Badge 
                  variant={profile.bloodGroupVerified ? 'success' : 'warning'} 
                  className="text-[10px] py-0 px-2"
                >
                  {profile.bloodGroupVerified ? (
                    <>
                      <CheckCircle2 className="w-3 h-3 mr-1 text-emerald-600" />
                      ABO/Rh Verified
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-3 h-3 mr-1 text-amber-600" />
                      ABO/Rh Pending Screening
                    </>
                  )}
                </Badge>

                {profile.verificationStatus && (
                  <Badge 
                    variant={profile.verificationStatus === 'VERIFIED' ? 'navy' : 'secondary'} 
                    className="text-[10px] py-0 px-2"
                  >
                    <ShieldCheck className="w-3 h-3 mr-1 text-[#142B4A]" />
                    ID: {profile.verificationStatus}
                  </Badge>
                )}
              </div>
            </div>
          </div>

          {/* Quick Metrics Pillar */}
          <div className="flex items-center gap-3 border-t md:border-t-0 md:border-l border-[#E2E8F0] pt-3 md:pt-0 md:pl-5 shrink-0">
            <div className="text-center px-2.5">
              <div className="text-xl font-bold text-[#142B4A]">{profile.totalDonations || 0}</div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">Donations</div>
            </div>
            <div className="w-px h-7 bg-[#E2E8F0]" />
            <div className="text-center px-2.5">
              <div className="text-xl font-bold text-[#0D9488]">{profile.totalPoints || 0}</div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">Impact Pts</div>
            </div>
          </div>
        </div>

        {/* Profile Completion Bar */}
        <div className="mt-4 pt-3.5 border-t border-[#E2E8F0]">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <div className="flex items-center gap-1.5 font-bold text-[#172B4D]">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#0D9488]" />
              <span>Profile Completion</span>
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

      {/* Main Profile Form (Consolidated Clean Surface) */}
      <form onSubmit={handleSave} className="space-y-5">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-xs divide-y divide-[#E2E8F0]">
          {/* Section 1: Personal Details & Medical Record */}
          <div className="pb-5">
            <div className="flex items-center gap-2 mb-3.5">
              <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#0D9488] flex items-center justify-center">
                <Fingerprint className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#172B4D]">Personal Details & Medical Record</h2>
                <p className="text-[11px] text-[#64748B]">Authoritative identity and blood bank registry information</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-bold text-[#172B4D] mb-1">
                  First Name <span className="text-[#F06464]">*</span>
                </label>
                <Input 
                  value={formData.firstName || ''} 
                  onChange={(e) => handleInputChange('firstName', e.target.value)} 
                  placeholder="First name"
                  className={`rounded-xl h-9 text-xs ${formErrors.firstName ? 'border-[#F06464]' : ''}`}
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
                  className={`rounded-xl h-9 text-xs ${formErrors.lastName ? 'border-[#F06464]' : ''}`}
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
                    value={profile.dateOfBirth ? new Date(profile.dateOfBirth).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : 'Not on file'}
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
          <div className="py-5">
            <div className="flex items-center gap-2 mb-3.5">
              <div className="w-7 h-7 rounded-lg bg-blue-50 text-[#142B4A] flex items-center justify-center">
                <Mail className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#172B4D]">Contact Information</h2>
                <p className="text-[11px] text-[#64748B]">Communication channels for appointment reminders and shortage alerts</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-[#172B4D]">Registered Email</label>
                  <Badge variant={isEmailVerified ? 'success' : 'warning'} className="text-[10px] py-0 px-1.5">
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
                  <Badge variant={isPhoneVerified ? 'success' : 'secondary'} className="text-[10px] py-0 px-1.5">
                    {isPhoneVerified ? 'Verified' : 'On File'}
                  </Badge>
                </div>
                <div className="relative">
                  <Phone className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <Input 
                    value={formData.phone || ''} 
                    onChange={(e) => handleInputChange('phone', e.target.value)} 
                    placeholder="+919876543210"
                    className={`rounded-xl pl-9 h-9 text-xs ${formErrors.phone ? 'border-[#F06464]' : ''}`}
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
                  className="rounded-xl h-9 text-xs bg-white"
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
          <div className="py-5">
            <div className="flex items-center gap-2 mb-3.5">
              <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#0D9488] flex items-center justify-center">
                <MapPin className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#172B4D]">Location & Regional Matching</h2>
                <p className="text-[11px] text-[#64748B]">Used to find nearby blood donation camps and regional centres</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-bold text-[#172B4D] mb-1">
                  City / District <span className="text-[#F06464]">*</span>
                </label>
                <Input 
                  value={formData.city || ''} 
                  onChange={(e) => handleInputChange('city', e.target.value)} 
                  placeholder="e.g. Mumbai, Gurugram"
                  className={`rounded-xl h-9 text-xs ${formErrors.city ? 'border-[#F06464]' : ''}`}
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
                  className={`rounded-xl h-9 text-xs ${formErrors.state ? 'border-[#F06464]' : ''}`}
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
                  className={`rounded-xl h-9 text-xs ${formErrors.postalCode ? 'border-[#F06464]' : ''}`}
                  required
                />
                {formErrors.postalCode && (
                  <p className="text-[10px] text-[#F06464] mt-0.5">{formErrors.postalCode}</p>
                )}
              </div>
            </div>
          </div>

          {/* Section 4: Preferences & Alerts */}
          <div className="pt-5 space-y-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-7 h-7 rounded-lg bg-red-50 text-[#F06464] flex items-center justify-center">
                <HeartPulse className="w-4 h-4" />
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
                  <div className="space-y-0.5">
                    <label htmlFor="emergencyAvailability" className="font-bold text-[#172B4D] cursor-pointer flex items-center gap-2">
                      Urgent ABO Shortage Broadcasts
                      <Badge variant={formData.emergencyAvailability ? 'coral' : 'secondary'} className="text-[10px] py-0 px-1.5">
                        {formData.emergencyAvailability ? 'Active' : 'Disabled'}
                      </Badge>
                    </label>
                    <p className="text-[#64748B] text-[11px] leading-relaxed">
                      Receive notifications during regional blood inventory deficits. Participation is voluntary and subject to medical officer screening.
                    </p>
                  </div>
                </div>
              </div>

              {/* Notification Channels */}
              <div className="pt-2 flex flex-wrap items-center gap-5 text-[11px] text-[#172B4D]">
                <label className="flex items-center gap-1.5 cursor-pointer font-medium">
                  <input 
                    type="checkbox"
                    checked={formData.notificationEmail}
                    onChange={(e) => handleInputChange('notificationEmail', e.target.checked)}
                    className="rounded text-[#0D9488]"
                  />
                  <span>Email Notifications (Appointments & Statements)</span>
                </label>

                <label className="flex items-center gap-1.5 cursor-pointer font-medium">
                  <input 
                    type="checkbox"
                    checked={formData.notificationSms}
                    onChange={(e) => handleInputChange('notificationSms', e.target.checked)}
                    className="rounded text-[#0D9488]"
                  />
                  <span>SMS Notifications (Urgent Shortage Alerts)</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* 5. Sticky Action Bar */}
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs text-[#64748B]">
            {isDirty ? (
              <span className="flex items-center gap-1.5 text-amber-600 font-semibold">
                <AlertCircle className="w-3.5 h-3.5" /> You have unsaved profile changes
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-[#0D9488] font-medium">
                <Check className="w-3.5 h-3.5" /> Profile is up to date
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!isDirty || saving}
              onClick={handleReset}
              className="gap-1.5 w-full sm:w-auto text-xs h-8.5"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Discard
            </Button>

            <Button
              type="submit"
              variant="teal"
              size="sm"
              isLoading={saving}
              disabled={!isDirty || saving}
              className="gap-1.5 w-full sm:w-auto text-xs font-bold h-8.5"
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