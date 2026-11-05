import React, { useState } from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import useAuthStore from '../store/authStore';
import { 
  Home, User, Droplet, Calendar, Award, FileText, LogOut, Activity, DollarSign, Menu, X, HeartPulse 
} from 'lucide-react';
import NotificationDropdown from '../components/notifications/NotificationDropdown';

const DonorLayout = () => {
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
    { name: 'Dashboard', icon: Home, path: '/donor', section: 'OVERVIEW' },
    { name: 'My Donations', icon: Droplet, path: '/donor/donations', section: 'MY DONATIONS' },
    { name: 'Appointments', icon: Calendar, path: '/donor/appointments', section: 'MY DONATIONS' },
    { name: 'Achievements', icon: Award, path: '/donor/achievements', section: 'MY IMPACT' },
    { name: 'Certificates', icon: FileText, path: '/donor/certificates', section: 'MY IMPACT' },
    { name: 'Fund Donation', icon: DollarSign, path: '/donor/fund-donation', section: 'SUPPORT' },
    { name: 'Blood Requests', icon: Activity, path: '/donor/requests', section: 'SUPPORT' },
    { name: 'My Profile', icon: User, path: '/donor/profile', section: 'ACCOUNT' }
  ];

  const currentNav = navItems.find(item => 
    item.path === location.pathname || (item.path !== '/donor' && location.pathname.startsWith(item.path))
  );

  const renderNavSection = (sectionName) => {
    const sectionItems = navItems.filter(item => item.section === sectionName);
    if (!sectionItems.length) return null;

    return (
      <div key={sectionName} className="mb-5">
        <div className="px-3.5 mb-2 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
          {sectionName}
        </div>
        <div className="space-y-1">
          {sectionItems.map((item) => {
            const isActive = location.pathname === item.path || (item.path !== '/donor' && location.pathname.startsWith(item.path));
            return (
              <Link
                key={item.name}
                to={item.path}
                onClick={() => setIsMobileOpen(false)}
                className={`group flex items-center px-3.5 py-2.5 rounded-xl transition-all duration-150 ${
                  isActive 
                    ? 'bg-[#0D9488] text-white shadow-sm font-bold' 
                    : 'text-slate-300 hover:bg-white/10 hover:text-white font-medium'
                }`}
              >
                <item.icon 
                  className={`h-5 w-5 mr-3 transition-colors shrink-0 ${
                    isActive ? 'text-white' : 'text-slate-400 group-hover:text-white'
                  }`} 
                  strokeWidth={isActive ? 2.5 : 2} 
                />
                <span className="text-sm tracking-tight">{item.name}</span>
              </Link>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-screen bg-[#F5F7FA] font-sans overflow-hidden text-[#172B4D]">
      {/* Mobile sidebar backdrop overlay */}
      {isMobileOpen && (
        <div 
          className="fixed inset-0 z-40 bg-[#142B4A]/60 backdrop-blur-sm lg:hidden transition-opacity"
          onClick={() => setIsMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Google Stitch Professional Donor Sidebar (Navy: #142B4A) */}
      <aside 
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-[#142B4A] text-slate-200 transform transition-transform duration-300 ease-out lg:static lg:translate-x-0 ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        } flex flex-col border-r border-[#142B4A] shadow-2xl lg:shadow-none shrink-0`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between px-6 h-20 border-b border-slate-700/60 bg-black/10">
          <Link to="/donor" className="flex items-center space-x-3 group">
            <div className="h-10 w-10 rounded-xl bg-[#F06464] flex items-center justify-center text-white shadow-md shadow-[#F06464]/20 group-hover:scale-105 transition-transform duration-150">
              <HeartPulse className="h-5 w-5" strokeWidth={2.5} />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center space-x-1.5">
                <span className="text-lg font-extrabold text-white tracking-tight">Blood<span className="text-[#0D9488]">Care</span></span>
                <span className="px-1.5 py-0.2 text-[9px] font-bold text-teal-300 bg-teal-950/60 border border-[#0D9488]/30 rounded uppercase tracking-wider">Nexus</span>
              </div>
              <span className="text-[11px] font-medium text-slate-400">Nexus Donor</span>
            </div>
          </Link>
          
          <button 
            onClick={() => setIsMobileOpen(false)} 
            className="lg:hidden text-slate-400 hover:text-white p-2 rounded-lg hover:bg-white/10 transition-colors focus:outline-none"
            aria-label="Close sidebar menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        
        {/* Donor Identity Bar */}
        <div className="px-6 py-5 border-b border-slate-700/60 bg-black/10">
          <div className="flex items-center space-x-3.5">
            <div className="h-10 w-10 rounded-xl bg-[#0D9488]/20 border border-[#0D9488]/40 flex items-center justify-center font-bold text-teal-300 text-sm shadow-sm shrink-0">
              {user?.firstName?.charAt(0)}{user?.lastName?.charAt(0)}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-white truncate">{user?.firstName} {user?.lastName}</p>
              <div className="flex items-center space-x-1.5 mt-0.5">
                <span className="inline-block w-2 h-2 rounded-full bg-[#0D9488]"></span>
                <p className="text-xs text-slate-300 font-medium truncate">Donor Account</p>
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Sections */}
        <nav className="flex-1 overflow-y-auto py-5 px-4 custom-scrollbar">
          {['OVERVIEW', 'MY DONATIONS', 'MY IMPACT', 'SUPPORT', 'ACCOUNT'].map(renderNavSection)}
        </nav>

        {/* Sidebar Footer / Sign Out */}
        <div className="p-4 border-t border-slate-700/60 bg-black/10">
          <button 
            onClick={handleLogout} 
            className="group flex items-center w-full px-3.5 py-2.5 text-slate-300 hover:bg-white/10 hover:text-white rounded-xl transition-all duration-150 cursor-pointer"
          >
            <LogOut className="h-5 w-5 mr-3 transition-colors text-slate-400 group-hover:text-[#F06464]" />
            <span className="font-bold text-sm">Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col h-screen min-w-0 overflow-hidden bg-[#F5F7FA]">
        {/* Top Header */}
        <header className="h-20 bg-white/90 backdrop-blur-md border-b border-[#E2E8F0] flex items-center justify-between px-4 sm:px-6 lg:px-8 z-10 shrink-0 sticky top-0">
          <div className="flex items-center flex-1 min-w-0">
            <button 
              onClick={() => setIsMobileOpen(true)}
              className="mr-4 lg:hidden text-[#172B4D] hover:text-[#0D9488] focus:outline-none p-2 rounded-xl border border-[#E2E8F0] bg-white shadow-sm transition-colors"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center">
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#142B4A] tracking-tight truncate">
                {currentNav?.name || 'Dashboard'}
              </h1>
            </div>
          </div>
          
          <div className="flex items-center space-x-4 ml-4 shrink-0">
            <NotificationDropdown />
            <div className="h-8 w-px bg-[#E2E8F0] hidden sm:block"></div>
            <Link 
              to="/donor/profile" 
              className="hidden sm:flex items-center space-x-3 cursor-pointer hover:bg-slate-100/70 p-1.5 rounded-xl transition-colors"
            >
              <div className="text-right">
                <p className="font-bold text-xs text-[#172B4D] leading-tight">{user?.firstName} {user?.lastName}</p>
                <p className="text-[11px] text-[#0D9488] font-semibold">Donor</p>
              </div>
              <div className="h-9 w-9 rounded-xl bg-[#0D9488]/10 border border-[#0D9488]/20 flex items-center justify-center font-bold text-[#0D9488] text-xs">
                {user?.firstName?.charAt(0)}{user?.lastName?.charAt(0)}
              </div>
            </Link>
          </div>
        </header>

        {/* Scrollable Main Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 custom-scrollbar">
          <div className="mx-auto max-w-[1400px] w-full pb-10">
            <Outlet />
          </div>
        </div>
      </main>
    </div>
  );
};

export default DonorLayout;
