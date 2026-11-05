import React, { useState } from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import useAuthStore from '../store/authStore';
import { 
  LayoutDashboard, Users, Activity, PlusSquare, AlertCircle, LogOut, Menu, X, HeartPulse
} from 'lucide-react';
import NotificationDropdown from '../components/notifications/NotificationDropdown';

const HospitalLayout = () => {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  const handleLogout = async () => {
    setIsMobileOpen(false);
    await logout();
    navigate('/login');
  };

  const navItems = [
    { name: 'Dashboard', icon: LayoutDashboard, path: '/hospital' },
    { name: 'Blood Requests', icon: Activity, path: '/hospital/requests' },
    { name: 'New Request', icon: PlusSquare, path: '/hospital/requests/create' },
    { name: 'Emergency', icon: AlertCircle, path: '/hospital/emergency', isEmergency: true },
    { name: 'Patients', icon: Users, path: '/hospital/patients' },
  ];

  const currentNav = navItems.find(item => 
    item.path === location.pathname || (item.path !== '/hospital' && location.pathname.startsWith(item.path))
  );

  return (
    <div className="min-h-screen bg-[#F5F7FA] font-sans text-[#172B4D] flex flex-col">
      {/* Mobile Drawer Backdrop */}
      {isMobileOpen && (
        <div 
          className="fixed inset-0 z-50 bg-[#142B4A]/60 backdrop-blur-sm md:hidden transition-opacity"
          onClick={() => setIsMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Google Stitch Desktop Left Sidebar (Fixed 72 / 288px) */}
      <aside 
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-white text-[#172B4D] transform transition-transform duration-300 ease-out md:translate-x-0 ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        } flex flex-col border-r border-[#E2E8F0] shadow-[0_1px_8px_rgba(20,43,74,0.04)] shrink-0`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between px-6 h-20 border-b border-[#E2E8F0] bg-white">
          <Link to="/hospital" className="flex items-center space-x-3 group">
            <div className="h-10 w-10 rounded-xl bg-[#142B4A] flex items-center justify-center text-[#F06464] shadow-sm group-hover:scale-105 transition-transform duration-150">
              <HeartPulse className="h-5 w-5" strokeWidth={2.5} />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center space-x-1.5">
                <span className="text-lg font-extrabold text-[#142B4A] tracking-tight">Blood<span className="text-[#0D9488]">Care</span></span>
              </div>
              <div className="flex items-center gap-1 -mt-0.5">
                <span className="px-1.5 py-0.2 rounded text-[9px] font-bold text-[#64748B] bg-[#F5F7FA] border border-[#E2E8F0] uppercase tracking-wider">Hospital Portal</span>
              </div>
            </div>
          </Link>

          <button 
            onClick={() => setIsMobileOpen(false)} 
            className="md:hidden text-[#64748B] hover:text-[#142B4A] p-2 rounded-lg hover:bg-slate-100 transition-colors focus:outline-none"
            aria-label="Close sidebar menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Sidebar Navigation */}
        <nav className="flex-1 px-4 py-5 overflow-y-auto space-y-1.5 custom-scrollbar">
          <div className="px-3 mb-2 text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
            Clinical Navigation
          </div>
          {navItems.map((item) => {
            const isActive = location.pathname === item.path || (item.path !== '/hospital' && location.pathname.startsWith(item.path));
            return (
              <Link
                key={item.name}
                to={item.path}
                onClick={() => setIsMobileOpen(false)}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all duration-150 group ${
                  isActive 
                    ? 'bg-[#142B4A] text-white font-bold shadow-sm' 
                    : 'text-[#64748B] hover:bg-slate-100/80 hover:text-[#142B4A] font-medium'
                }`}
              >
                <div className="flex items-center gap-3">
                  <item.icon 
                    className={`h-5 w-5 shrink-0 transition-colors ${
                      isActive 
                        ? 'text-white' 
                        : item.isEmergency 
                          ? 'text-[#F06464]' 
                          : 'text-[#64748B] group-hover:text-[#142B4A]'
                    }`} 
                    strokeWidth={isActive ? 2.5 : 2}
                  />
                  <span className="text-sm tracking-tight">{item.name}</span>
                </div>
                {item.isEmergency && (
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase ${
                    isActive ? 'bg-white/20 text-white' : 'bg-red-50 text-[#F06464] border border-red-200'
                  }`}>
                    STAT
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Sidebar Bottom / Hospital Identity & Logout */}
        <div className="p-4 border-t border-[#E2E8F0] bg-[#F5F7FA]/60 flex flex-col gap-2.5">
          <div className="px-3 py-2.5 rounded-xl bg-white border border-[#E2E8F0] shadow-xs">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#0D9488]"></span>
              <p className="text-xs font-bold text-[#142B4A] truncate">
                {user?.hospitalName || user?.organizationName || 'Hospital Account'}
              </p>
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5 truncate">
              {user?.firstName ? `${user.firstName} ${user.lastName || ''}` : 'Authorized Clinical Staff'}
            </p>
          </div>

          <button 
            onClick={handleLogout} 
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-[#64748B] hover:bg-red-50 hover:text-[#F06464] transition-colors cursor-pointer w-full"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Area: Top Header + Main Content */}
      <div className="md:pl-72 flex flex-col flex-1 min-w-0">
        {/* Top Information / Header Bar (Fixed at top) */}
        <header className="fixed top-0 left-0 md:left-72 right-0 h-16 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0] shadow-[0_1px_6px_rgba(20,43,74,0.03)] z-40 px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <div className="flex items-center min-w-0">
            {/* Mobile Menu Toggle Button */}
            <button 
              onClick={() => setIsMobileOpen(true)}
              className="md:hidden mr-3 p-2 rounded-xl border border-[#E2E8F0] bg-white text-[#172B4D] hover:text-[#0D9488] shadow-xs focus:outline-none"
              aria-label="Open clinical navigation"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Desktop Hospital Identity */}
            <div className="hidden md:flex flex-col justify-center">
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold text-[#142B4A] tracking-tight truncate">
                  {user?.hospitalName || user?.organizationName || 'Hospital Account'}
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 border border-[#E2E8F0] text-[#64748B] text-[11px] font-bold shrink-0">
                  Hospital Portal
                </span>
              </div>
              <span className="text-[11px] font-medium text-[#64748B] truncate">
                Hospital Blood Requisition & Management Console
              </span>
            </div>

            {/* Mobile Header Brand */}
            <div className="md:hidden flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#142B4A] flex items-center justify-center text-[#F06464]">
                <HeartPulse className="h-4 w-4" />
              </div>
              <span className="text-base font-extrabold text-[#142B4A]">BloodCare</span>
              <span className="px-1.5 py-0.2 rounded text-[9px] font-bold text-[#0D9488] bg-teal-50 border border-teal-200 uppercase">Hospital</span>
            </div>
          </div>
          
          {/* Header Right Actions */}
          <div className="flex items-center space-x-3 sm:space-x-4 shrink-0">
            {/* STAT Emergency Quick Dispatch Link */}
            <Link 
              to="/hospital/emergency" 
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-50 text-[#F06464] border border-red-200 hover:bg-red-100 transition-colors text-xs font-bold shadow-xs"
            >
              <AlertCircle className="w-3.5 h-3.5 text-[#F06464]" />
              <span>STAT Emergency</span>
            </Link>

            <NotificationDropdown />

            <div className="h-6 w-px bg-[#E2E8F0] hidden sm:block"></div>

            {/* User Avatar Badge */}
            <div className="flex items-center gap-2.5">
              <div className="hidden sm:flex flex-col text-right">
                <span className="text-xs font-bold text-[#142B4A] leading-tight">
                  {user?.firstName ? `${user.firstName} ${user.lastName || ''}` : 'Hospital Staff'}
                </span>
                <span className="text-[10px] text-[#64748B] font-medium">Clinical Node</span>
              </div>
              <div className="w-9 h-9 rounded-xl bg-[#142B4A] text-white flex items-center justify-center font-bold text-xs shadow-xs">
                {user?.firstName?.charAt(0) || 'H'}
              </div>
            </div>
          </div>
        </header>

        {/* Scrollable Main Content Container */}
        <main className="flex-1 w-full pt-20 pb-24 md:pb-12 px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1600px] w-full">
            <div className="mb-6">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#142B4A] tracking-tight">
                {currentNav?.name || 'Dashboard'}
              </h1>
              <p className="text-sm font-medium text-[#64748B] mt-1">
                Hospital blood management and clinical requisitions
              </p>
            </div>
            <Outlet />
          </div>
        </main>
      </div>

      {/* Google Stitch Mobile Bottom Navigation Bar (Fixed bottom on small screens) */}
      <nav className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-xl border-t border-[#E2E8F0] shadow-[0_-2px_12px_rgba(20,43,74,0.06)] md:hidden">
        <div className="grid grid-cols-5 items-center h-16 px-1">
          {/* 1. Dashboard */}
          <Link 
            to="/hospital"
            className={`flex flex-col items-center justify-center h-full gap-0.5 transition-colors ${
              location.pathname === '/hospital' ? 'text-[#142B4A] font-bold' : 'text-[#64748B] hover:text-[#142B4A]'
            }`}
          >
            <LayoutDashboard className="h-5 w-5" />
            <span className="text-[10px]">Dashboard</span>
          </Link>

          {/* 2. Blood Requests */}
          <Link 
            to="/hospital/requests"
            className={`flex flex-col items-center justify-center h-full gap-0.5 transition-colors ${
              location.pathname === '/hospital/requests' ? 'text-[#142B4A] font-bold' : 'text-[#64748B] hover:text-[#142B4A]'
            }`}
          >
            <Activity className="h-5 w-5" />
            <span className="text-[10px]">Requests</span>
          </Link>

          {/* 3. STAT Urgent / Emergency */}
          <Link 
            to="/hospital/emergency"
            className="flex flex-col items-center justify-center h-full gap-0.5 transition-colors text-[#F06464]"
          >
            <div className="w-8 h-8 rounded-full bg-[#F06464] text-white flex items-center justify-center shadow-md">
              <AlertCircle className="h-4 w-4" />
            </div>
            <span className="text-[10px] font-bold text-[#F06464]">STAT</span>
          </Link>

          {/* 4. Patients */}
          <Link 
            to="/hospital/patients"
            className={`flex flex-col items-center justify-center h-full gap-0.5 transition-colors ${
              location.pathname === '/hospital/patients' ? 'text-[#142B4A] font-bold' : 'text-[#64748B] hover:text-[#142B4A]'
            }`}
          >
            <Users className="h-5 w-5" />
            <span className="text-[10px]">Patients</span>
          </Link>

          {/* 5. New Request */}
          <Link 
            to="/hospital/requests/create"
            className={`flex flex-col items-center justify-center h-full gap-0.5 transition-colors ${
              location.pathname === '/hospital/requests/create' ? 'text-[#142B4A] font-bold' : 'text-[#64748B] hover:text-[#142B4A]'
            }`}
          >
            <PlusSquare className="h-5 w-5" />
            <span className="text-[10px]">New Req</span>
          </Link>
        </div>
      </nav>
    </div>
  );
};

export default HospitalLayout;
