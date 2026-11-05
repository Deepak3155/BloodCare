import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { 
  getMyAchievements, 
  getMyRecognitionSummary, 
  getMyCertificates, 
  getMyStats 
} from '../../features/donor/services/donorApi';
import { 
  Award, 
  Trophy, 
  Star, 
  Droplet, 
  ArrowRight, 
  Calendar, 
  CheckCircle2, 
  Target, 
  FileText, 
  Heart,
  ChevronRight,
  Medal
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { toast } from '../../components/ui/Toast';
import useAuthStore from '../../store/authStore';

const Achievements = () => {
  const [achievements, setAchievements] = useState([]);
  const [recognition, setRecognition] = useState(null);
  const [certificates, setCertificates] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const { user } = useAuthStore();

  const loadAchievementsData = useCallback(async () => {
    try {
      setLoading(true);

      const safeInvoke = (apiCall) => apiCall().catch((err) => {
        console.warn('API fetch notice:', err.message);
        return null;
      });

      const [achRes, recRes, certRes, statsRes] = await Promise.all([
        safeInvoke(getMyAchievements),
        safeInvoke(getMyRecognitionSummary),
        safeInvoke(getMyCertificates),
        safeInvoke(getMyStats)
      ]);

      if (achRes?.data?.data) {
        const list = achRes.data.data.donorAchievements || achRes.data.data.achievements || [];
        setAchievements(list);
      }

      if (recRes?.data?.data) {
        setRecognition(recRes.data.data);
      }

      if (certRes?.data?.data?.certificates) {
        setCertificates(certRes.data.data.certificates);
      }

      if (statsRes?.data?.data?.stats) {
        setStats(statsRes.data.data.stats);
      }
    } catch (err) {
      console.error('Failed to load achievement milestones:', err);
      toast.error('Unable to refresh achievement milestones');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAchievementsData();
  }, [loadAchievementsData]);

  // Derived metrics from authoritative backend data
  const totalCompletedDonations = recognition?.totalDonations ?? stats?.totalDonations ?? stats?.completedDonations ?? 0;
  const totalImpactScore = recognition?.totalPoints ?? stats?.totalPoints ?? user?.totalPoints ?? 0;
  const earnedBadgesCount = achievements.length || recognition?.earnedAchievementsCount || 0;
  const certificatesCount = certificates.length || stats?.certificatesCount || 0;

  // Next milestone calculation from backend recognition summary
  const nextMilestone = recognition?.nextMilestone || null;
  const progressPercent = useMemo(() => {
    if (!nextMilestone) return 100;
    const needed = nextMilestone.donationsNeeded;
    if (needed <= 0) return 100;
    const target = totalCompletedDonations + needed;
    return Math.min(Math.round((totalCompletedDonations / target) * 100), 99);
  }, [nextMilestone, totalCompletedDonations]);

  // Badge tier visual helper
  const getBadgeStyling = (record) => {
    const code = record.achievementId?.code || record.code || '';
    const name = record.achievementId?.name || record.name || '';
    const points = record.achievementId?.points || record.achievementId?.pointsAwarded || 0;

    if (code.includes('TEN') || points >= 100 || name.toLowerCase().includes('century') || name.toLowerCase().includes('gold')) {
      return {
        bg: 'bg-amber-50',
        text: 'text-amber-700',
        border: 'border-amber-200',
        icon: Trophy,
        tier: 'Gold Milestone'
      };
    }

    if (code.includes('FIVE') || points >= 50 || name.toLowerCase().includes('regular') || name.toLowerCase().includes('silver')) {
      return {
        bg: 'bg-teal-50',
        text: 'text-[#0D9488]',
        border: 'border-teal-200',
        icon: Medal,
        tier: 'Silver Milestone'
      };
    }

    if (code.includes('FIRST') || name.toLowerCase().includes('first') || name.toLowerCase().includes('drop')) {
      return {
        bg: 'bg-red-50',
        text: 'text-[#F06464]',
        border: 'border-red-200',
        icon: Droplet,
        tier: 'Inaugural Milestone'
      };
    }

    return {
      bg: 'bg-slate-50',
      text: 'text-[#142B4A]',
      border: 'border-[#E2E8F0]',
      icon: Award,
      tier: 'Clinical Milestone'
    };
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[300px] p-8">
        <LoadingSpinner size="lg" text="Loading donor milestones & recognition..." />
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-12 max-w-5xl mx-auto">
      {/* 1. Recognition Overview Header */}
      <div className="rounded-2xl bg-[#142B4A] text-white p-5 sm:p-6 shadow-xs border border-[#142B4A]/20">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-xl">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-white/10 text-teal-200 text-[11px] font-bold uppercase tracking-wider border border-white/10">
              Recognition Registry
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              Donor Impact & Milestones
            </h1>
            <p className="text-xs text-slate-200 leading-relaxed font-normal">
              Verified clinical achievements and recognition honors awarded for voluntary donations.
            </p>
          </div>

          {/* Impact Score Hero Badge */}
          <div className="bg-white/10 rounded-xl p-3.5 sm:p-4 flex items-center gap-3.5 shrink-0 border border-white/10">
            <div className="w-10 h-10 rounded-lg bg-amber-400 text-slate-900 flex items-center justify-center font-bold">
              <Star className="w-5 h-5 fill-slate-900" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-teal-200 block">Total Impact Score</span>
              <div className="text-2xl font-bold text-white tracking-tight">
                {totalImpactScore} <span className="text-xs font-normal text-teal-100">Pts</span>
              </div>
            </div>
          </div>
        </div>

        {/* 4-Stat Metric Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-white/10 text-xs">
          <div className="bg-white/5 rounded-xl p-3 border border-white/10">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-teal-200 uppercase tracking-wider mb-0.5">
              <Droplet className="w-3.5 h-3.5 text-[#F06464]" /> Units Donated
            </div>
            <div className="text-xl font-bold text-white">{totalCompletedDonations}</div>
            <div className="text-[10px] text-slate-300">Verified Sessions</div>
          </div>

          <div className="bg-white/5 rounded-xl p-3 border border-white/10">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-teal-200 uppercase tracking-wider mb-0.5">
              <Trophy className="w-3.5 h-3.5 text-yellow-300" /> Badges Earned
            </div>
            <div className="text-xl font-bold text-white">{earnedBadgesCount}</div>
            <div className="text-[10px] text-slate-300">Unlocked Milestones</div>
          </div>

          <div className="bg-white/5 rounded-xl p-3 border border-white/10">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-teal-200 uppercase tracking-wider mb-0.5">
              <FileText className="w-3.5 h-3.5 text-teal-200" /> Certificates
            </div>
            <div className="text-xl font-bold text-white">{certificatesCount}</div>
            <div className="text-[10px] text-slate-300">Accredited Vault</div>
          </div>

          <div className="bg-white/5 rounded-xl p-3 border border-white/10">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-teal-200 uppercase tracking-wider mb-0.5">
              <Heart className="w-3.5 h-3.5 text-[#F06464]" /> Lives Impacted
            </div>
            <div className="text-xl font-bold text-white">{totalCompletedDonations * 3}</div>
            <div className="text-[10px] text-slate-300">Potential Patients</div>
          </div>
        </div>
      </div>

      {/* 2. Achievement Progression Card */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-xs">
        <div className="flex items-center justify-between pb-3.5 border-b border-[#E2E8F0]">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#0D9488] flex items-center justify-center">
              <Target className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#172B4D]">Milestone Progression Track</h2>
              <p className="text-[11px] text-[#64748B]">Automated criteria based on verified donation records</p>
            </div>
          </div>

          <Link to="/donor/appointments">
            <Button variant="teal" size="sm" className="gap-1.5 text-xs h-8 px-3">
              <Calendar className="w-3.5 h-3.5" /> Book Slot
            </Button>
          </Link>
        </div>

        <div className="mt-4">
          {nextMilestone ? (
            <div className="space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-[#64748B]">Next Goal:</span>
                  <span className="font-bold text-[#172B4D]">{nextMilestone.name}</span>
                </div>
                <div className="font-bold text-[#0D9488]">
                  {nextMilestone.donationsNeeded} {nextMilestone.donationsNeeded === 1 ? 'donation' : 'donations'} remaining
                </div>
              </div>

              {/* Progress Track */}
              <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                <div 
                  className="h-full rounded-full bg-[#0D9488] transition-all duration-500 ease-out"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                <span>Current donations: <strong className="text-[#172B4D]">{totalCompletedDonations}</strong></span>
                <span>Target: <strong className="text-[#172B4D]">{totalCompletedDonations + nextMilestone.donationsNeeded} donations</strong></span>
              </div>
            </div>
          ) : totalCompletedDonations > 0 ? (
            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-teal-50/60 border border-teal-100 text-xs text-[#142B4A]">
              <CheckCircle2 className="w-4 h-4 text-[#0D9488] shrink-0" />
              <span>You have reached all currently configured milestone targets. Thank you for your continued dedication.</span>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#172B4D]">
              <Droplet className="w-4 h-4 text-[#F06464] shrink-0" />
              <span>Complete your first voluntary donation to unlock your inaugural badge and begin your recognition score.</span>
            </div>
          )}
        </div>
      </div>

      {/* 3. Earned Badges Section */}
      <div className="space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[#0D9488]" />
            <h2 className="text-base font-bold text-[#172B4D]">Earned Badges & Distinctions</h2>
            <Badge variant="teal" className="text-[10px] py-0 px-2">
              {achievements.length} Badges
            </Badge>
          </div>

          <Link to="/donor/donations" className="text-xs font-semibold text-[#0D9488] hover:underline flex items-center gap-1">
            Donation History <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {achievements.length === 0 ? (
          /* 4. Compact Clinical Empty State */
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 text-center shadow-xs">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-2 border border-amber-100">
              <Award className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-[#172B4D]">No Milestones Unlocked Yet</h3>
            <p className="text-xs text-[#64748B] max-w-sm mx-auto mt-1 leading-relaxed">
              Achievements and points are awarded automatically after completing blood and component donation visits.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <Link to="/donor/appointments">
                <Button variant="teal" size="sm" className="gap-1.5 text-xs h-8">
                  <Calendar className="w-3.5 h-3.5" /> Book Appointment
                </Button>
              </Link>
              <Link to="/donor/donations">
                <Button variant="outline" size="sm" className="text-xs h-8">
                  View Past History
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          /* Earned Badges Grid */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {achievements.map((record, idx) => {
              const styling = getBadgeStyling(record);
              const BadgeIcon = styling.icon;
              const title = record.achievementId?.name || record.name || 'Verified Milestone';
              const description = record.achievementId?.description || record.description || 'Recognized for life-saving voluntary donation commitment.';
              const points = record.achievementId?.points || record.achievementId?.pointsAwarded || 0;
              const dateEarned = record.awardedAt || record.createdAt;

              return (
                <div 
                  key={record._id || idx}
                  className="bg-white rounded-2xl border border-[#E2E8F0] p-4.5 shadow-xs flex flex-col justify-between"
                >
                  <div>
                    {/* Header Row: Badge Icon & Points */}
                    <div className="flex items-start justify-between gap-2.5 mb-3">
                      <div className={`w-10 h-10 rounded-xl ${styling.bg} ${styling.text} border ${styling.border} flex items-center justify-center shrink-0`}>
                        <BadgeIcon className="w-5 h-5" />
                      </div>
                      
                      {points > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold">
                          <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                          +{points} Pts
                        </span>
                      ) : (
                        <Badge variant="secondary" className="text-[10px] py-0">
                          {styling.tier}
                        </Badge>
                      )}
                    </div>

                    {/* Title & Description */}
                    <h3 className="font-bold text-sm text-[#172B4D] mb-1 leading-snug">
                      {title}
                    </h3>
                    <p className="text-xs text-[#64748B] leading-relaxed line-clamp-2 mb-3">
                      {description}
                    </p>
                  </div>

                  {/* Footer Row */}
                  <div className="pt-2.5 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
                    <span className="flex items-center gap-1 font-medium">
                      <Calendar className="w-3 h-3 text-slate-400" />
                      {dateEarned ? new Date(dateEarned).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Verified Award'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#0D9488] font-bold">
                      <CheckCircle2 className="w-3 h-3" /> Completed
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. Certificates Callout Card */}
      <div className="bg-[#F8F9FF] rounded-2xl border border-[#E2E8F0] p-4.5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white border border-[#E2E8F0] text-[#142B4A] flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5 text-[#0D9488]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-[#172B4D]">Official Donation Certificates Vault</h3>
                <Badge variant="teal" className="text-[10px] py-0">
                  {certificatesCount} Available
                </Badge>
              </div>
              <p className="text-xs text-[#64748B]">
                View and download accredited digital certificates issued by certified blood centres.
              </p>
            </div>
          </div>

          <Link to="/donor/certificates" className="shrink-0">
            <Button variant="primary" size="sm" className="gap-1.5 text-xs h-8 px-3">
              Open Vault <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Achievements;