import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link } from 'react-router-dom';
import useAuthStore from '../../store/authStore';
import { Mail, Lock, AlertCircle, ArrowRight, Loader2, Eye, EyeOff } from 'lucide-react';

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required')
});

const Login = () => {
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const { login, isLoading } = useAuthStore();
  
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(loginSchema)
  });

  const onSubmit = async (data) => {
    setError('');
    const result = await login(data);
    if (!result.success) {
      setError(result.error);
    }
  };

  return (
    <div className="bg-white p-7 sm:p-9 rounded-3xl shadow-[0_4px_24px_rgba(20,43,74,0.06)] border border-[#E2E8F0]">
      <div className="mb-8 text-left">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-[#142B4A] tracking-tight mb-2">Welcome back</h2>
        <p className="text-sm font-medium text-[#64748B]">Please enter your credentials to access your account.</p>
      </div>
      
      {error && (
        <div className="mb-6 flex items-start p-4 bg-red-50 border border-red-200/80 rounded-2xl text-red-800 animate-in fade-in slide-in-from-top-2">
          <AlertCircle className="w-5 h-5 mr-3 shrink-0 mt-0.5 text-[#F06464]" />
          <p className="text-sm font-semibold leading-relaxed">{error}</p>
        </div>
      )}
      
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        <div>
          <label className="block text-xs font-bold text-[#172B4D] uppercase tracking-wider mb-2">Email Address</label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
              <Mail className="h-5 w-5 text-[#64748B]" />
            </div>
            <input 
              type="email" 
              {...register('email')}
              placeholder="name@example.com"
              className="block w-full pl-11 pr-4 py-3 bg-[#F5F7FA] border border-[#E2E8F0] rounded-xl focus:bg-white focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488] transition-all font-medium text-[#172B4D] placeholder:text-[#64748B]/60 text-sm outline-none"
            />
          </div>
          {errors.email && (
            <p className="text-[#F06464] text-xs mt-1.5 font-semibold flex items-center">
              <AlertCircle className="w-3.5 h-3.5 mr-1 shrink-0" />
              {errors.email.message}
            </p>
          )}
        </div>

        <div>
          <label className="block text-xs font-bold text-[#172B4D] uppercase tracking-wider mb-2">Password</label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
              <Lock className="h-5 w-5 text-[#64748B]" />
            </div>
            <input 
              type={showPassword ? 'text' : 'password'}
              {...register('password')}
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
          {errors.password && (
            <p className="text-[#F06464] text-xs mt-1.5 font-semibold flex items-center">
              <AlertCircle className="w-3.5 h-3.5 mr-1 shrink-0" />
              {errors.password.message}
            </p>
          )}
        </div>
        
        <div className="flex items-center justify-end pt-1">
          <Link to="/forgot-password" className="text-sm font-bold text-[#0D9488] hover:text-[#0b7c72] transition-colors">
            Forgot password?
          </Link>
        </div>

        <button 
          type="submit" 
          disabled={isLoading}
          className="w-full flex justify-center items-center py-3.5 px-4 rounded-xl shadow-sm hover:shadow text-sm font-bold text-white bg-[#142B4A] hover:bg-[#1f3b64] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#142B4A] disabled:opacity-70 transition-all cursor-pointer"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-5 h-5 mr-2 animate-spin" />
              <span>Authenticating...</span>
            </>
          ) : (
            <span>Sign In</span>
          )}
        </button>
      </form>
      
      <div className="mt-8 pt-6 border-t border-[#E2E8F0] text-center text-sm font-medium">
        <span className="text-[#64748B]">Don't have an account? </span>
        <Link to="/register" className="font-bold text-[#0D9488] hover:text-[#0b7c72] transition-colors inline-flex items-center">
          <span>Create account</span>
          <ArrowRight className="w-4 h-4 ml-1" />
        </Link>
      </div>
    </div>
  );
};

export default Login;
