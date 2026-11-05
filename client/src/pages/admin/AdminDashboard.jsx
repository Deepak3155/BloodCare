import React, { useEffect, useState } from 'react';
import { getDashboardSummary, getInventoryReport } from '../../features/reporting/services/reportingApi';
import { getMyBloodRequests } from '../../features/bloodRequests/services/bloodRequestApi';
import { Users, Activity, Package, Droplet, Heart, ShieldAlert, Banknote, Clock, ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react';
import { toast } from '../../components/ui/Toast';
import useAuthStore from '../../store/authStore';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import api from '../../services/api';

const AdminDashboard = () => {
  const [data, setData] = useState(null);
  const [inventory, setInventory] = useState([]);
  const [recentRequests, setRecentRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuthStore();
  const role = user?.role;

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [summaryRes, inventoryRes, requestsRes] = await Promise.all([
          getDashboardSummary(),
          getInventoryReport({}),
          getMyBloodRequests({ limit: 5 }).catch(() => ({ data: { data: { docs: [] } } }))
        ]);
        
        setData(summaryRes.data.data);
        setInventory(inventoryRes.data.data);
        
        // Extract recent requests depending on standard pagination format
        const reqData = requestsRes.data?.data?.docs || requestsRes.data?.data || [];
        setRecentRequests(Array.isArray(reqData) ? reqData.slice(0, 5) : []);
      } catch (err) {
        console.error(err);
        toast.error('Failed to load dashboard data');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-64 space-y-4">
        <div className="w-10 h-10 border-4 border-rose-200 border-t-rose-600 rounded-full animate-spin"></div>
        <p className="text-slate-500 font-medium animate-pulse">Loading executive metrics...</p>
      </div>
    );
  }

  const stats = data || {};

  // Aggregate inventory by blood group for chart
  const bloodGroupStats = inventory.reduce((acc, curr) => {
    const bg = curr.bloodGroup + (curr.rhFactor === 'POSITIVE' ? '+' : '-');
    if (!acc[bg]) acc[bg] = 0;
    acc[bg] += curr.count;
    return acc;
  }, {});

  const chartData = Object.keys(bloodGroupStats).map(bg => ({
    name: bg,
    units: bloodGroupStats[bg]
  })).sort((a, b) => b.units - a.units);

  const getStatusColor = (status) => {
    switch (status) {
      case 'PENDING': case 'SUBMITTED': return 'bg-amber-100 text-amber-700 border-amber-200';
      case 'APPROVED': case 'PROCESSING': return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'COMPLETED': case 'FULFILLED': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      case 'REJECTED': case 'CANCELLED': return 'bg-rose-100 text-rose-700 border-rose-200';
      default: return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const getPriorityColor = (priority) => {
    if (priority === 'EMERGENCY') return 'text-rose-600 bg-rose-50 border-rose-100';
    if (priority === 'URGENT') return 'text-orange-600 bg-orange-50 border-orange-100';
    return 'text-slate-600 bg-slate-50 border-slate-100';
  };

  return (
    <div className="space-y-6">
      
      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 hover:shadow-md transition-shadow relative overflow-hidden group">
          <div className="absolute -right-6 -top-6 text-rose-50 opacity-50 group-hover:scale-110 transition-transform duration-500">
            <Heart size={100} />
          </div>
          <div className="flex justify-between items-start relative z-10">
            <div>
              <p className="text-sm font-semibold text-slate-500 mb-1">Total Donations</p>
              <h3 className="text-3xl font-bold text-slate-800">{stats.donationsCompleted ?? 0}</h3>
            </div>
            <div className="p-3 bg-rose-50 text-rose-600 rounded-xl">
              <Heart className="w-6 h-6" />
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 hover:shadow-md transition-shadow relative overflow-hidden group">
          <div className="absolute -right-6 -top-6 text-emerald-50 opacity-50 group-hover:scale-110 transition-transform duration-500">
            <Package size={100} />
          </div>
          <div className="flex justify-between items-start relative z-10">
            <div>
              <p className="text-sm font-semibold text-slate-500 mb-1">Available Units</p>
              <h3 className="text-3xl font-bold text-slate-800">{stats.availableComponents ?? 0}</h3>
            </div>
            <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
              <Droplet className="w-6 h-6" />
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 hover:shadow-md transition-shadow relative overflow-hidden group">
          <div className="absolute -right-6 -top-6 text-amber-50 opacity-50 group-hover:scale-110 transition-transform duration-500">
            <Activity size={100} />
          </div>
          <div className="flex justify-between items-start relative z-10">
            <div>
              <p className="text-sm font-semibold text-slate-500 mb-1">Pending Requests</p>
              <h3 className="text-3xl font-bold text-slate-800">{stats.pendingRequests ?? 0}</h3>
            </div>
            <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
              <Clock className="w-6 h-6" />
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 hover:shadow-md transition-shadow relative overflow-hidden group">
          <div className="absolute -right-6 -top-6 text-blue-50 opacity-50 group-hover:scale-110 transition-transform duration-500">
            <Users size={100} />
          </div>
          <div className="flex justify-between items-start relative z-10">
            <div>
              <p className="text-sm font-semibold text-slate-500 mb-1">Active Donors</p>
              <h3 className="text-3xl font-bold text-slate-800">{stats.totalDonors ?? 0}</h3>
            </div>
            <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
              <Users className="w-6 h-6" />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Chart Section */}
        <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-slate-100 p-6 flex flex-col">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h3 className="text-lg font-bold text-slate-800">Inventory Distribution</h3>
              <p className="text-sm text-slate-500">Available blood units by group</p>
            </div>
          </div>
          <div className="flex-1 min-h-[300px]">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748B'}} />
                  <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748B'}} />
                  <Tooltip 
                    cursor={{fill: '#F1F5F9'}} 
                    contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}}
                  />
                  <Bar dataKey="units" radius={[6, 6, 0, 0]} maxBarSize={50}>
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.units < 10 ? '#F43F5E' : '#0EA5E9'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-slate-400">
                <Package className="w-12 h-12 mb-3 opacity-20" />
                <p>No inventory data available</p>
              </div>
            )}
          </div>
        </div>

        {/* Secondary Metrics / Actions */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
          <h3 className="text-lg font-bold text-slate-800 mb-6">Financial Overview</h3>
          
          <div className="p-5 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-700 text-white mb-6 relative overflow-hidden shadow-lg shadow-emerald-500/30">
            <div className="absolute right-0 top-0 opacity-10 transform translate-x-4 -translate-y-4">
              <Banknote size={120} />
            </div>
            <p className="text-emerald-50 font-medium text-sm mb-1">Total Revenue (INR)</p>
            <h4 className="text-4xl font-bold tracking-tight">?{stats.revenue && stats.revenue.length > 0 ? stats.revenue[0].total.toLocaleString() : '0'}</h4>
          </div>

          <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4 mt-8">Quick Actions</h3>
          <div className="space-y-3">
            <a href="/admin/reports" className="flex items-center justify-between p-4 rounded-xl border border-slate-100 hover:border-slate-200 hover:bg-slate-50 transition-all group">
              <div className="flex items-center">
                <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600 mr-3">
                  <Activity size={20} />
                </div>
                <span className="font-semibold text-slate-700">Detailed Analytics</span>
              </div>
              <ArrowRight size={18} className="text-slate-400 group-hover:text-blue-600 transition-colors" />
            </a>
            <a href="/admin/settings" className="flex items-center justify-between p-4 rounded-xl border border-slate-100 hover:border-slate-200 hover:bg-slate-50 transition-all group">
              <div className="flex items-center">
                <div className="w-10 h-10 rounded-lg bg-purple-50 flex items-center justify-center text-purple-600 mr-3">
                  <ShieldAlert size={20} />
                </div>
                <span className="font-semibold text-slate-700">System Config</span>
              </div>
              <ArrowRight size={18} className="text-slate-400 group-hover:text-purple-600 transition-colors" />
            </a>
          </div>
        </div>

      </div>

      {/* Recent Activity Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-white">
          <div>
            <h3 className="text-lg font-bold text-slate-800">Recent Blood Requests</h3>
            <p className="text-sm text-slate-500">Latest hospital requirements</p>
          </div>
          <a href="/admin/requests" className="text-sm font-semibold text-blue-600 hover:text-blue-700">View All</a>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50">
                <th className="py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">Hospital</th>
                <th className="py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">Blood Group</th>
                <th className="py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">Units</th>
                <th className="py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">Priority</th>
                <th className="py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">Status</th>
                <th className="py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentRequests.length > 0 ? (
                recentRequests.map((req) => (
                  <tr key={req._id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-4 px-6">
                      <div className="font-medium text-slate-800">{req.hospitalId?.name || 'Unknown Hospital'}</div>
                      <div className="text-xs text-slate-500">{req._id.slice(-6).toUpperCase()}</div>
                    </td>
                    <td className="py-4 px-6">
                      <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-md text-sm font-bold bg-rose-50 text-rose-700 border border-rose-100">
                        {req.bloodGroup} {req.rhFactor === 'POSITIVE' ? '+' : '-'}
                      </span>
                    </td>
                    <td className="py-4 px-6 font-medium text-slate-700">{req.quantity}</td>
                    <td className="py-4 px-6">
                      <span className={`inline-flex items-center px-2 py-1 rounded-md text-xs font-bold border ${getPriorityColor(req.priority)}`}>
                        {req.priority === 'EMERGENCY' && <AlertCircle size={12} className="mr-1" />}
                        {req.priority}
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${getStatusColor(req.status)}`}>
                        {req.status}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right text-sm text-slate-500">
                      {new Date(req.requestDate || req.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" className="py-8 text-center text-slate-500">
                    No recent requests found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
};

export default AdminDashboard;
