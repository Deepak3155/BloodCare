import React from 'react';
import { Outlet, Navigate, Link } from 'react-router-dom';
import useAuthStore from '../store/authStore';
import { HeartPulse, CheckCircle2, ArrowLeft } from 'lucide-react';

const AuthLayout = () => {
  const { isAuthenticated, isInitialized, user } = useAuthStore();

  if (!isInitialized) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex flex-col items-center justify-center space-y-4">
        <div className="w-10 h-10 border-4 border-[#0D9488]/20 border-t-[#0D9488] rounded-full animate-spin"></div>
        <p className="text-[#64748B] font-bold text-sm tracking-wide">Initializing secure session...</p>
      </div>
    );
  }

  if (isAuthenticated && user) {
    // Redirect based on role
    switch (user.role) {
      case 'SUPER_ADMIN':
      case 'BLOOD_BANK_ADMIN':
        return <Navigate to="/admin" replace />;
      case 'STAFF':
        return <Navigate to="/staff" replace />;
      case 'HOSPITAL':
        return <Navigate to="/hospital" replace />;
      case 'DONOR':
      default:
        return <Navigate to="/donor" replace />;
    }
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#F5F7FA] font-sans selection:bg-[#0D9488]/20 selection:text-[#142B4A]">
      {/* Left Column: Visual / Brand Messaging (Desktop) */}
      <div className="hidden md:flex md:w-5/12 lg:w-1/2 bg-[#142B4A] relative flex-col justify-between p-10 lg:p-14 overflow-hidden text-white">
        {/* Subtle Decorative Accents */}
        <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-[#0D9488]/15 blur-3xl pointer-events-none"></div>
        <div className="absolute -bottom-32 -left-32 w-96 h-96 rounded-full bg-[#F06464]/10 blur-3xl pointer-events-none"></div>
        
        {/* Brand Header */}
        <div className="relative z-10">
          <Link to="/" className="flex items-center space-x-3 w-max group">
            <div className="h-11 w-11 rounded-2xl bg-[#F06464] flex items-center justify-center text-white shadow-md shadow-[#F06464]/20 group-hover:scale-105 transition-transform duration-200">
              <HeartPulse className="w-6 h-6" />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center space-x-1.5">
                <span className="text-xl font-extrabold text-white tracking-tight">Blood<span className="text-[#0D9488]">Care</span></span>
                <span className="px-1.5 py-0.5 text-[10px] font-bold text-teal-300 bg-teal-950/60 border border-[#0D9488]/30 rounded tracking-wider uppercase">Nexus</span>
              </div>
              <span className="text-[11px] font-medium text-slate-400 tracking-normal -mt-0.5">Blood Donation Network</span>
            </div>
          </Link>
        </div>

        {/* Hero Content */}
        <div className="relative z-10 max-w-lg my-auto py-10">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 text-teal-300 border border-teal-500/30 w-max mb-6">
            <span>Healthcare Network Access</span>
          </div>

          <h1 className="text-3xl lg:text-4xl font-extrabold text-white mb-5 leading-tight tracking-tight">
            Coordinated Care for <span className="text-[#0D9488]">Blood Donation</span> & Management
          </h1>
          <p className="text-slate-300 text-base font-normal leading-relaxed mb-8">
            Access your BloodCare account to manage donations, schedule appointments, review hospital blood requests, and maintain reliable blood banking operations.
          </p>

          <div className="space-y-3.5">
            <div className="flex items-center space-x-3 text-slate-200 text-sm">
              <CheckCircle2 className="w-5 h-5 text-[#0D9488] shrink-0" />
              <span>Donor discovery, appointments, and donation tracking</span>
            </div>
            <div className="flex items-center space-x-3 text-slate-200 text-sm">
              <CheckCircle2 className="w-5 h-5 text-[#0D9488] shrink-0" />
              <span>Hospital blood requests and fulfillment monitoring</span>
            </div>
            <div className="flex items-center space-x-3 text-slate-200 text-sm">
              <CheckCircle2 className="w-5 h-5 text-[#0D9488] shrink-0" />
              <span>Blood component inventory and laboratory processing</span>
            </div>
          </div>
        </div>

        {/* Footer / Back link */}
        <div className="relative z-10 flex items-center justify-between text-xs text-slate-400 font-medium">
          <span>&copy; {new Date().getFullYear()} BloodCare • Nexus BloodBank</span>
          <Link to="/" className="inline-flex items-center space-x-1 text-slate-400 hover:text-white transition-colors">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Homepage</span>
          </Link>
        </div>
      </div>

      {/* Right Column: Form Container */}
      <div className="flex-1 flex flex-col justify-center py-8 sm:py-12 px-4 sm:px-6 lg:px-16 xl:px-24 relative overflow-y-auto">
        {/* Mobile Top Brand Bar */}
        <div className="md:hidden flex items-center justify-between mb-8 max-w-md mx-auto w-full">
          <Link to="/" className="flex items-center space-x-2 group">
            <div className="h-9 w-9 rounded-xl bg-[#F06464] flex items-center justify-center text-white shadow-sm">
              <HeartPulse className="w-5 h-5" />
            </div>
            <div className="flex items-center space-x-1">
              <span className="text-lg font-extrabold text-[#142B4A] tracking-tight">Blood<span className="text-[#0D9488]">Care</span></span>
              <span className="px-1 py-0.2 text-[9px] font-bold text-[#64748B] bg-white border border-[#E2E8F0] rounded uppercase">Nexus</span>
            </div>
          </Link>

          <Link to="/" className="inline-flex items-center space-x-1 text-xs font-bold text-[#64748B] hover:text-[#142B4A] transition-colors">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Home</span>
          </Link>
        </div>
        
        {/* Form Viewport */}
        <div className="mx-auto w-full max-w-md">
          <Outlet />
        </div>
      </div>
    </div>
  );
};

export default AuthLayout;
