import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link } from 'react-router-dom';
import useAuthStore from '../../store/authStore';
import { 
  User, 
  Mail, 
  Lock, 
  Phone, 
  AlertCircle, 
  CheckCircle2, 
  Loader2, 
  ArrowRight, 
  Eye, 
  EyeOff, 
  Calendar, 
  Droplet 
} from 'lucide-react';
import LocationPicker from '../../components/common/LocationPicker';

const BLOOD_GROUPS_OPTIONS = [
  { value: 'UNKNOWN', label: 'Unknown' },
  { value: 'A_POSITIVE', label: 'A+' },
  { value: 'A_NEGATIVE', label: 'A-' },
  { value: 'B_POSITIVE', label: 'B+' },
  { value: 'B_NEGATIVE', label: 'B-' },
  { value: 'AB_POSITIVE', label: 'AB+' },
  { value: 'AB_NEGATIVE', label: 'AB-' },
  { value: 'O_POSITIVE', label: 'O+' },
  { value: 'O_NEGATIVE', label: 'O-' },
];

const registerSchema = z.object({
  firstName: z.string().min(2, 'First name is required'),
  lastName: z.string().min(2, 'Last name is required'),
  email: z.string().email('Invalid email address'),
  phone: z.string().min(10, 'Invalid phone number'),
  dateOfBirth: z.string().min(1, 'Date of birth is required').refine((val) => {
    const dob = new Date(val);
    if (isNaN(dob.getTime())) return false;
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const m = today.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
      age--;
    }
    return age >= 18;
  }, 'Must be at least 18 years old'),
  bloodGroup: z.string().optional(),
  password: z.string().min(8, 'Must be at least 8 characters').regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/, 'Must contain upper, lower, and number'),
  confirmPassword: z.string(),
  termsAccepted: z.boolean().refine(val => val === true, 'You must accept the terms and conditions'),
  privacyAccepted: z.boolean().refine(val => val === true, 'You must accept the privacy policy')
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"]
});

