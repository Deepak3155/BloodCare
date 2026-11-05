import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { Mail, ArrowLeft, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setIsError(false);
    try {
      await api.post('/auth/forgot-password', { email });
      setMsg('If the account exists, password reset instructions have been sent.');
    } catch (error) {
      setIsError(true);
      setMsg(error.response?.data?.message || 'An error occurred.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white p-7 sm:p-9 rounded-3xl shadow-[0_4px_24px_rgba(20,43,74,0.06)] border border-[#E2E8F0]">
      <div className="mb-7 text-left">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-[#142B4A] tracking-tight mb-2">Reset Password</h2>
        <p className="text-sm font-medium text-[#64748B]">
          Enter your registered email and we'll send you instructions to reset your password.
        </p>
      </div>

      {msg && (
        <div className={`mb-6 flex items-start p-4 rounded-2xl border text-sm font-semibold leading-relaxed animate-in fade-in slide-in-from-top-2 ${
          isError 
            ? 'bg-red-50 border-red-200/80 text-red-800' 
            : 'bg-teal-50 border-teal-200/80 text-[#0D9488]'
        }`}>
          {isError ? (
            <AlertCircle className="w-5 h-5 mr-3 shrink-0 mt-0.5 text-[#F06464]" />
          ) : (
            <CheckCircle2 className="w-5 h-5 mr-3 shrink-0 mt-0.5 text-[#0D9488]" />
          )}
          <p>{msg}</p>
        </div>
      )}

      <form onSubmit={onSubmit} className="space-y-5">
        <div>
          <label className="block text-xs font-bold text-[#172B4D] uppercase tracking-wider mb-2">Email Address</label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
              <Mail className="h-5 w-5 text-[#64748B]" />
            </div>
            <input 
              required 
              type="email" 
              value={email} 
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="block w-full pl-11 pr-4 py-3 bg-[#F5F7FA] border border-[#E2E8F0] rounded-xl focus:bg-white focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488] transition-all font-medium text-[#172B4D] placeholder:text-[#64748B]/60 text-sm outline-none"
            />
          </div>
        </div>

        <button 
          type="submit" 
          disabled={loading}
          className="w-full flex justify-center items-center py-3.5 px-4 rounded-xl shadow-sm hover:shadow text-sm font-bold text-white bg-[#142B4A] hover:bg-[#1f3b64] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#142B4A] disabled:opacity-70 transition-all cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="w-5 h-5 mr-2 animate-spin" />
              <span>Sending instructions...</span>
            </>
          ) : (
            <span>Send Reset Link</span>
          )}
        </button>
      </form>

      <div className="mt-8 pt-6 border-t border-[#E2E8F0] text-center text-sm font-medium">
        <Link to="/login" className="font-bold text-[#0D9488] hover:text-[#0b7c72] transition-colors inline-flex items-center">
          <ArrowLeft className="w-4 h-4 mr-1.5" />
          <span>Back to Sign In</span>
        </Link>
      </div>
    </div>
  );
};

export default ForgotPassword;
