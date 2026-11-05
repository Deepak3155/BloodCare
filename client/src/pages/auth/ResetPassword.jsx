import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { Lock, ArrowLeft, Loader2, CheckCircle2, AlertCircle, Eye, EyeOff } from 'lucide-react';

const ResetPassword = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [msg, setMsg] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token, newPassword: password });
      setIsSuccess(true);
      setMsg('Password reset successful. You can now sign in with your new password.');
    } catch (error) {
      setIsSuccess(false);
      setMsg(error.response?.data?.message || 'Failed to reset password. The link may have expired.');
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="bg-white p-7 sm:p-9 rounded-3xl shadow-[0_4px_24px_rgba(20,43,74,0.06)] border border-[#E2E8F0] text-center">
        <div className="w-16 h-16 bg-red-50 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-red-100">
          <AlertCircle className="w-8 h-8 text-[#F06464]" />
        </div>
        <h3 className="text-xl font-extrabold text-[#142B4A] mb-2">Invalid or Expired Link</h3>
        <p className="text-sm font-medium text-[#64748B] mb-6">
          The password reset token is missing or has expired. Please request a new reset link.
        </p>
        <Link
          to="/forgot-password"
          className="inline-flex items-center justify-center px-5 py-3 rounded-xl font-bold text-sm text-white bg-[#142B4A] hover:bg-[#1f3b64] transition-all"
        >
          Request New Link
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-white p-7 sm:p-9 rounded-3xl shadow-[0_4px_24px_rgba(20,43,74,0.06)] border border-[#E2E8F0]">
      <div className="mb-7 text-left">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-[#142B4A] tracking-tight mb-2">Set New Password</h2>
        <p className="text-sm font-medium text-[#64748B]">Please enter a strong new password for your account.</p>
      </div>

      {msg && (
        <div className={`mb-6 flex items-start p-4 rounded-2xl border text-sm font-semibold leading-relaxed animate-in fade-in slide-in-from-top-2 ${
          isSuccess 
            ? 'bg-teal-50 border-teal-200/80 text-[#0D9488]' 
            : 'bg-red-50 border-red-200/80 text-red-800'
        }`}>
          {isSuccess ? (
            <CheckCircle2 className="w-5 h-5 mr-3 shrink-0 mt-0.5 text-[#0D9488]" />
          ) : (
            <AlertCircle className="w-5 h-5 mr-3 shrink-0 mt-0.5 text-[#F06464]" />
          )}
          <p>{msg}</p>
        </div>
      )}

      {isSuccess ? (
        <div className="text-center pt-2">
          <Link
            to="/login"
            className="inline-flex items-center justify-center w-full py-3.5 px-4 rounded-xl shadow-sm hover:shadow text-sm font-bold text-white bg-[#142B4A] hover:bg-[#1f3b64] transition-all"
          >
            <span>Proceed to Sign In</span>
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-5">
          <div>
            <label className="block text-xs font-bold text-[#172B4D] uppercase tracking-wider mb-2">New Password</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                <Lock className="h-5 w-5 text-[#64748B]" />
              </div>
              <input 
                required 
                type={showPassword ? 'text' : 'password'}
                value={password} 
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="block w-full pl-11 pr-11 py-3 bg-[#F5F7FA] border border-[#E2E8F0] rounded-xl focus:bg-white focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488] transition-all font-medium text-[#172B4D] placeholder:text-[#64748B]/60 text-sm outline-none"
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
            <p className="text-[11px] text-[#64748B] mt-1.5 font-medium">Use 8 or more characters with a combination of letters and numbers.</p>
          </div>

          <button 
            type="submit" 
            disabled={loading}
            className="w-full flex justify-center items-center py-3.5 px-4 rounded-xl shadow-sm hover:shadow text-sm font-bold text-white bg-[#142B4A] hover:bg-[#1f3b64] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#142B4A] disabled:opacity-70 transition-all cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                <span>Updating password...</span>
              </>
            ) : (
              <span>Reset Password</span>
            )}
          </button>
        </form>
      )}

      <div className="mt-8 pt-6 border-t border-[#E2E8F0] text-center text-sm font-medium">
        <Link to="/login" className="font-bold text-[#0D9488] hover:text-[#0b7c72] transition-colors inline-flex items-center">
          <ArrowLeft className="w-4 h-4 mr-1.5" />
          <span>Back to Sign In</span>
        </Link>
      </div>
    </div>
  );
};

export default ResetPassword;
