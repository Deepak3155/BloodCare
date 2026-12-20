import React, { useState } from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import useAuthStore from '../store/authStore';
import { 
  LayoutDashboard, Users, Building, Activity, Shield, TestTube, 
  Thermometer, LogOut, FileText, Settings, Menu, X, Package,
  HeartPulse, MapPin
} from 'lucide-react';
import NotificationDropdown from '../components/notifications/NotificationDropdown';

const AdminLayout = () => {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  const handleLogout = async () => {
    setIsMobileOpen(false);
    await logout();
    navigate('/login');
  };

  const role = user?.role;
  const isStaff = role === 'STAFF';

  const getNavItems = () => {
    if (role === 'SUPER_ADMIN') {
      return [
        { name: 'Dashboard', icon: LayoutDashboard, path: '/admin' },
        { name: 'Blood Banks', icon: Building, path: '/admin/blood-banks' },
        { name: 'Branches', icon: Building, path: '/admin/branches' },
        { name: 'Hospitals', icon: Building, path: '/admin/hospitals' },
        { name: 'Network Map', icon: MapPin, path: '/network-map' },
        { name: 'Staff', icon: Shield, path: '/admin/staff' },
        { name: 'Donors', icon: Users, path: '/admin/donors' },
        { name: 'Inventory', icon: Package, path: '/admin/inventory' },
        { name: 'Blood Requests', icon: Activity, path: '/admin/requests' },
        { name: 'Reports', icon: FileText, path: '/admin/reports' },
        { name: 'Settings', icon: Settings, path: '/admin/settings' },
      ];
    }
    if (role === 'BLOOD_BANK_ADMIN') {
      return [
        { name: 'Dashboard', icon: LayoutDashboard, path: '/admin' },
        { name: 'Branches', icon: Building, path: '/admin/branches' },
        { name: 'Staff', icon: Shield, path: '/admin/staff' },
        { name: 'Donors', icon: Users, path: '/admin/donors' },
        { name: 'Inventory', icon: Package, path: '/admin/inventory' },
        { name: 'Reports', icon: FileText, path: '/admin/reports' },
        { name: 'Settings', icon: Settings, path: '/admin/settings' },
      ];
    }
    if (role === 'STAFF') {
      return [
        { name: 'Dashboard', icon: LayoutDashboard, path: '/staff' },
        { name: 'Appointments', icon: Users, path: '/staff/appointments' },
        { name: 'Collection', icon: Activity, path: '/staff/donations/collection' },
        { name: 'Laboratory', icon: TestTube, path: '/staff/laboratory' },
        { name: 'Component Separation', icon: Thermometer, path: '/staff/laboratory/components' },
        { name: 'Inventory', icon: Package, path: '/staff/inventory' },
        { name: 'Requests & Issues', icon: FileText, path: '/staff/requests' },
      ];
    }
    return [];
  };

  const navItems = getNavItems();
  const currentNav = navItems.find(item => 
    item.path === location.pathname || (item.path !== '/admin' && item.path !== '/staff' && location.pathname.startsWith(item.path))
  );

  const getRoleBadge = () => {
    if (role === 'SUPER_ADMIN') return 'SUPER ADMIN CONSOLE';
    if (role === 'BLOOD_BANK_ADMIN') return 'BLOOD BANK ADMIN';
    if (role === 'STAFF') return 'STAFF CLINICAL PORTAL';
    return 'PORTAL';
  };

  const userInitials = `${user?.firstName?.charAt(0) || ''}${user?.lastName?.charAt(0) || ''}`.toUpperCase() || 'U';
  const roleDisplay = role ? role.replace(/_/g, ' ') : 'User';

  return (
    <div className="min-h-screen bg-[#F5F7FA] font-sans text-[#172B4D] flex flex-col">
      {/* Mobile Sidebar Overlay Backdrop */}
      {isMobileOpen && (
        <div 
          className="fixed inset-0 z-50 bg-[#142B4A]/60 backdrop-blur-sm lg:hidden transition-opacity"
          onClick={() => setIsMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Google Stitch Sidebar: Fixed 72 / 288px on Desktop */}
      <aside 
        className={`fixed inset-y-0 left-0 z-50 w-72 transform transition-transform duration-300 ease-out lg:translate-x-0 ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        } flex flex-col shrink-0 ${
          isStaff 
            ? 'bg-[#142B4A] text-slate-200 border-r border-[#142B4A] shadow-2xl lg:shadow-none' 
            : 'bg-white text-[#172B4D] border-r border-[#E2E8F0] shadow-[0_1px_8px_rgba(20,43,74,0.04)]'
        }`}
      >
        {/* Brand Header */}
        <div className={`flex items-center justify-between px-6 h-20 border-b shrink-0 ${
          isStaff 
            ? 'border-slate-700/60 bg-black/10' 
            : 'border-[#E2E8F0] bg-white'
        }`}>
          <Link to={isStaff ? '/staff' : '/admin'} className="flex items-center space-x-3 group">
            <div className={`h-10 w-10 rounded-xl flex items-center justify-center shadow-md transition-transform duration-150 group-hover:scale-105 shrink-0 ${
              isStaff 
                ? 'bg-[#F06464] text-white shadow-[#F06464]/20' 
                : 'bg-[#142B4A] text-[#F06464]'
            }`}>
              <HeartPulse className="h-5 w-5" strokeWidth={2.5} />
            </div>
            <div className="flex flex-col">
              <span className={`text-lg font-extrabold tracking-tight ${isStaff ? 'text-white' : 'text-[#142B4A]'}`}>
                Blood<span className="text-[#0D9488]">Care</span>
              </span>
              <div className="flex items-center mt-0.5">
                <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                  isStaff 
                    ? 'bg-[#0B1C30] text-[#0D9488] border border-[#0D9488]/30' 
                    : 'bg-[#EFF4FF] text-[#142B4A] border border-[#D5E3FF]'
                }`}>
                  {getRoleBadge()}
                </span>
              </div>
            </div>
          </Link>

          <button 
            onClick={() => setIsMobileOpen(false)} 
            className={`lg:hidden p-2 rounded-lg transition-colors focus:outline-none ${
              isStaff ? 'text-slate-400 hover:text-white hover:bg-white/10' : 'text-[#64748B] hover:text-[#172B4D] hover:bg-slate-100'
            }`}
            aria-label="Close sidebar menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* User Identity Card */}
        <div className={`px-6 py-4 border-b shrink-0 ${
          isStaff 
            ? 'border-slate-700/60 bg-black/10' 
            : 'border-[#E2E8F0] bg-[#F5F7FA]/70'
        }`}>
          <div className="flex items-center space-x-3.5">
            <div className={`h-10 w-10 rounded-xl flex items-center justify-center font-bold text-sm shadow-sm shrink-0 ${
              isStaff 
                ? 'bg-[#0D9488]/20 border border-[#0D9488]/40 text-teal-300' 
                : 'bg-[#142B4A] text-white'
            }`}>
              {userInitials}
            </div>
            <div className="flex-1 min-w-0">
              <p className={`text-sm font-bold truncate ${isStaff ? 'text-white' : 'text-[#172B4D]'}`}>
                {user?.firstName} {user?.lastName}
              </p>
              <div className="flex items-center space-x-1.5 mt-0.5">
                <span className={`inline-block w-2 h-2 rounded-full shrink-0 ${isStaff ? 'bg-[#0D9488]' : 'bg-[#142B4A]'}`}></span>
                <p className={`text-xs font-medium capitalize truncate ${isStaff ? 'text-slate-300' : 'text-[#64748B]'}`}>
                  {roleDisplay.toLowerCase()}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1 custom-scrollbar">
          <div className={`px-3 mb-2 text-[11px] font-bold uppercase tracking-wider ${
            isStaff ? 'text-slate-400' : 'text-[#64748B]'
          }`}>
            Navigation
          </div>
          {navItems.map((item) => {
            const isActive = location.pathname === item.path || (
              item.path !== '/admin' && 
              item.path !== '/staff' && 
              location.pathname.startsWith(item.path)
            );

            let activeClass = '';
            let inactiveClass = '';

            if (isStaff) {
              activeClass = 'bg-[#0D9488] text-white shadow-sm font-bold';
              inactiveClass = 'text-slate-300 hover:bg-white/10 hover:text-white font-medium';
            } else {
              activeClass = 'bg-[#142B4A] text-white shadow-sm font-bold';
              inactiveClass = 'text-[#64748B] hover:bg-[#EFF4FF] hover:text-[#172B4D] font-medium';
            }

            return (
              <Link
                key={item.name}
                to={item.path}
                onClick={() => setIsMobileOpen(false)}
                className={`group flex items-center px-3.5 py-2.5 rounded-xl transition-all duration-150 ${
                  isActive ? activeClass : inactiveClass
                }`}
              >
                <item.icon 
                  className={`h-5 w-5 mr-3 transition-colors shrink-0 ${
                    isActive 
                      ? 'text-white' 
                      : (isStaff ? 'text-slate-400 group-hover:text-white' : 'text-[#64748B] group-hover:text-[#142B4A]')
                  }`} 
                  strokeWidth={isActive ? 2.5 : 2} 
                />
                <span className="text-sm tracking-tight">{item.name}</span>
              </Link>
            );
          })}
        </nav>

        {/* Sidebar Footer / Role Indicator & Sign Out */}
        <div className={`p-4 border-t shrink-0 ${
          isStaff 
            ? 'border-slate-700/60 bg-black/10' 
            : 'border-[#E2E8F0] bg-white'
        }`}>
          <div className={`px-3 py-2 rounded-lg flex items-center justify-between mb-2 ${
            isStaff ? 'bg-black/20 text-slate-300' : 'bg-[#F5F7FA] text-[#64748B]'
          }`}>
            <span className="text-[10px] font-bold uppercase tracking-wider">
              {isStaff ? 'STAFF PORTAL' : 'ADMIN PORTAL'}
            </span>
            <span className="w-2 h-2 rounded-full bg-[#0D9488]"></span>
          </div>

          <button 
            onClick={handleLogout} 
            className={`group flex items-center w-full px-3.5 py-2.5 rounded-xl transition-all duration-150 cursor-pointer ${
              isStaff 
                ? 'text-slate-300 hover:bg-white/10 hover:text-[#F06464]' 
                : 'text-[#64748B] hover:bg-rose-50 hover:text-[#F06464]'
            }`}
          >
            <LogOut className="h-5 w-5 mr-3 transition-colors text-slate-400 group-hover:text-[#F06464] shrink-0" />
            <span className="font-bold text-sm">Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="lg:pl-72 flex flex-col flex-1 min-w-0 min-h-screen bg-[#F5F7FA]">
        {/* Top Header */}
        <header className="h-16 lg:h-20 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0] flex items-center justify-between px-4 sm:px-6 lg:px-8 sticky top-0 z-40 shrink-0">
          <div className="flex items-center">
            <button 
              onClick={() => setIsMobileOpen(true)}
              className="mr-3 lg:hidden text-[#64748B] hover:text-[#172B4D] focus:outline-none p-2 -ml-2 rounded-lg hover:bg-slate-100 transition-colors"
              aria-label="Open mobile navigation drawer"
            >
              <Menu className="h-6 w-6" />
            </button>
          </div>
          
          <div className="flex items-center space-x-3 sm:space-x-4 ml-auto">
            {/* Role Indicator Pill */}
            <div className="hidden sm:flex items-center space-x-2 px-3 py-1 rounded-full bg-[#F5F7FA] border border-[#E2E8F0] text-xs font-medium text-[#64748B]">
              <span className="w-2 h-2 rounded-full bg-[#0D9488]"></span>
              <span className="text-[11px] font-semibold uppercase tracking-wider">{isStaff ? 'STAFF PORTAL' : 'ADMIN PORTAL'}</span>
            </div>

            <NotificationDropdown />
            
            <div className="h-8 w-px bg-[#E2E8F0] hidden sm:block"></div>
            
            <div className="flex items-center space-x-2.5">
              <div className={`h-9 w-9 rounded-xl flex items-center justify-center font-bold text-xs shadow-sm shrink-0 ${
                isStaff ? 'bg-[#142B4A] text-teal-300' : 'bg-[#142B4A] text-white'
              }`}>
                {userInitials}
              </div>
              <div className="hidden sm:flex flex-col text-left">
                <span className="text-xs font-bold text-[#172B4D] truncate max-w-[120px]">
                  {user?.firstName} {user?.lastName}
                </span>
                <span className="text-[10px] text-[#64748B] font-medium capitalize truncate">
                  {roleDisplay.toLowerCase()}
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* Main Content Workspace */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 custom-scrollbar">
          <div className="mx-auto max-w-[1600px] w-full">
            <div className="mb-6 lg:mb-8">
              <h1 className="text-2xl font-bold text-[#172B4D] tracking-tight">
                {currentNav?.name || 'Dashboard'}
              </h1>
              <p className="text-[#64748B] text-sm mt-1">
                {isStaff 
                  ? 'Clinical operations, donor intake, and laboratory workflows' 
                  : 'Manage, monitor, and configure institutional platform operations'
                }
              </p>
            </div>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
