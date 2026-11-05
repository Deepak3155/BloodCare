import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { getMyBloodRequests } from '../../../features/bloodRequests/services/bloodRequestApi';
import { Card, CardContent } from '../../../components/ui/Card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../components/ui/Table';
import { Button } from '../../../components/ui/Button';
import { LoadingSpinner } from '../../../components/ui/LoadingSpinner';
import { EmptyState } from '../../../components/ui/EmptyState';
import { FileText, PlusSquare, Search, Filter, Calendar, UserCircle2, Activity } from 'lucide-react';
import { toast } from '../../../components/ui/Toast';

const BloodRequestList = () => {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  const loadRequests = useCallback(async () => {
    try {
      const res = await getMyBloodRequests({ limit: 100 });
      setRequests(res.data.data.items || []);
    } catch(err) {
      console.error(err);
      toast.error('Failed to load blood requests');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const getStatusBadge = (status) => {
    switch (status) {
      case 'SUBMITTED': case 'PENDING': return <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">PENDING</span>;
      case 'APPROVED': case 'RESERVED': return <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">{status}</span>;
      case 'FULFILLED': return <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">FULFILLED</span>;
      case 'REJECTED': case 'CANCELLED': return <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">{status}</span>;
      default: return <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-50 text-slate-700">{status}</span>;
    }
  };

  const getUrgencyBadge = (urgency) => {
    if (urgency === 'EMERGENCY') {
      return <span className="inline-flex items-center text-xs font-bold text-white bg-rose-600 px-2 py-0.5 rounded shadow-sm shadow-rose-600/20">EMERGENCY</span>;
    }
    return <span className="inline-flex items-center text-[10px] uppercase font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded tracking-wider border border-slate-200">{urgency || 'ROUTINE'}</span>;
  };

  const filteredRequests = requests.filter(req => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    const patientName = `${req.patientId?.firstName || ''} ${req.patientId?.lastName || ''}`.toLowerCase();
    return req.requestCode?.toLowerCase().includes(term) || patientName.includes(term);
  });

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-64 space-y-4">
        <div className="w-10 h-10 border-4 border-rose-200 border-t-rose-600 rounded-full animate-spin"></div>
        <p className="text-slate-500 font-medium animate-pulse">Loading hospital requests...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Blood Requests</h2>
          <p className="text-slate-500 text-sm mt-1">Manage and track your hospital's blood requirements</p>
        </div>
        
        <div className="flex flex-col sm:flex-row items-center space-y-3 sm:space-y-0 sm:space-x-3">
          <div className="relative w-full sm:w-auto">
            <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" />
            <input 
              type="text" 
              placeholder="Search by ID or Patient..." 
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full sm:w-64 pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all"
            />
          </div>
          <Button variant="outline" className="rounded-xl flex items-center bg-white border-slate-200 text-slate-700 hover:bg-slate-50 w-full sm:w-auto justify-center">
            <Filter className="w-4 h-4 mr-2" /> Filter
          </Button>
          <Link to="/hospital/requests/create" className="w-full sm:w-auto">
            <Button className="w-full rounded-xl bg-[#0D9488] hover:bg-teal-700 text-white shadow-sm font-bold transition-all text-xs py-2 px-3.5">
              <PlusSquare className="h-4 w-4 mr-1.5" /> New Request
            </Button>
          </Link>
        </div>
      </div>

      <Card className="overflow-hidden border-slate-100 shadow-sm">
        <CardContent className="p-0">
          {filteredRequests.length === 0 ? (
            <div className="p-16">
              <EmptyState 
                icon={FileText}
                title={searchTerm ? "No matching requests found" : "No active requests"}
                description={searchTerm ? "Try adjusting your search terms." : "You haven't made any blood requests yet. Click 'New Request' to begin."}
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="min-w-[900px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Request Details</TableHead>
                    <TableHead>Patient</TableHead>
                    <TableHead>Blood Product</TableHead>
                    <TableHead>Required By</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRequests.map(req => (
                    <TableRow key={req._id} className="hover:bg-slate-50/50 transition-colors">
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-mono font-bold text-slate-800 tracking-wider bg-slate-100 px-2 py-1 rounded inline-block w-max mb-2">
                            {req.requestCode || req._id.slice(-6).toUpperCase()}
                          </span>
                          <div>{getUrgencyBadge(req.urgency)}</div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center">
                          <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center mr-3 text-slate-500">
                            <UserCircle2 className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="font-bold text-slate-800">{req.patientId?.firstName ? `${req.patientId.firstName} ${req.patientId.lastName}` : 'Unknown Patient'}</div>
                            {req.diagnosis && <div className="text-xs text-slate-500 truncate max-w-[150px]">{req.diagnosis}</div>}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center">
                          <div className="w-10 h-10 rounded-xl bg-rose-50 flex items-center justify-center border border-rose-100 mr-3 text-rose-600 font-bold text-lg">
                            {req.bloodGroup?.replace('_POSITIVE', '+').replace('_NEGATIVE', '-')}
                          </div>
                          <div className="flex flex-col">
                            <span className="text-sm font-bold text-slate-700">{req.componentType?.replace(/_/g, ' ') || 'Whole Blood'}</span>
                            <span className="text-xs font-semibold text-slate-500">{req.unitsRequested || req.quantity || 1} {(req.unitsRequested || req.quantity || 1) === 1 ? 'unit' : 'units'} requested</span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center text-slate-600 font-medium text-sm">
                          <Calendar className="w-4 h-4 mr-2 text-slate-400" />
                          {new Date(req.requiredBy || req.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
                        </div>
                      </TableCell>
                      <TableCell>
                        {getStatusBadge(req.status)}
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
export default BloodRequestList;
