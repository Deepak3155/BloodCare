import React, { useState, useEffect, useRef } from 'react';
import { Bell, Check } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '../../utils/cn';
import { getNotifications, getUnreadCount, markAsRead, markAllAsRead } from '../../features/notifications/services/notificationApi';
import useAuthStore from '../../store/authStore';

const NotificationDropdown = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef(null);
  const { user } = useAuthStore();
  const navigate = useNavigate();

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchUnreadCount = async () => {
    if (!user) return;
    try {
      const res = await getUnreadCount();
      setUnreadCount(res.data?.data?.count || 0);
    } catch (e) {
      console.error('Failed to fetch unread count', e);
    }
  };

  const fetchNotifications = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await getNotifications({ limit: 10, page: 1 });
      const items = res.data?.data?.items || [];
      setNotifications(items);
      setUnreadCount(items.filter(n => !n.isRead).length);
    } catch (e) {
      console.error('Failed to fetch notifications', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUnreadCount();
    const interval = setInterval(fetchUnreadCount, 60000);
    return () => clearInterval(interval);
  }, [user]);

  const toggleDropdown = () => {
    const newState = !isOpen;
    setIsOpen(newState);
    if (newState) {
      fetchNotifications();
    }
  };

  const handleMarkAsRead = async (id, e) => {
    e.stopPropagation();
    try {
      await markAsRead(id);
      setNotifications(prev => prev.map(n => n._id === id ? { ...n, isRead: true } : n));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error('Failed to mark as read', error);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await markAllAsRead();
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (error) {
      console.error('Failed to mark all as read', error);
    }
  };

  const handleNotificationClick = async (notification) => {
    if (!notification.isRead) {
      await handleMarkAsRead(notification._id, { stopPropagation: () => {} });
    }
    setIsOpen(false);
    
    // Navigate based on related entity
    if (notification.relatedEntityId) {
      if (notification.relatedEntityType === 'EmergencyRequest') {
        navigate(user.role === 'HOSPITAL' ? '/hospital/requests' : '/admin/requests');
      } else if (notification.relatedEntityType === 'BloodRequest') {
        navigate(user.role === 'HOSPITAL' ? '/hospital/requests' : '/staff/requests');
      } else if (notification.relatedEntityType === 'Donation') {
        navigate(user.role === 'DONOR' ? '/donor/donations' : '/admin/donors');
      }
    }
  };

  const formatTime = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = Math.floor((now - date) / 60000);
    if (diff < 1) return 'Just now';
    if (diff < 60) return `${diff}m ago`;
    if (diff < 1440) return `${Math.floor(diff / 60)}h ago`;
    return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={toggleDropdown}
        className="relative p-2.5 text-[#64748B] hover:text-[#172B4D] hover:bg-slate-100 focus:outline-none rounded-xl transition-colors cursor-pointer"
      >
        <span className="sr-only">View notifications</span>
        <Bell className="h-6 w-6" />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 block h-4 w-4 rounded-full bg-[#F06464] text-[10px] font-bold text-white flex items-center justify-center ring-2 ring-white shadow-sm shadow-[#F06464]/20">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-3 w-80 sm:w-96 origin-top-right rounded-2xl bg-white shadow-2xl border border-[#E2E8F0] ring-1 ring-black/5 focus:outline-none z-50 overflow-hidden transform animate-in slide-in-from-top-2 duration-200">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E8F0] bg-[#F5F7FA]">
            <h3 className="text-sm font-bold text-[#172B4D]">Notifications</h3>
            {unreadCount > 0 && (
              <button 
                onClick={handleMarkAllAsRead}
                className="text-xs font-bold text-[#0D9488] hover:text-[#0f766e] flex items-center bg-[#0D9488]/10 hover:bg-[#0D9488]/15 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
              >
                <Check className="h-3 w-3 mr-1 stroke-[3]" /> Mark all read
              </button>
            )}
          </div>
          
          <div className="max-h-96 overflow-y-auto custom-scrollbar">
            {loading ? (
              <div className="p-8 flex flex-col items-center justify-center text-sm text-[#64748B]">
                <div className="w-7 h-7 border-2 border-[#E2E8F0] border-t-[#0D9488] rounded-full animate-spin mb-2"></div>
                Loading notifications...
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-10 text-center flex flex-col items-center">
                <div className="w-12 h-12 bg-[#F5F7FA] border border-[#E2E8F0] rounded-2xl flex items-center justify-center mb-3 text-[#64748B]">
                  <Bell className="h-6 w-6 text-[#64748B]/60" />
                </div>
                <p className="text-sm font-semibold text-[#64748B]">No notifications right now</p>
              </div>
            ) : (
              <ul className="divide-y divide-[#E2E8F0]">
                {notifications.map((notification) => (
                  <li 
                    key={notification._id} 
                    className={cn(
                      "p-5 hover:bg-[#F5F7FA]/80 cursor-pointer transition-colors relative group",
                      !notification.isRead ? "bg-[#0D9488]/5" : ""
                    )}
                    onClick={() => handleNotificationClick(notification)}
                  >
                    {!notification.isRead && (
                      <span className="absolute left-0 top-0 bottom-0 w-1 bg-[#0D9488]"></span>
                    )}
                    <div className="flex justify-between items-start">
                      <div className="flex-1 pr-4">
                        <p className={cn("text-sm font-bold leading-tight mb-1", !notification.isRead ? "text-[#172B4D]" : "text-[#64748B]")}>
                          {notification.title}
                        </p>
                        <p className="text-xs text-[#64748B] line-clamp-2 leading-relaxed">
                          {notification.message}
                        </p>
                        <p className="mt-2 text-[10px] font-bold uppercase tracking-wider text-[#64748B]/70">
                          {formatTime(notification.createdAt)}
                        </p>
                      </div>
                      {!notification.isRead && (
                        <button 
                          onClick={(e) => handleMarkAsRead(notification._id, e)}
                          className="opacity-0 group-hover:opacity-100 text-[#64748B] hover:text-[#0D9488] p-1.5 rounded-lg hover:bg-white shadow-sm border border-[#E2E8F0] transition-all shrink-0 cursor-pointer"
                          title="Mark as read"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="border-t border-[#E2E8F0] p-3 text-center bg-[#F5F7FA]">
            <button 
              onClick={() => {
                setIsOpen(false);
                navigate(user?.role === 'DONOR' ? '/donor/notifications' : (user?.role === 'HOSPITAL' ? '/hospital/requests' : '/admin'));
              }}
              className="text-xs font-bold text-[#64748B] hover:text-[#172B4D] tracking-wide cursor-pointer transition-colors"
            >
              View All Notifications
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationDropdown;
