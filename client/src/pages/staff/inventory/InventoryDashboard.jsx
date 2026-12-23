import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { getInventoryAvailability, getInventoryList } from '../../../features/inventory/services/inventoryApi';
import api from '../../../services/api';
import MlInsightsCard from '../../../components/MlInsightsCard';
import { Card, CardContent } from '../../../components/ui/Card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../components/ui/Table';
import { EmptyState } from '../../../components/ui/EmptyState';
import { 
  Package, Droplet, FlaskConical, Search, RefreshCw, 
  CheckCircle2, Lock, ShieldAlert, AlertTriangle, Clock
} from 'lucide-react';
import { toast } from '../../../components/ui/Toast';
import { Button } from '../../../components/ui/Button';

const BLOOD_GROUPS = ['ALL', 'A_POSITIVE', 'A_NEGATIVE', 'B_POSITIVE', 'B_NEGATIVE', 'AB_POSITIVE', 'AB_NEGATIVE', 'O_POSITIVE', 'O_NEGATIVE'];
const COMPONENT_TYPES = ['ALL', 'WHOLE_BLOOD', 'RED_BLOOD_CELLS', 'PLASMA', 'PLATELETS'];

const ML_COMPONENT_MAP = {
  ALL: 'PRBC',
  RED_BLOOD_CELLS: 'PRBC',
  PLASMA: 'FFP',
  PLATELETS: 'Platelets',
  WHOLE_BLOOD: 'Whole Blood',
};

const formatBloodGroup = (bg, rh) => {
  if (!bg) return 'Unknown';
  const displayRh = rh === 'POSITIVE' || bg.includes('POSITIVE') ? '+' : '-';
  const group = bg.replace(/_POSITIVE|_NEGATIVE/g, '');
  return `${group}${displayRh}`;
};

