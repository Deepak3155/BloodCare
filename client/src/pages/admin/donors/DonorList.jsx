import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { 
  Users, Search, Eye, RefreshCw, Droplet, MapPin, Sparkles 
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { listDonors } from '../../../features/donor/services/donorApi';
import api from '../../../services/api';
import { mlService } from '../../../services/ml.service';
import DonorMatchBadge from '../../../components/DonorMatchBadge';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Badge } from '../../../components/ui/Badge';
import { EmptyState } from '../../../components/ui/EmptyState';
import { LoadingSpinner } from '../../../components/ui/LoadingSpinner';
import { toast } from '../../../components/ui/Toast';

const COMPATIBLE_DONORS = {
  'O-': ['O-'],
  'O+': ['O-', 'O+'],
  'A-': ['O-', 'A-'],
  'A+': ['O-', 'O+', 'A-', 'A+'],
  'B-': ['O-', 'B-'],
  'B+': ['O-', 'O+', 'B-', 'B+'],
  'AB-': ['O-', 'A-', 'B-', 'AB-'],
  'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
};

const formatBloodGroup = (bg) => {
  if (!bg) return 'Unknown';
  return bg.replace('_POSITIVE', '+').replace('_NEGATIVE', '-');
};

const monthsSince = (dateValue, totalDonations) => {
  if (dateValue) {
    const months =
      (Date.now() - new Date(dateValue).getTime()) / (1000 * 60 * 60 * 24 * 30.4375);
    if (Number.isFinite(months) && months >= 0) {
      return Number(months.toFixed(1));
    }
  }
  return totalDonations > 0 ? 4.0 : 12.0;
};

