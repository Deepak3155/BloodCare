import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { getLabQueue } from '../../../features/laboratory/services/laboratoryApi';
import { Card, CardContent } from '../../../components/ui/Card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../components/ui/Table';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { 
  TestTube, FlaskConical, ArrowRight, Clock, ShieldAlert, 
  CheckCircle2, Search, RefreshCw, AlertCircle
} from 'lucide-react';
import { toast } from '../../../components/ui/Toast';

const LaboratoryDashboard = () => {
  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const loadQueue = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getLabQueue({ limit: 100 });
      setQueue(res.data.data.items || res.data.data || []);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load laboratory queue');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const counts = useMemo(() => {
    return {
      quarantined: queue.filter((q) => q.status === 'QUARANTINED').length,
      testing: queue.filter((q) => q.status === 'TESTING').length,
      available: queue.filter((q) => q.status === 'AVAILABLE').length,
    };
  }, [queue]);

  const filteredQueue = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return queue.filter((item) => {
      const din = (item.unitCode || item.din || item._id || '').toLowerCase();
      const matchesSearch = !q || din.includes(q);
      const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [queue, searchTerm, statusFilter]);

  const getStatusBadge = (status) => {
    switch (status) {
      case 'QUARANTINED':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            QUARANTINED
          </span>
        );
      case 'TESTING':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200">
            TESTING IN PROGRESS
          </span>
        );
      case 'AVAILABLE':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            AVAILABLE / RELEASED
          </span>
        );
      case 'REJECTED':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            DISCARDED / REJECTED
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-50 text-slate-700 border border-slate-200">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#142B4A] tracking-tight">Laboratory & Testing Queue</h1>
          <p className="text-sm text-slate-500 mt-1">
            Process quarantined units, execute infectious disease panels, and release verified blood
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={loadQueue}
            disabled={loading}
            className="rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Link to="/staff/laboratory/components">
            <Button
              variant="outline"
              size="sm"
              className="rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              <FlaskConical className="h-4 w-4 mr-2 text-[#0D9488]" />
              Component Separation
            </Button>
          </Link>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl shadow-xs border border-slate-200/80 flex items-center">
          <div className="w-10 h-10 bg-amber-50 text-amber-700 rounded-lg flex items-center justify-center mr-3 shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Awaiting Testing</p>
            <h3 className="text-xl font-bold text-[#142B4A] mt-0.5">{counts.quarantined}</h3>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl shadow-xs border border-slate-200/80 flex items-center">
          <div className="w-10 h-10 bg-sky-50 text-sky-700 rounded-lg flex items-center justify-center mr-3 shrink-0">
            <TestTube className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">In Testing</p>
            <h3 className="text-xl font-bold text-[#142B4A] mt-0.5">{counts.testing}</h3>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl shadow-xs border border-slate-200/80 flex items-center">
          <div className="w-10 h-10 bg-emerald-50 text-emerald-700 rounded-lg flex items-center justify-center mr-3 shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Verified Units</p>
            <h3 className="text-xl font-bold text-[#142B4A] mt-0.5">{counts.available}</h3>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search DIN or Unit Code..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
          />
        </div>

        <div className="flex items-center gap-1.5 w-full md:w-auto overflow-x-auto">
          {['ALL', 'QUARANTINED', 'TESTING', 'AVAILABLE'].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all shrink-0 ${
                statusFilter === s
                  ? 'bg-[#142B4A] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              {s === 'ALL' ? 'All Units' : s}
            </button>
          ))}
        </div>
      </div>

      {/* Table Card */}
      <Card className="border border-slate-200/80 shadow-xs overflow-hidden">
        <CardContent className="p-0">
          {loading ? (
            <div className="flex flex-col items-center justify-center h-64 space-y-3">
              <div className="w-8 h-8 border-3 border-[#0D9488]/20 border-t-[#0D9488] rounded-full animate-spin" />
              <p className="text-sm text-slate-500 font-medium">Loading laboratory queue...</p>
            </div>
          ) : filteredQueue.length === 0 ? (
            <div className="p-16">
              <EmptyState
                icon={TestTube}
                title="Laboratory Queue Empty"
                description={
                  searchTerm || statusFilter !== 'ALL'
                    ? 'No units match your search or filter. Clear the query to see all units.'
                    : 'There are no blood units pending laboratory testing, ABO verification, or release at this time.'
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="min-w-[800px]">
                <TableHeader>
                  <TableRow className="bg-slate-50/70 border-b border-slate-200/80">
                    <TableHead className="font-semibold text-slate-700">DIN (Unit Code)</TableHead>
                    <TableHead className="font-semibold text-slate-700">Collection Date & Time</TableHead>
                    <TableHead className="font-semibold text-slate-700">Volume</TableHead>
                    <TableHead className="font-semibold text-slate-700">Current Status</TableHead>
                    <TableHead className="font-semibold text-slate-700 text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredQueue.map((unit) => (
                    <TableRow key={unit._id} className="hover:bg-slate-50/50 border-b border-slate-100 transition-colors">
                      <TableCell>
                        <div className="flex items-center">
                          <TestTube className="w-4 h-4 text-slate-400 mr-2 shrink-0" />
                          <span className="font-mono font-bold text-slate-900 tracking-wider bg-slate-100 px-2 py-0.5 rounded text-xs">
                            {unit.unitCode || unit.din || unit._id.slice(-8).toUpperCase()}
                          </span>
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="flex items-center text-slate-700 text-sm">
                          <Clock className="w-4 h-4 mr-1.5 text-slate-400 shrink-0" />
                          {new Date(unit.collectionDate || unit.createdAt).toLocaleString([], {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })}
                        </div>
                      </TableCell>

                      <TableCell className="font-medium text-slate-700 text-sm">
                        {unit.volume ? `${unit.volume} ml` : '450 ml'}
                      </TableCell>

                      <TableCell>{getStatusBadge(unit.status)}</TableCell>

                      <TableCell className="text-right">
                        <Link to={`/staff/laboratory/${unit._id}`}>
                          <Button
                            size="sm"
                            className="rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white shadow-xs"
                          >
                            Process Unit <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                          </Button>
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default LaboratoryDashboard;
