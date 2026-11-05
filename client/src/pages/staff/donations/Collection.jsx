import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { getDonations, completeCollection } from '../../../features/donation/services/donationApi';
import { Card, CardContent } from '../../../components/ui/Card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../components/ui/Table';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { EmptyState } from '../../../components/ui/EmptyState';
import { toast } from '../../../components/ui/Toast';
import { 
  CheckCircle2, Droplet, ArrowRight, Clock, Search, 
  RefreshCw, FileText, FlaskConical, AlertCircle
} from 'lucide-react';
import { Modal } from '../../../components/ui/Modal';
import { Link } from 'react-router-dom';

const Collection = () => {
  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeDonation, setActiveDonation] = useState(null);
  const [volume, setVolume] = useState(450);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  const loadDonations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getDonations({ limit: 50, collectionStatus: 'SCHEDULED' });
      setDonations(res.data.data.items || res.data.data || []);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load pending collections');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDonations();
  }, [loadDonations]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!activeDonation) return;

    setSubmitting(true);
    try {
      const now = new Date();
      const startTime = new Date(now.getTime() - 12 * 60 * 1000); // 12-minute standard draw duration

      const res = await completeCollection(activeDonation._id, {
        collectionVolume: Number(volume),
        collectionUnit: 'ml',
        collectionStartTime: startTime.toISOString(),
        collectionEndTime: now.toISOString(),
        notes: notes.trim() || undefined,
      });

      setResult(res.data.data);
      toast.success('Blood collection completed and unit quarantined for laboratory testing.');
      loadDonations();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Collection completion failed');
    } finally {
      setSubmitting(false);
    }
  };

  const closeModal = () => {
    setActiveDonation(null);
    setResult(null);
    setVolume(450);
    setNotes('');
  };

  const filteredDonations = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return donations;
    return donations.filter((d) => {
      const firstName = d.donorId?.userId?.firstName || '';
      const lastName = d.donorId?.userId?.lastName || '';
      const fullName = `${firstName} ${lastName}`.toLowerCase();
      const code = (d.donationCode || '').toLowerCase();
      const donorCode = (d.donorId?.donorCode || '').toLowerCase();
      return fullName.includes(q) || code.includes(q) || donorCode.includes(q);
    });
  }, [donations, searchTerm]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#142B4A] tracking-tight">Phlebotomy & Collection</h1>
          <p className="text-sm text-slate-500 mt-1">
            Execute blood draw protocols, record unit volume, and transfer units to laboratory quarantine
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={loadDonations}
            disabled={loading}
            className="rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Link to="/staff/laboratory">
            <Button
              variant="outline"
              size="sm"
              className="rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              <FlaskConical className="w-4 h-4 mr-2 text-[#0D9488]" />
              View Lab Queue
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs flex items-center">
          <div className="w-10 h-10 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center mr-3 shrink-0">
            <Droplet className="w-5 h-5 fill-rose-500/20" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Awaiting Phlebotomy</p>
            <p className="text-xl font-bold text-[#142B4A] mt-0.5">{donations.length}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs flex items-center">
          <div className="w-10 h-10 rounded-lg bg-teal-50 text-[#0D9488] flex items-center justify-center mr-3 shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Avg Draw Duration</p>
            <p className="text-xl font-bold text-[#142B4A] mt-0.5">10 - 15 min</p>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs flex items-center">
          <div className="w-10 h-10 rounded-lg bg-sky-50 text-sky-700 flex items-center justify-center mr-3 shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Target Bag Volume</p>
            <p className="text-xl font-bold text-[#142B4A] mt-0.5">450 ml ± 10%</p>
          </div>
        </div>
      </div>

      {/* Search Input Bar */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs flex items-center justify-between">
        <div className="relative w-full max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search pending donor or donation code..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
          />
        </div>
        <span className="text-xs font-semibold text-slate-500 hidden sm:inline-block">
          {filteredDonations.length} donor{filteredDonations.length === 1 ? '' : 's'} in queue
        </span>
      </div>

      {/* Main Table Card */}
      <Card className="border border-slate-200/80 shadow-xs overflow-hidden">
        <CardContent className="p-0">
          {loading ? (
            <div className="flex flex-col items-center justify-center h-64 space-y-3">
              <div className="w-8 h-8 border-3 border-[#0D9488]/20 border-t-[#0D9488] rounded-full animate-spin" />
              <p className="text-sm text-slate-500 font-medium">Loading collection queue...</p>
            </div>
          ) : filteredDonations.length === 0 ? (
            <div className="p-16">
              <EmptyState
                icon={Droplet}
                title="No pending collections"
                description={
                  searchTerm
                    ? 'No donors match your search term. Clear the query to see all pending collections.'
                    : 'All screened donors have had blood drawn or no donors are currently staged in the phlebotomy bay.'
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="min-w-[800px]">
                <TableHeader>
                  <TableRow className="bg-slate-50/70 border-b border-slate-200/80">
                    <TableHead className="font-semibold text-slate-700">Donation Code</TableHead>
                    <TableHead className="font-semibold text-slate-700">Donor Information</TableHead>
                    <TableHead className="font-semibold text-slate-700">Donation Type</TableHead>
                    <TableHead className="font-semibold text-slate-700">Blood Group</TableHead>
                    <TableHead className="font-semibold text-slate-700">Status</TableHead>
                    <TableHead className="font-semibold text-slate-700 text-right">Phlebotomy Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredDonations.map((d) => {
                    const donorUser = d.donorId?.userId;
                    const bloodGroup = d.donorId?.bloodGroup || d.bloodGroup;
                    const rh = (d.donorId?.rhFactor || d.rhFactor) === 'NEGATIVE' ? '-' : '+';
                    const displayGroup = bloodGroup ? `${bloodGroup.replace(/_/g, '')} ${rh}` : 'Pending';

                    return (
                      <TableRow key={d._id} className="hover:bg-slate-50/50 border-b border-slate-100 transition-colors">
                        <TableCell className="font-mono text-xs font-semibold text-slate-800">
                          {d.donationCode || d._id.slice(-8).toUpperCase()}
                        </TableCell>

                        <TableCell>
                          <div className="font-semibold text-slate-900 text-sm">
                            {donorUser?.firstName} {donorUser?.lastName}
                          </div>
                          <div className="text-xs text-slate-500 font-mono mt-0.5">
                            {d.donorId?.donorCode || 'ID: ' + d.donorId?._id?.slice(-6)}
                          </div>
                        </TableCell>

                        <TableCell>
                          <span className="inline-flex items-center text-xs font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                            {(d.donationType || 'WHOLE_BLOOD').replace(/_/g, ' ')}
                          </span>
                        </TableCell>

                        <TableCell>
                          {bloodGroup ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                              <Droplet className="w-3 h-3 mr-1 fill-rose-500 text-rose-500" />
                              {displayGroup}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">To be typed</span>
                          )}
                        </TableCell>

                        <TableCell>
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                            Ready for Collection
                          </span>
                        </TableCell>

                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            className="rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white shadow-xs"
                            onClick={() => {
                              setActiveDonation(d);
                              setVolume(450);
                              setNotes('');
                              setResult(null);
                            }}
                          >
                            <Droplet className="h-3.5 w-3.5 mr-1.5" />
                            Record Collection
                          </Button>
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

      {/* Collection Modal */}
      <Modal
        isOpen={!!activeDonation || !!result}
        onClose={closeModal}
        title={result ? 'Collection Completed' : 'Record Blood Collection Draw'}
        className="sm:max-w-md"
      >
        {!result ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Donor</span>
                <span className="font-semibold text-slate-900 text-sm">
                  {activeDonation?.donorId?.userId?.firstName} {activeDonation?.donorId?.userId?.lastName}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>Donation Reference:</span>
                <span className="font-mono font-medium">{activeDonation?.donationCode}</span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-600 mt-1">
                <span>Protocol:</span>
                <span className="font-medium text-slate-800">
                  {(activeDonation?.donationType || 'WHOLE_BLOOD').replace(/_/g, ' ')}
                </span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  Actual Collected Volume (ml)
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setVolume(350)}
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded border transition-colors ${
                      Number(volume) === 350
                        ? 'bg-[#142B4A] text-white border-[#142B4A]'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    350ml (45–55kg)
                  </button>
                  <button
                    type="button"
                    onClick={() => setVolume(450)}
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded border transition-colors ${
                      Number(volume) === 450
                        ? 'bg-[#142B4A] text-white border-[#142B4A]'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    450ml (&gt;55kg)
                  </button>
                </div>
              </div>
              <Input
                required
                type="number"
                min="100"
                max="500"
                step="5"
                value={volume}
                onChange={(e) => setVolume(e.target.value)}
                className="py-2 text-base font-semibold text-slate-900 rounded-lg focus:ring-[#0D9488] focus:border-[#0D9488]"
              />
              <p className="text-xs text-slate-500 mt-1">
                Record exact measured draw volume. Blood centre protocol dictates 350ml for donors 45–55kg and 450ml for donors &gt;55kg (allowable draw: 100–500ml).
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wider">
                Clinical Notes / Phlebotomist Observations (Optional)
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Venipuncture site, flow rate observations, donor tolerated well..."
                className="w-full text-xs p-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488]"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
              <Button type="button" variant="outline" size="sm" className="rounded-lg" onClick={closeModal}>
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                isLoading={submitting}
                className="rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white shadow-xs"
              >
                Complete & Quarantine Unit
              </Button>
            </div>
          </form>
        ) : (
          <div className="text-center py-4 px-2">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 mb-4 border border-emerald-200">
              <CheckCircle2 className="h-8 w-8 text-emerald-600" />
            </div>
            <h3 className="text-lg font-bold text-[#142B4A] mb-1">Blood Unit Registered</h3>
            <p className="text-xs text-slate-500 mb-5">
              Collection recorded successfully. The unit is assigned a DIN and moved to Laboratory Quarantine for TTI and ABO typing.
            </p>

            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 mb-6 text-left">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Donation Identification Number (DIN)
              </p>
              <p className="text-xl font-mono text-[#142B4A] tracking-wider font-bold">
                {result.bloodUnit?.unitCode || 'BCU-UNIT'}
              </p>
              <div className="flex items-center gap-4 mt-2 text-xs text-slate-600">
                <span>Volume: <strong>{result.bloodUnit?.volume || volume} ml</strong></span>
                <span>Status: <strong className="text-amber-700">QUARANTINED</strong></span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <Button
                onClick={closeModal}
                variant="outline"
                size="sm"
                className="rounded-lg border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                Done
              </Button>
              <Link to="/staff/laboratory">
                <Button
                  size="sm"
                  className="rounded-lg bg-[#142B4A] hover:bg-[#1E3A5F] text-white shadow-xs"
                >
                  Go to Laboratory <ArrowRight className="w-4 h-4 ml-1.5" />
                </Button>
              </Link>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default Collection;