export default function DonorList() {
  const [donors, setDonors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 1 });
  
  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [bloodGroupFilter, setBloodGroupFilter] = useState('');
  const [verificationFilter, setVerificationFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // ML Ranking State
  const [mlRanking, setMlRanking] = useState({
    loading: false,
    fallback: false,
    scoresById: {},
  });
  const [sortByMl, setSortByMl] = useState(false);

  const fetchDonors = useCallback(async (page = 1, search = searchTerm, bloodGroup = bloodGroupFilter, verificationStatus = verificationFilter, donorStatus = statusFilter) => {
    setLoading(true);
    try {
      const params = { page, limit: 10 };
      if (search.trim()) params.search = search.trim();
      if (bloodGroup) params.bloodGroup = bloodGroup;
      if (verificationStatus) params.verificationStatus = verificationStatus;
      if (donorStatus) params.donorStatus = donorStatus;

      const res = await listDonors(params);
      const data = res.data?.data || {};
      setDonors(data.items || []);
      if (data.pagination) {
        setPagination(data.pagination);
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to load registered donors list');
    } finally {
      setLoading(false);
    }
  }, [searchTerm, bloodGroupFilter, verificationFilter, statusFilter]);

  useEffect(() => {
    fetchDonors(1, searchTerm, bloodGroupFilter, verificationFilter, statusFilter);
  }, [bloodGroupFilter, verificationFilter, statusFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  // Score current page donors via /api/v1/ml/rank-donors
  useEffect(() => {
    let active = true;

    async function rankVisibleDonors() {
      if (!donors.length) {
        setMlRanking({ loading: false, fallback: false, scoresById: {} });
        return;
      }

      setMlRanking((prev) => ({ ...prev, loading: true }));
      try {
        const selectedRecipientBg = bloodGroupFilter ? formatBloodGroup(bloodGroupFilter) : null;
        const candidates = donors.map((d) => {
          const donorBg = d.bloodGroup ? formatBloodGroup(d.bloodGroup) : 'O+';
          const recipientBg = selectedRecipientBg || donorBg;
          const totalDonations = Number(d.totalDonations || 0);
          const isCompatible = selectedRecipientBg
            ? (COMPATIBLE_DONORS[recipientBg] || [recipientBg]).includes(donorBg)
            : true;

          return {
            donor_id: String(d.id || d._id),
            donor_blood_group: donorBg,
            recipient_blood_group: recipientBg,
            donor_age_years: Number(d.age || 28),
            hemoglobin_g_dl: Number(d.hemoglobin || 14.0),
            recency_months: monthsSince(d.lastDonationDate, totalDonations),
            frequency_total_donations: totalDonations,
            distance_km: typeof d.distanceKm === 'number' ? Number(d.distanceKm) : 5.0,
            eligible_by_sample_rule: d.donorStatus === 'ACTIVE' ? 1 : 0,
            blood_group_compatible: isCompatible ? 1 : 0,
          };
        });

        const res = await mlService.rankDonors(api, {
          max_radius_km: 5000,
          top_k: candidates.length,
          donors: candidates,
        });

        if (!active) return;

        const rankedList =
          res?.data?.ranked_donors ||
          res?.data?.donors ||
          res?.data?.items ||
          (Array.isArray(res?.data) ? res.data : []);

        const scoresById = {};
        rankedList.forEach((item) => {
          const id = String(item.donor_id ?? item.id ?? item._id ?? '');
          if (!id) return;
          scoresById[id] = {
            availabilityProbability:
              typeof item.availability_probability === 'number'
                ? item.availability_probability
                : typeof item.availabilityProbability === 'number'
                  ? item.availabilityProbability
                  : typeof item.probability === 'number'
                    ? item.probability
                    : null,
            combinedScore:
              typeof item.combined_score === 'number'
                ? item.combined_score
                : typeof item.combinedScore === 'number'
                  ? item.combinedScore
                  : typeof item.score === 'number'
                    ? item.score
                    : null,
          };
        });

        setMlRanking({
          loading: false,
          fallback: Boolean(res?.fallback),
          scoresById,
        });
      } catch {
        if (!active) return;
        setMlRanking({ loading: false, fallback: true, scoresById: {} });
      }
    }

    rankVisibleDonors();
    return () => {
      active = false;
    };
  }, [donors, bloodGroupFilter]);

  const displayedDonors = useMemo(() => {
    if (!sortByMl) return donors;
    return [...donors].sort((a, b) => {
      const scoreA =
        mlRanking.scoresById[String(a.id || a._id)]?.combinedScore ??
        mlRanking.scoresById[String(a.id || a._id)]?.availabilityProbability ??
        -1;
      const scoreB =
        mlRanking.scoresById[String(b.id || b._id)]?.combinedScore ??
        mlRanking.scoresById[String(b.id || b._id)]?.availabilityProbability ??
        -1;
      return scoreB - scoreA;
    });
  }, [donors, sortByMl, mlRanking.scoresById]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchDonors(1, searchTerm, bloodGroupFilter, verificationFilter, statusFilter);
  };

  const getVerificationBadge = (vStatus) => {
    switch (vStatus) {
      case 'VERIFIED':
        return <Badge variant="success" className="bg-emerald-50 text-emerald-700 border-emerald-200">VERIFIED</Badge>;
      case 'PENDING':
        return <Badge variant="warning" className="bg-amber-50 text-amber-700 border-amber-200">PENDING</Badge>;
      case 'REJECTED':
        return <Badge variant="danger" className="bg-rose-50 text-rose-700 border-rose-200">REJECTED</Badge>;
      default:
        return <Badge>{vStatus || 'UNVERIFIED'}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-[#E2E8F0]">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-[#142B4A]">Donor Registry</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-teal-50 text-[#0D9488] font-semibold border border-teal-200">
              {pagination.total} Registered Voluntary Donors
            </span>
          </div>
          <p className="text-sm text-[#64748B] mt-1">
            Statewide registry of voluntary blood donors, verified blood typings and donation records.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={sortByMl ? 'primary' : 'outline'}
            onClick={() => setSortByMl((prev) => !prev)}
            className={
              sortByMl
                ? 'bg-[#0D9488] hover:bg-[#0b7c72] text-white'
                : 'border-[#E2E8F0] text-[#172B4D] hover:bg-slate-50'
            }
          >
            <Sparkles className="w-4 h-4 mr-2" />
            {sortByMl ? 'Sorted by ML Match' : 'Sort by ML Match'}
          </Button>
          <Button 
            variant="outline" 
            onClick={() => fetchDonors(pagination.page)}
            className="border-[#E2E8F0] text-[#172B4D] hover:bg-slate-50"
          >
            <RefreshCw className="w-4 h-4 mr-2" /> Refresh
          </Button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-[#E2E8F0] shadow-sm flex flex-col md:flex-row gap-3">
        <form onSubmit={handleSearchSubmit} className="flex-1 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-3 text-[#64748B]" />
            <Input
              type="text"
              placeholder="Search by donor name, donor code (DNR-...), or city..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 bg-[#F5F7FA] border-[#E2E8F0] text-sm focus:bg-white"
            />
          </div>
          <Button type="submit" className="bg-[#142B4A] hover:bg-[#1a385f] text-white">
            Search
          </Button>
        </form>

        <div className="grid grid-cols-3 gap-2 sm:w-auto">
          <select
            value={bloodGroupFilter}
            onChange={(e) => setBloodGroupFilter(e.target.value)}
            className="h-10 px-3 py-2 text-xs bg-[#F5F7FA] border border-[#E2E8F0] rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
          >
            <option value="">All Groups</option>
            <option value="A_POSITIVE">A+</option>
            <option value="A_NEGATIVE">A-</option>
            <option value="B_POSITIVE">B+</option>
            <option value="B_NEGATIVE">B-</option>
            <option value="AB_POSITIVE">AB+</option>
            <option value="AB_NEGATIVE">AB-</option>
            <option value="O_POSITIVE">O+</option>
            <option value="O_NEGATIVE">O-</option>
          </select>

          <select
            value={verificationFilter}
            onChange={(e) => setVerificationFilter(e.target.value)}
            className="h-10 px-3 py-2 text-xs bg-[#F5F7FA] border border-[#E2E8F0] rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
          >
            <option value="">Verification</option>
            <option value="VERIFIED">Verified</option>
            <option value="PENDING">Pending</option>
            <option value="REJECTED">Rejected</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 px-3 py-2 text-xs bg-[#F5F7FA] border border-[#E2E8F0] rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
          >
            <option value="">Status</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
        </div>
      </div>

      {/* Donors Table */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-20 flex justify-center items-center">
            <LoadingSpinner text="Loading donor records..." />
          </div>
        ) : donors.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No Donors Found"
            description={searchTerm || bloodGroupFilter ? "No donors match your current filter parameters." : "No registered donors yet."}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
              <thead className="bg-[#F5F7FA] text-[#64748B] font-semibold text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-3.5">Donor Name</th>
                  <th className="px-5 py-3.5">Donor Code</th>
                  <th className="px-5 py-3.5">Blood Typing</th>
                  <th className="px-5 py-3.5">Location</th>
                  <th className="px-5 py-3.5 text-center">Donations</th>
                  <th className="px-5 py-3.5">ML Match</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Verification</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-[#172B4D]">
                {displayedDonors.map((d) => {
                  const mlScore = mlRanking.scoresById[String(d.id || d._id)];
                  return (
                    <tr key={d.id || d._id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-4 font-medium text-[#142B4A]">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-full bg-rose-50 border border-rose-100 text-rose-700 flex items-center justify-center font-bold text-xs">
                            {d.firstName?.charAt(0) || 'D'}{d.lastName?.charAt(0) || ''}
                          </div>
                          <div>
                            <span>{d.firstName} {d.lastName}</span>
                            <span className="block text-xs text-[#64748B]">{d.email}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 font-mono text-xs text-[#64748B]">
                        {d.donorCode || 'N/A'}
                      </td>
                      <td className="px-5 py-4">
                        <span className="inline-flex items-center gap-1 font-bold text-xs px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                          <Droplet className="w-3 h-3 fill-rose-600 text-rose-600" />
                          {formatBloodGroup(d.bloodGroup)}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-xs text-[#64748B]">
                        <div className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{d.city || 'Karnataka'}</span>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-center">
                        <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-[#172B4D]">
                          {d.totalDonations || 0}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        {mlRanking.loading ? (
                          <span className="text-[11px] text-[#64748B] animate-pulse">Scoring...</span>
                        ) : mlScore ? (
                          <DonorMatchBadge
                            availabilityProbability={mlScore.availabilityProbability}
                            combinedScore={mlScore.combinedScore}
                            fallback={mlRanking.fallback}
                          />
                        ) : (
                          <span className="text-xs text-[#94A3B8]">—</span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        {d.donorStatus === 'ACTIVE' ? (
                          <Badge variant="success" className="bg-emerald-50 text-emerald-700 border-emerald-200">ACTIVE</Badge>
                        ) : d.donorStatus === 'SUSPENDED' ? (
                          <Badge variant="danger" className="bg-rose-50 text-rose-700 border-rose-200">SUSPENDED</Badge>
                        ) : (
                          <Badge variant="warning" className="bg-amber-50 text-amber-700 border-amber-200">{d.donorStatus || 'INACTIVE'}</Badge>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        {getVerificationBadge(d.verificationStatus)}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <Link
                          to={`/admin/donors/${d.id || d._id}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-[#142B4A] bg-slate-100 hover:bg-slate-200 transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#0D9488]" />
                          <span>Dossier</span>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Server-side Pagination Bar */}
        {pagination.pages > 1 && (
          <div className="p-4 border-t border-[#E2E8F0] flex items-center justify-between text-xs text-[#64748B]">
            <div>
              Showing page <span className="font-semibold text-[#142B4A]">{pagination.page}</span> of{' '}
              <span className="font-semibold text-[#142B4A]">{pagination.pages}</span> ({pagination.total} donors)
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page <= 1}
                onClick={() => fetchDonors(pagination.page - 1)}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page >= pagination.pages}
                onClick={() => fetchDonors(pagination.page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}