const InventoryDashboard = () => {
  const [activeTab, setActiveTab] = useState('summary'); // 'summary' | 'detailed'
  const [availability, setAvailability] = useState({
    units: [],
    components: [],
    statusBreakdown: { AVAILABLE: 0, RESERVED: 0, QUARANTINED: 0, EXPIRED: 0 },
    lastUpdated: null,
  });
  const [detailedItems, setDetailedItems] = useState([]);
  const [detailedTotal, setDetailedTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [bloodGroupFilter, setBloodGroupFilter] = useState('ALL');
  const [componentTypeFilter, setComponentTypeFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [availRes, listRes] = await Promise.all([
        getInventoryAvailability(),
        getInventoryList({ limit: 50 }),
      ]);
      setAvailability(availRes.data.data || { units: [], components: [], statusBreakdown: {} });
      setDetailedItems(listRes.data.data?.items || []);
      setDetailedTotal(listRes.data.data?.total || 0);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load blood inventory data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const statusBreakdown = availability.statusBreakdown || {
    AVAILABLE: 0,
    RESERVED: 0,
    QUARANTINED: 0,
    EXPIRED: 0,
  };

  const filteredWholeBlood = useMemo(() => {
    return (availability.units || []).filter((u) => {
      const bg = u._id?.bloodGroup;
      const rh = u._id?.rhFactor;
      const formatted = formatBloodGroup(bg, rh);
      if (bloodGroupFilter !== 'ALL') {
        const matchesGroup = bg === bloodGroupFilter || `${bg}_${rh}` === bloodGroupFilter;
        if (!matchesGroup) return false;
      }
      if (searchTerm) {
        return formatted.toLowerCase().includes(searchTerm.trim().toLowerCase());
      }
      return true;
    });
  }, [availability.units, bloodGroupFilter, searchTerm]);

  const filteredComponents = useMemo(() => {
    return (availability.components || []).filter((c) => {
      const bg = c._id?.bloodGroup;
      const rh = c._id?.rhFactor;
      const compType = c._id?.componentType;
      const formatted = formatBloodGroup(bg, rh);

      if (bloodGroupFilter !== 'ALL') {
        const matchesGroup = bg === bloodGroupFilter || `${bg}_${rh}` === bloodGroupFilter;
        if (!matchesGroup) return false;
      }
      if (componentTypeFilter !== 'ALL') {
        if (compType !== componentTypeFilter) return false;
      }
      if (searchTerm) {
        const term = searchTerm.trim().toLowerCase();
        return (
          formatted.toLowerCase().includes(term) ||
          (compType || '').toLowerCase().includes(term)
        );
      }
      return true;
    });
  }, [availability.components, bloodGroupFilter, componentTypeFilter, searchTerm]);

  const filteredDetailedItems = useMemo(() => {
    return detailedItems.filter((item) => {
      const code = (item.componentCode || '').toLowerCase();
      const bg = item.bloodGroup || '';
      const rh = item.rhFactor || '';
      const formatted = formatBloodGroup(bg, rh).toLowerCase();
      const comp = (item.componentType || '').toLowerCase();
      const query = searchTerm.trim().toLowerCase();

      if (bloodGroupFilter !== 'ALL') {
        if (bg !== bloodGroupFilter && `${bg}_${rh}` !== bloodGroupFilter) return false;
      }
      if (componentTypeFilter !== 'ALL') {
        if (item.componentType !== componentTypeFilter) return false;
      }
      if (query) {
        return code.includes(query) || formatted.includes(query) || comp.includes(query);
      }
      return true;
    });
  }, [detailedItems, bloodGroupFilter, componentTypeFilter, searchTerm]);

  const totalAvailableUnits =
    (availability.units || []).reduce((acc, u) => acc + (u.count || 0), 0) +
    (availability.components || []).reduce((acc, c) => acc + (c.count || 0), 0);

  // Derive real-time ML demand forecast context from active filters & live stock
  const mlContext = useMemo(() => {
    const targetGroupKey = bloodGroupFilter !== 'ALL' ? bloodGroupFilter : 'O_POSITIVE';
    const matchesTargetGroup = (entry) => {
      const bg = entry?._id?.bloodGroup;
      const rh = entry?._id?.rhFactor;
      return bg === targetGroupKey || `${bg}_${rh}` === targetGroupKey;
    };

    const wholeBloodCount =
      componentTypeFilter === 'ALL' || componentTypeFilter === 'WHOLE_BLOOD'
        ? (availability.units || [])
            .filter(matchesTargetGroup)
            .reduce((acc, u) => acc + (u.count || 0), 0)
        : 0;

    const componentCount = (availability.components || [])
      .filter((c) => {
        if (!matchesTargetGroup(c)) return false;
        if (componentTypeFilter === 'ALL') return true;
        return c._id?.componentType === componentTypeFilter;
      })
      .reduce((acc, c) => acc + (c.count || 0), 0);

    const now = new Date();
    return {
      blood_group: formatBloodGroup(targetGroupKey),
      blood_component: ML_COMPONENT_MAP[componentTypeFilter] || 'PRBC',
      available_units: wholeBloodCount + componentCount,
      expiry_units: statusBreakdown.EXPIRED || 0,
      month: now.toLocaleString('en-US', { month: 'long' }),
      dayofweek: (now.getDay() + 6) % 7,
    };
  }, [
    availability.units,
    availability.components,
    bloodGroupFilter,
    componentTypeFilter,
    statusBreakdown.EXPIRED,
  ]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#142B4A] tracking-tight">Blood Bank Inventory</h1>
          <p className="text-sm text-slate-500 mt-1">
            Real-time stock of tested and verified whole blood units and separated components
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={loadData}
            disabled={loading}
            className="rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Top Status Breakdown KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs flex items-center">
          <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center mr-3 shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Available for Issue</p>
            <p className="text-xl font-bold text-[#142B4A] mt-0.5">
              {statusBreakdown.AVAILABLE || totalAvailableUnits}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs flex items-center">
          <div className="w-10 h-10 rounded-lg bg-sky-50 text-sky-700 flex items-center justify-center mr-3 shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Reserved Units</p>
            <p className="text-xl font-bold text-[#142B4A] mt-0.5">{statusBreakdown.RESERVED || 0}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs flex items-center">
          <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center mr-3 shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Quarantined / Testing</p>
            <p className="text-xl font-bold text-[#142B4A] mt-0.5">{statusBreakdown.QUARANTINED || 0}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs flex items-center">
          <div className="w-10 h-10 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center mr-3 shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Expired / Discarded</p>
            <p className="text-xl font-bold text-[#142B4A] mt-0.5">{statusBreakdown.EXPIRED || 0}</p>
          </div>
        </div>
      </div>

      {/* Filter and View Toggle Bar */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        {/* View mode toggle */}
        <div className="flex items-center gap-1.5 w-full md:w-auto">
          <button
            type="button"
            onClick={() => setActiveTab('summary')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'summary'
                ? 'bg-[#142B4A] text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
            }`}
          >
            Aggregated Stock Overview
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('detailed')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'detailed'
                ? 'bg-[#142B4A] text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
            }`}
          >
            Component Units List ({detailedTotal})
          </button>
        </div>

        {/* Filter controls */}
        <div className="flex items-center gap-2 w-full md:w-auto flex-wrap">
          <div className="relative flex-1 md:w-48">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search group, DIN..."
              className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
            />
          </div>

          <select
            value={bloodGroupFilter}
            onChange={(e) => setBloodGroupFilter(e.target.value)}
            className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
          >
            <option value="ALL">All Blood Groups</option>
            {BLOOD_GROUPS.filter((g) => g !== 'ALL').map((g) => (
              <option key={g} value={g}>{g.replace(/_/g, ' ')}</option>
            ))}
          </select>

          <select
            value={componentTypeFilter}
            onChange={(e) => setComponentTypeFilter(e.target.value)}
            className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
          >
            <option value="ALL">All Components</option>
            {COMPONENT_TYPES.filter((c) => c !== 'ALL').map((c) => (
              <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Main View Area */}
      {loading ? (
        <div className="flex flex-col items-center justify-center h-64 space-y-3">
          <div className="w-8 h-8 border-3 border-[#0D9488]/20 border-t-[#0D9488] rounded-full animate-spin" />
          <p className="text-sm text-slate-500 font-medium">Loading inventory balance...</p>
        </div>
      ) : activeTab === 'summary' ? (
        /* Summary Grid */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Whole Blood Section */}
          <div className="bg-white rounded-xl shadow-xs border border-slate-200/80 overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center">
                <div className="p-2 bg-rose-50 text-rose-600 rounded-lg mr-3">
                  <Droplet className="w-4 h-4 fill-rose-500" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-[#142B4A]">Whole Blood Units</h2>
                  <p className="text-xs text-slate-500">Unseparated blood units ready for transfusion</p>
                </div>
              </div>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                {filteredWholeBlood.reduce((acc, u) => acc + (u.count || 0), 0)} units
              </span>
            </div>

            <div className="p-5 flex-1">
              {filteredWholeBlood.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-slate-400 border border-dashed border-slate-200 rounded-lg">
                  <Droplet className="w-7 h-7 mb-2 opacity-30 text-rose-500" />
                  <p className="text-xs font-medium">No whole blood units available in this category</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {filteredWholeBlood.map((u, i) => {
                    const bg = u._id?.bloodGroup;
                    const rh = u._id?.rhFactor;
                    const label = formatBloodGroup(bg, rh);
                    return (
                      <div
                        key={i}
                        className="bg-slate-50/60 p-3.5 rounded-xl border border-slate-200/80 flex items-center justify-between hover:border-slate-300 transition-all"
                      >
                        <div className="flex items-center">
                          <span className="w-9 h-9 rounded-lg bg-rose-100 text-rose-900 font-bold text-sm flex items-center justify-center mr-2.5">
                            {label}
                          </span>
                          <span className="text-xs text-slate-500 font-medium">Whole Blood</span>
                        </div>
                        <div className="text-right">
                          <span className="text-lg font-bold text-[#142B4A]">{u.count}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Separated Components Section */}
          <div className="bg-white rounded-xl shadow-xs border border-slate-200/80 overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center">
                <div className="p-2 bg-teal-50 text-[#0D9488] rounded-lg mr-3">
                  <FlaskConical className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-[#142B4A]">Fractionated Components</h2>
                  <p className="text-xs text-slate-500">PRBC, Fresh Frozen Plasma, and Platelets</p>
                </div>
              </div>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                {filteredComponents.reduce((acc, c) => acc + (c.count || 0), 0)} units
              </span>
            </div>

            <div className="p-5 flex-1">
              {filteredComponents.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-slate-400 border border-dashed border-slate-200 rounded-lg">
                  <FlaskConical className="w-7 h-7 mb-2 opacity-30 text-[#0D9488]" />
                  <p className="text-xs font-medium">No fractionated components available in this category</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredComponents.map((c, i) => {
                    const bg = c._id?.bloodGroup;
                    const rh = c._id?.rhFactor;
                    const label = formatBloodGroup(bg, rh);
                    const compType = (c._id?.componentType || 'COMPONENT').replace(/_/g, ' ');

                    return (
                      <div
                        key={i}
                        className="bg-slate-50/60 p-3.5 rounded-xl border border-slate-200/80 flex items-center justify-between hover:border-slate-300 transition-all"
                      >
                        <div className="flex items-center">
                          <span className="w-9 h-9 rounded-lg bg-teal-100 text-teal-900 font-bold text-sm flex items-center justify-center mr-2.5">
                            {label}
                          </span>
                          <div>
                            <p className="text-xs font-bold text-slate-800">{compType}</p>
                            <p className="text-[11px] text-slate-400">Tested & Cleared</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-lg font-bold text-[#142B4A]">{c.count}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Detailed Units Table */
        <Card className="border border-slate-200/80 shadow-xs overflow-hidden">
          <CardContent className="p-0">
            {filteredDetailedItems.length === 0 ? (
              <div className="p-16">
                <EmptyState
                  icon={Package}
                  title="No component units found"
                  description="No individual component units match your search and filter criteria."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table className="min-w-[800px]">
                  <TableHeader>
                    <TableRow className="bg-slate-50/70 border-b border-slate-200/80">
                      <TableHead className="font-semibold text-slate-700">Component DIN</TableHead>
                      <TableHead className="font-semibold text-slate-700">Blood Group</TableHead>
                      <TableHead className="font-semibold text-slate-700">Component Type</TableHead>
                      <TableHead className="font-semibold text-slate-700">Volume</TableHead>
                      <TableHead className="font-semibold text-slate-700">Expiry Date</TableHead>
                      <TableHead className="font-semibold text-slate-700">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredDetailedItems.map((item) => {
                      const bg = formatBloodGroup(item.bloodGroup, item.rhFactor);
                      return (
                        <TableRow key={item._id} className="hover:bg-slate-50/50 border-b border-slate-100 transition-colors">
                          <TableCell className="font-mono text-xs font-bold text-[#142B4A]">
                            {item.componentCode || item._id.slice(-8).toUpperCase()}
                          </TableCell>

                          <TableCell>
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                              <Droplet className="w-3 h-3 mr-1 fill-rose-500 text-rose-500" />
                              {bg}
                            </span>
                          </TableCell>

                          <TableCell>
                            <span className="text-xs font-semibold text-slate-800">
                              {(item.componentType || '').replace(/_/g, ' ')}
                            </span>
                          </TableCell>

                          <TableCell className="text-xs text-slate-600 font-medium">
                            {item.volume ? `${item.volume} ${item.volumeUnit || 'ml'}` : '250 ml'}
                          </TableCell>

                          <TableCell className="text-xs text-slate-600 font-medium">
                            <div className="flex items-center">
                              <Clock className="w-3.5 h-3.5 mr-1 text-slate-400" />
                              {item.expiryDate ? new Date(item.expiryDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'N/A'}
                            </div>
                          </TableCell>

                          <TableCell>
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                              item.status === 'AVAILABLE'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : item.status === 'RESERVED'
                                ? 'bg-sky-50 text-sky-700 border border-sky-200'
                                : 'bg-slate-100 text-slate-700 border border-slate-200'
                            }`}>
                              {item.status || 'AVAILABLE'}
                            </span>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Additive Real-Time ML Demand Forecast (Synced with Stock & Filters) */}
      <div data-testid="inventory-ml-insights">
        <MlInsightsCard
          apiClient={api}
          title="Inventory Demand Forecast"
          showModelTelemetry={false}
          context={mlContext}
        />
      </div>
    </div>
  );
};

export default InventoryDashboard;