const Register = () => {
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [detectedLocation, setDetectedLocation] = useState(null);
  const { register: registerUser, isLoading } = useAuthStore();
  
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      bloodGroup: 'UNKNOWN',
      termsAccepted: false,
      privacyAccepted: false
    }
  });

  const onSubmit = async (data) => {
    setError('');
    const { 
      confirmPassword: _confirmPassword, 
      termsAccepted: _termsAccepted, 
      privacyAccepted: _privacyAccepted, 
      bloodGroup, 
      ...submitData 
    } = data;

    const payload = {
      ...submitData,
      bloodGroup: (bloodGroup && bloodGroup !== 'UNKNOWN') ? bloodGroup : undefined,
      role: 'DONOR'
    };

    if (detectedLocation) {
      if (detectedLocation.city) payload.city = detectedLocation.city;
      if (detectedLocation.state) payload.state = detectedLocation.state;
      if (detectedLocation.postalCode) payload.postalCode = detectedLocation.postalCode;
      if (detectedLocation.country) payload.country = detectedLocation.country;
      if (detectedLocation.latitude != null) payload.latitude = Number(detectedLocation.latitude);
      if (detectedLocation.longitude != null) payload.longitude = Number(detectedLocation.longitude);
    }

    const result = await registerUser(payload);
    
    if (!result.success) {
      setError(result.error || 'Registration failed. Please try again.');
    } else {
      setSuccess(true);
    }
  };

  if (success) {
    return (
      <div className="bg-white p-8 sm:p-10 rounded-3xl shadow-[0_4px_24px_rgba(20,43,74,0.06)] border border-[#E2E8F0] text-center animate-in zoom-in-95 duration-200">
        <div className="w-16 h-16 bg-emerald-50 rounded-2xl flex items-center justify-center mx-auto mb-5 border border-emerald-100">
          <CheckCircle2 className="w-8 h-8 text-emerald-600" />
        </div>
        <h3 className="text-2xl font-extrabold text-[#142B4A] tracking-tight mb-3">Registration Successful!</h3>
        <p className="text-[#64748B] font-medium text-sm leading-relaxed mb-8 max-w-sm mx-auto">
          Your donor account has been successfully created. Welcome to the BloodCare community.
        </p>
        <Link 
          to="/login" 
          className="inline-flex justify-center items-center py-3.5 px-6 rounded-xl shadow-sm hover:shadow text-sm font-bold text-white bg-[#142B4A] hover:bg-[#1f3b64] transition-all"
        >
          <span>Proceed to Sign In</span>
          <ArrowRight className="w-4 h-4 ml-2" />
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-white p-7 sm:p-9 rounded-3xl shadow-[0_4px_24px_rgba(20,43,74,0.06)] border border-[#E2E8F0]">
      <div className="mb-7 text-left">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-[#142B4A] tracking-tight mb-2">Create an Account</h2>
        <p className="text-sm font-medium text-[#64748B]">Join the donor network and help save lives.</p>
      </div>
      
      {error && (
        <div className="mb-6 flex items-start p-4 bg-red-50 border border-red-200/80 rounded-2xl text-red-800 animate-in fade-in slide-in-from-top-2">
          <AlertCircle className="w-5 h-5 mr-3 shrink-0 mt-0.5 text-[#F06464]" />
          <p className="text-sm font-semibold leading-relaxed">{error}</p>
        </div>
      )}
      
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {/* First & Last Name */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="firstName" className="block text-xs font-bold text-[#172B4D] uppercase tracking-wider mb-1.5">First Name</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                <User className="h-5 w-5 text-[#64748B]" />
              </div>
              <input 
                id="firstName"
                type="text" 
                {...register('firstName')} 
                placeholder="Rahul"
                className="block w-full pl-11 pr-4 py-2.5 bg-[#F5F7FA] border border-[#E2E8F0] rounded-xl focus:bg-white focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488] transition-all font-medium text-[#172B4D] placeholder:text-[#64748B]/60 text-sm outline-none" 
              />
            </div>
            {errors.firstName && (
              <p className="text-[#F06464] text-xs mt-1 font-semibold flex items-center">
                <AlertCircle className="w-3.5 h-3.5 mr-1 shrink-0" />
                {errors.firstName.message}
              </p>
            )}
          </div>
          <div>
            <label htmlFor="lastName" className="block text-xs font-bold text-[#172B4D] uppercase tracking-wider mb-1.5">Last Name</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                <User className="h-5 w-5 text-[#64748B]" />
              </div>
              <input 
                id="lastName"
                type="text" 
                {...register('lastName')} 
                placeholder="Sharma"
                className="block w-full pl-11 pr-4 py-2.5 bg-[#F5F7FA] border border-[#E2E8F0] rounded-xl focus:bg-white focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488] transition-all font-medium text-[#172B4D] placeholder:text-[#64748B]/60 text-sm outline-none" 
              />
            </div>
            {errors.lastName && (
              <p className="text-[#F06464] text-xs mt-1 font-semibold flex items-center">
                <AlertCircle className="w-3.5 h-3.5 mr-1 shrink-0" />
                {errors.lastName.message}
              </p>
            )}
          </div>
        </div>

        {/* Email Address */}
        <div>
          <label htmlFor="email" className="block text-xs font-bold text-[#172B4D] uppercase tracking-wider mb-1.5">Email Address</label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
              <Mail className="h-5 w-5 text-[#64748B]" />
            </div>
            <input 
              id="email"
              type="email" 
              {...register('email')} 
              placeholder="rahul.sharma@example.com"
              className="block w-full pl-11 pr-4 py-2.5 bg-[#F5F7FA] border border-[#E2E8F0] rounded-xl focus:bg-white focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488] transition-all font-medium text-[#172B4D] placeholder:text-[#64748B]/60 text-sm outline-none" 
            />
          </div>
          {errors.email && (
            <p className="text-[#F06464] text-xs mt-1 font-semibold flex items-center">
              <AlertCircle className="w-3.5 h-3.5 mr-1 shrink-0" />
              {errors.email.message}
            </p>
          )}
        </div>

        {/* Phone Number */}
        <div>
          <label htmlFor="phone" className="block text-xs font-bold text-[#172B4D] uppercase tracking-wider mb-1.5">Phone Number</label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
              <Phone className="h-5 w-5 text-[#64748B]" />
            </div>
            <input 
              id="phone"
              type="tel" 
              {...register('phone')} 
              placeholder="+91 98765 43210"
              className="block w-full pl-11 pr-4 py-2.5 bg-[#F5F7FA] border border-[#E2E8F0] rounded-xl focus:bg-white focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488] transition-all font-medium text-[#172B4D] placeholder:text-[#64748B]/60 text-sm outline-none" 
            />
          </div>
          {errors.phone && (
            <p className="text-[#F06464] text-xs mt-1 font-semibold flex items-center">
              <AlertCircle className="w-3.5 h-3.5 mr-1 shrink-0" />
              {errors.phone.message}
            </p>
          )}
        </div>

        {/* Date of Birth & Blood Group */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="dateOfBirth" className="block text-xs font-bold text-[#172B4D] uppercase tracking-wider mb-1.5">Date of Birth</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                <Calendar className="h-5 w-5 text-[#64748B]" />
              </div>
              <input 
                id="dateOfBirth"
                type="date" 
                {...register('dateOfBirth')} 
                max={new Date().toISOString().split('T')[0]}
                className="block w-full pl-11 pr-4 py-2.5 bg-[#F5F7FA] border border-[#E2E8F0] rounded-xl focus:bg-white focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488] transition-all font-medium text-[#172B4D] text-sm outline-none" 
              />
            </div>
            {errors.dateOfBirth && (
              <p className="text-[#F06464] text-xs mt-1 font-semibold flex items-center">
                <AlertCircle className="w-3.5 h-3.5 mr-1 shrink-0" />
                {errors.dateOfBirth.message}
              </p>
            )}
          </div>
          <div>
            <label htmlFor="bloodGroup" className="block text-xs font-bold text-[#172B4D] uppercase tracking-wider mb-1.5">Blood Group</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                <Droplet className="h-5 w-5 text-[#64748B]" />
              </div>
              <select 
                id="bloodGroup"
                {...register('bloodGroup')} 
                className="block w-full pl-11 pr-8 py-2.5 bg-[#F5F7FA] border border-[#E2E8F0] rounded-xl focus:bg-white focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488] transition-all font-medium text-[#172B4D] text-sm outline-none cursor-pointer"
              >
                {BLOOD_GROUPS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Location Detection (Optional GPS auto-fill) */}
        <div>
          <LocationPicker
            compact
            buttonLabel="Detect My Location"
            onLocationConfirmed={(loc) => setDetectedLocation(loc)}
          />
        </div>

        {/* Password */}
        <div>
          <label htmlFor="password" className="block text-xs font-bold text-[#172B4D] uppercase tracking-wider mb-1.5">Password</label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
              <Lock className="h-5 w-5 text-[#64748B]" />
            </div>
            <input 
              id="password"
              type={showPassword ? 'text' : 'password'}
              {...register('password')} 
              placeholder="••••••••"
              className="block w-full pl-11 pr-11 py-2.5 bg-[#F5F7FA] border border-[#E2E8F0] rounded-xl focus:bg-white focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488] transition-all font-medium text-[#172B4D] placeholder:text-[#64748B]/60 text-sm outline-none" 
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[#64748B] hover:text-[#142B4A] transition-colors focus:outline-none"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
          {errors.password && (
            <p className="text-[#F06464] text-xs mt-1 font-semibold flex items-center">
              <AlertCircle className="w-3.5 h-3.5 mr-1 shrink-0" />
              {errors.password.message}
            </p>
          )}
          <p className="text-[11px] text-[#64748B] mt-1 font-medium">8+ chars, upper & lower case letters, and a number.</p>
        </div>

        {/* Confirm Password */}
        <div>
          <label htmlFor="confirmPassword" className="block text-xs font-bold text-[#172B4D] uppercase tracking-wider mb-1.5">Confirm Password</label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
              <Lock className="h-5 w-5 text-[#64748B]" />
            </div>
            <input 
              id="confirmPassword"
              type={showConfirmPassword ? 'text' : 'password'}
              {...register('confirmPassword')} 
              placeholder="••••••••"
              className="block w-full pl-11 pr-11 py-2.5 bg-[#F5F7FA] border border-[#E2E8F0] rounded-xl focus:bg-white focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488] transition-all font-medium text-[#172B4D] placeholder:text-[#64748B]/60 text-sm outline-none" 
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[#64748B] hover:text-[#142B4A] transition-colors focus:outline-none"
              aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
            >
              {showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
          {errors.confirmPassword && (
            <p className="text-[#F06464] text-xs mt-1 font-semibold flex items-center">
              <AlertCircle className="w-3.5 h-3.5 mr-1 shrink-0" />
              {errors.confirmPassword.message}
            </p>
          )}
        </div>

        {/* Terms & Conditions and Privacy Policy */}
        <div className="pt-1 space-y-2">
          <div className="flex items-start space-x-2.5">
            <input 
              id="termsAccepted"
              type="checkbox" 
              {...register('termsAccepted')}
              className="mt-1 h-4 w-4 rounded border-gray-300 text-[#0D9488] focus:ring-[#0D9488] cursor-pointer"
            />
            <label htmlFor="termsAccepted" className="text-xs text-[#172B4D] font-medium cursor-pointer">
              I agree to the <span className="font-bold text-[#142B4A]">Terms and Conditions</span>
            </label>
          </div>
          {errors.termsAccepted && (
            <p className="text-[#F06464] text-xs font-semibold pl-6 flex items-center">
              <AlertCircle className="w-3.5 h-3.5 mr-1 shrink-0" />
              {errors.termsAccepted.message}
            </p>
          )}

          <div className="flex items-start space-x-2.5">
            <input 
              id="privacyAccepted"
              type="checkbox" 
              {...register('privacyAccepted')}
              className="mt-1 h-4 w-4 rounded border-gray-300 text-[#0D9488] focus:ring-[#0D9488] cursor-pointer"
            />
            <label htmlFor="privacyAccepted" className="text-xs text-[#172B4D] font-medium cursor-pointer">
              I accept the <span className="font-bold text-[#142B4A]">Privacy Policy</span>
            </label>
          </div>
          {errors.privacyAccepted && (
            <p className="text-[#F06464] text-xs font-semibold pl-6 flex items-center">
              <AlertCircle className="w-3.5 h-3.5 mr-1 shrink-0" />
              {errors.privacyAccepted.message}
            </p>
          )}
        </div>

        <button 
          type="submit" 
          disabled={isLoading}
          className="w-full flex justify-center items-center py-3.5 px-4 mt-3 rounded-xl shadow-sm hover:shadow text-sm font-bold text-white bg-[#142B4A] hover:bg-[#1f3b64] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#142B4A] disabled:opacity-70 transition-all cursor-pointer"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-5 h-5 mr-2 animate-spin" />
              <span>Creating Account...</span>
            </>
          ) : (
            <span>Register as Donor</span>
          )}
        </button>
      </form>
      
      <div className="mt-7 pt-5 border-t border-[#E2E8F0] text-center text-sm font-medium">
        <span className="text-[#64748B]">Already have an account? </span>
        <Link to="/login" className="font-bold text-[#0D9488] hover:text-[#0b7c72] transition-colors inline-flex items-center">
          <span>Sign in</span>
          <ArrowRight className="w-4 h-4 ml-1" />
        </Link>
      </div>
    </div>
  );
};

export default Register;
