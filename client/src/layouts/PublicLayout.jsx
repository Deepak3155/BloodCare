import React, { useState } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { HeartPulse, Menu, X, ArrowRight, User, LogIn } from 'lucide-react';
import { cn } from '../utils/cn';
import useAuthStore from '../store/authStore';

const PublicLayout = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const location = useLocation();
  const { user, isAuthenticated } = useAuthStore();

  const toggleMenu = () => setIsMobileMenuOpen(!isMobileMenuOpen);

  const navLinks = [
    { name: 'Home', path: '/' },
    { name: 'Find Donors', path: '/find-donors' }
  ];

  const getDashboardPath = (role) => {
    switch (role) {
      case 'SUPER_ADMIN':
      case 'BLOOD_BANK_ADMIN':
        return '/admin';
      case 'STAFF':
        return '/staff';
      case 'HOSPITAL':
        return '/hospital';
      case 'DONOR':
      default:
        return '/donor';
    }
  };

  return (
    <div className="min-h-screen flex flex-col font-sans bg-[#F5F7FA] text-[#172B4D]">
      {/* Google Stitch Public Navigation Header */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0] shadow-[0_1px_3px_0_rgba(20,43,74,0.04)] transition-all">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          
          {/* Brand Logo */}
          <Link to="/" className="flex items-center space-x-3 group">
            <div className="h-11 w-11 rounded-2xl bg-[#F06464] flex items-center justify-center text-white shadow-md shadow-[#F06464]/20 group-hover:scale-105 transition-transform duration-200">
              <HeartPulse className="w-6 h-6" />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center space-x-1.5">
                <span className="text-xl font-extrabold text-[#142B4A] tracking-tight">Blood<span className="text-[#0D9488]">Care</span></span>
                <span className="px-1.5 py-0.5 text-[10px] font-bold text-[#64748B] bg-[#F5F7FA] border border-[#E2E8F0] rounded tracking-wider uppercase">Nexus</span>
              </div>
              <span className="text-[11px] font-medium text-[#64748B] tracking-normal -mt-0.5">Blood Donation Network</span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center space-x-2">
            {navLinks.map((link) => {
              const isActive = location.pathname === link.path;
              return (
                <Link 
                  key={link.path} 
                  to={link.path} 
                  className={cn(
                    "px-4 py-2 rounded-xl text-sm font-bold transition-all duration-150",
                    isActive 
                      ? "bg-[#0D9488]/10 text-[#0D9488]" 
                      : "text-[#172B4D] hover:text-[#0D9488] hover:bg-slate-100/70"
                  )}
                >
                  {link.name}
                </Link>
              );
            })}
          </nav>

          {/* Desktop Auth Actions */}
          <div className="hidden md:flex items-center space-x-3">
            {isAuthenticated && user ? (
              <Link 
                to={getDashboardPath(user.role)}
                className="inline-flex items-center space-x-2 bg-[#142B4A] hover:bg-[#1f3b64] text-white text-sm font-bold px-5 py-2.5 rounded-xl shadow-sm hover:shadow transition-all duration-150"
              >
                <User className="w-4 h-4 text-[#0D9488]" />
                <span>Dashboard ({user.firstName || 'Portal'})</span>
                <ArrowRight className="w-4 h-4 ml-1" />
              </Link>
            ) : (
              <>
                <Link 
                  to="/login" 
                  className="text-sm font-bold text-[#172B4D] hover:text-[#0D9488] px-4 py-2 rounded-xl transition-colors flex items-center space-x-1.5 hover:bg-slate-100/70"
                >
                  <LogIn className="w-4 h-4 text-[#64748B]" />
                  <span>Log in</span>
                </Link>
                <Link 
                  to="/register" 
                  className="bg-[#142B4A] hover:bg-[#1f3b64] text-white text-sm font-bold px-5 py-2.5 rounded-xl shadow-sm hover:shadow transition-all duration-150 flex items-center space-x-1.5"
                >
                  <span>Register</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button 
            className="md:hidden p-2.5 text-[#172B4D] hover:text-[#0D9488] focus:outline-none bg-white border border-[#E2E8F0] rounded-xl shadow-sm transition-colors"
            onClick={toggleMenu}
            aria-label="Toggle navigation menu"
            aria-expanded={isMobileMenuOpen}
          >
            {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Navigation Drawer */}
        {isMobileMenuOpen && (
          <div className="md:hidden border-t border-[#E2E8F0] bg-white px-5 pt-3 pb-6 space-y-2 shadow-2xl absolute w-full animate-in slide-in-from-top-2 duration-200">
            {navLinks.map((link) => {
              const isActive = location.pathname === link.path;
              return (
                <Link 
                  key={link.path} 
                  to={link.path} 
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={cn(
                    "block px-4 py-3 rounded-xl text-base font-bold transition-all",
                    isActive 
                      ? "bg-[#0D9488]/10 text-[#0D9488]" 
                      : "text-[#172B4D] hover:bg-[#F5F7FA]"
                  )}
                >
                  {link.name}
                </Link>
              );
            })}
            
            <div className="pt-4 mt-2 border-t border-[#E2E8F0] space-y-2.5">
              {isAuthenticated && user ? (
                <Link 
                  to={getDashboardPath(user.role)}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex items-center justify-center space-x-2 w-full text-center px-4 py-3 bg-[#142B4A] hover:bg-[#1f3b64] text-white font-bold rounded-xl shadow-sm transition-all"
                >
                  <User className="w-4 h-4 text-[#0D9488]" />
                  <span>Go to Dashboard ({user.firstName})</span>
                </Link>
              ) : (
                <>
                  <Link 
                    to="/login" 
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="block w-full text-center px-4 py-3 text-[#172B4D] font-bold border border-[#E2E8F0] bg-white hover:bg-[#F5F7FA] rounded-xl shadow-sm transition-colors"
                  >
                    Log in
                  </Link>
                  <Link 
                    to="/register" 
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="block w-full text-center px-4 py-3 bg-[#142B4A] hover:bg-[#1f3b64] text-white font-bold rounded-xl shadow-sm transition-all"
                  >
                    Register
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content Viewport */}
      <main className="flex-grow flex flex-col">
        <Outlet />
      </main>

      {/* Google Stitch Redesigned Public Footer */}
      <footer className="bg-[#142B4A] text-slate-300 border-t border-[#142B4A]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 mb-12">
            
            {/* Column 1 & 2: Platform Identity */}
            <div className="lg:col-span-2 space-y-4">
              <Link to="/" className="flex items-center space-x-3 group w-max">
                <div className="h-10 w-10 rounded-2xl bg-[#F06464] flex items-center justify-center text-white shadow-md shadow-[#F06464]/30">
                  <HeartPulse className="w-5 h-5" />
                </div>
                <div className="flex flex-col">
                  <span className="text-xl font-extrabold text-white tracking-tight">Blood<span className="text-[#0D9488]">Care</span></span>
                  <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Nexus BloodBank Network</span>
                </div>
              </Link>
              
              <p className="text-slate-400 text-sm font-normal max-w-sm leading-relaxed">
                A blood donation and management system facilitating donor discovery, hospital blood requests, donation tracking, and inventory management.
              </p>
            </div>
            
            {/* Column 3: Platform Navigation */}
            <div>
              <h4 className="font-bold text-white mb-4 tracking-wider uppercase text-xs">Platform</h4>
              <ul className="space-y-2.5 text-sm">
                <li><Link to="/" className="text-slate-400 hover:text-white transition-colors">Home</Link></li>
                <li><Link to="/find-donors" className="text-slate-400 hover:text-white transition-colors">Find Donors</Link></li>
                <li><Link to="/login" className="text-slate-400 hover:text-white transition-colors">Member Sign In</Link></li>
                <li><Link to="/register" className="text-slate-400 hover:text-white transition-colors">Register as Donor</Link></li>
              </ul>
            </div>
            
            {/* Column 4: Healthcare Portals */}
            <div>
              <h4 className="font-bold text-white mb-4 tracking-wider uppercase text-xs">Healthcare Portals</h4>
              <ul className="space-y-2.5 text-sm">
                <li><Link to="/login" className="text-slate-400 hover:text-white transition-colors">Donor Portal</Link></li>
                <li><Link to="/login" className="text-slate-400 hover:text-white transition-colors">Hospital Portal</Link></li>
                <li><Link to="/login" className="text-slate-400 hover:text-white transition-colors">Blood Bank Staff</Link></li>
                <li><Link to="/login" className="text-slate-400 hover:text-white transition-colors">Administrative Access</Link></li>
              </ul>
            </div>

            {/* Column 5: System Features */}
            <div>
              <h4 className="font-bold text-white mb-4 tracking-wider uppercase text-xs">Features</h4>
              <ul className="space-y-2.5 text-sm text-slate-400">
                <li>Donor discovery and registration</li>
                <li>Hospital blood requests</li>
                <li>Blood donation management</li>
                <li>Blood inventory management</li>
              </ul>
            </div>
          </div>
          
          {/* Sub-footer Bar */}
          <div className="pt-8 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400 font-medium">
            <p>
              &copy; {new Date().getFullYear()} BloodCare • Nexus BloodBank System. All rights reserved.
            </p>
            <div className="flex space-x-6">
              <span className="hover:text-slate-200 cursor-pointer transition-colors">Privacy Policy</span>
              <span className="hover:text-slate-200 cursor-pointer transition-colors">Terms of Service</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default PublicLayout;

