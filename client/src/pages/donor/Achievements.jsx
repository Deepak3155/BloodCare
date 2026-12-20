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
      <div className="flex flex-col items-center justify-center min-h-[360px] p-12">
        <LoadingSpinner size="lg" text="Loading donor milestones & recognition..." />
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-[1400px] w-full pb-8">
      {/* 1. Header Hero Card matching Dashboard */}
      <div className="rounded-xl bg-white border border-[#E2E8F0] p-4 sm:p-4.5 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center shrink-0 shadow-xs">
              <Trophy className="w-6 h-6" />
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-[#172B4D] tracking-tight">
                  Donor Impact & Honors
                </h1>
                <Badge variant="teal" className="text-[10px] py-0.5">
                  Recognition Registry
                </Badge>
              </div>
              <p className="text-xs text-[#64748B] mt-0.5 font-medium">
                Verified clinical achievements and recognition honors awarded for voluntary life-saving contributions
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {/* Impact Points Pill */}
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50/80 border border-amber-200/80">
              <div className="w-6 h-6 rounded-lg bg-amber-400 text-slate-900 flex items-center justify-center font-bold">
                <Star className="w-3.5 h-3.5 fill-slate-900" />
              </div>
              <div>
                <span className="text-[9px] font-bold uppercase tracking-wider text-amber-900 block leading-tight">Total Points</span>
                <span className="text-sm font-bold text-[#172B4D]">{totalImpactScore} Pts</span>
              </div>
            </div>

            <Link to="/donor/appointments">
              <Button variant="teal" size="sm" className="gap-1.5 shadow-xs whitespace-nowrap text-xs">
                <Calendar className="w-3.5 h-3.5" /> Book Appointment
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* 2. Four Bento Metric Cards matching Dashboard */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Metric 1: Units Donated */}
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Units Donated</span>
            <div className="w-7 h-7 rounded-lg bg-red-50 text-[#F06464] flex items-center justify-center">
              <Droplet className="w-3.5 h-3.5 fill-[#F06464]" />
            </div>
          </div>
          <div className="my-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold text-[#172B4D] tracking-tight">{totalCompletedDonations}</span>
              <span className="text-xs font-semibold text-[#64748B]">Units</span>
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">Verified whole sessions</p>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Session Record</span>
            <strong className="text-[#142B4A] font-bold">{totalCompletedDonations > 0 ? 'Verified Donor' : 'Initial Registry'}</strong>
          </div>
        </div>

        {/* Metric 2: Badges Earned */}
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Badges Earned</span>
            <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Trophy className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="my-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold text-amber-600 tracking-tight">{earnedBadgesCount}</span>
              <span className="text-xs font-semibold text-[#64748B]">Milestones</span>
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">Unlocked clinical honors</p>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Tier Status</span>
            <strong className="text-amber-600 font-bold">{earnedBadgesCount > 0 ? 'Decorated Donor' : 'Ready to Unlock'}</strong>
          </div>
        </div>

        {/* Metric 3: Certificates */}
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Certificates</span>
            <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#0D9488] flex items-center justify-center">
              <FileText className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="my-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold text-[#0D9488] tracking-tight">{certificatesCount}</span>
              <span className="text-xs font-semibold text-[#64748B]">Awards</span>
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">Accredited recognition vault</p>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Digital Vault</span>
            <Link to="/donor/certificates" className="text-[#0D9488] font-bold hover:underline">View Vault</Link>
          </div>
        </div>

        {/* Metric 4: Lives Impacted */}
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Lives Impacted</span>
            <div className="w-7 h-7 rounded-lg bg-blue-50 text-[#142B4A] flex items-center justify-center">
              <Heart className="w-3.5 h-3.5 fill-[#F06464] text-[#F06464]" />
            </div>
          </div>
          <div className="my-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold text-[#142B4A] tracking-tight">{totalCompletedDonations * 3}</span>
              <span className="text-xs font-semibold text-[#64748B]">Patients</span>
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">Via component fractionation</p>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Fractionation Ratio</span>
            <strong className="text-[#142B4A] font-bold">1 Unit = 3 Lives</strong>
          </div>
        </div>
      </div>

      {/* 3. Milestone Progression Card */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-[#E2E8F0]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-50 text-[#0D9488] flex items-center justify-center">
              <Target className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#172B4D]">Milestone Progression Track</h2>
              <p className="text-xs text-[#64748B]">Automated criteria based on verified donation records</p>
            </div>
          </div>

          <Link to="/donor/appointments">
            <Button variant="teal" size="sm" className="gap-1.5 text-xs h-8 px-3.5 shadow-xs">
              <Calendar className="w-3.5 h-3.5" /> Book Slot
            </Button>
          </Link>
        </div>

        <div className="mt-4">
          {nextMilestone ? (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-[#64748B]">Next Goal:</span>
                  <span className="font-bold text-[#172B4D] text-sm">{nextMilestone.name}</span>
                </div>
                <div className="font-bold text-[#0D9488] bg-teal-50 px-2.5 py-1 rounded-md border border-teal-100">
                  {nextMilestone.donationsNeeded} {nextMilestone.donationsNeeded === 1 ? 'donation' : 'donations'} remaining
                </div>
              </div>

              {/* Progress Track */}
              <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                <div 
                  className="h-full rounded-full bg-[#0D9488] transition-all duration-500 ease-out"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                <span>Current verified contributions: <strong className="text-[#172B4D]">{totalCompletedDonations}</strong></span>
                <span>Target threshold: <strong className="text-[#172B4D]">{totalCompletedDonations + nextMilestone.donationsNeeded} donations</strong></span>
              </div>
            </div>
          ) : totalCompletedDonations > 0 ? (
            <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-teal-50/60 border border-teal-100 text-xs text-[#142B4A]">
              <CheckCircle2 className="w-4 h-4 text-[#0D9488] shrink-0" />
              <span>You have reached all currently configured milestone targets. Thank you for your continued dedication to saving lives.</span>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#172B4D]">
              <Droplet className="w-4 h-4 text-[#F06464] shrink-0" />
              <span>Complete your first voluntary donation to unlock your inaugural badge and begin your recognition score.</span>
            </div>
          )}
        </div>
      </div>

      {/* 4. Earned Badges Section */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs">
        <div className="flex items-center justify-between pb-3.5 border-b border-[#E2E8F0] mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Trophy className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#172B4D]">Earned Badges & Distinctions</h2>
              <p className="text-xs text-[#64748B]">Verified honors linked to your donor profile</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Badge variant="teal" className="text-[10px] py-0.5 px-2.5">
              {achievements.length} Badges
            </Badge>
            <Link to="/donor/donations" className="text-xs font-bold text-[#0D9488] hover:underline flex items-center gap-0.5 ml-2">
              History <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {achievements.length === 0 ? (
          <div className="py-8 text-center max-w-sm mx-auto">
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 border border-amber-100 flex items-center justify-center mx-auto mb-2">
              <Award className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-[#172B4D]">No Milestones Unlocked Yet</h3>
            <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
              Achievements and points are awarded automatically after completing blood and component donation visits.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <Link to="/donor/appointments">
                <Button variant="teal" size="sm" className="gap-1.5 text-xs shadow-xs">
                  <Calendar className="w-3.5 h-3.5" /> Book Appointment
                </Button>
              </Link>
              <Link to="/donor/donations">
                <Button variant="outline" size="sm" className="text-xs">
                  View Past History
                </Button>
              </Link>
            </div>
          </div>
        ) : (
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
                  className="bg-[#F8F9FF] rounded-xl border border-[#E2E8F0] p-3.5 sm:p-4 shadow-2xs flex flex-col justify-between"
                >
                  <div>
                    {/* Header Row: Badge Icon & Points */}
                    <div className="flex items-start justify-between gap-2.5 mb-3">
                      <div className={`w-10 h-10 rounded-xl ${styling.bg} ${styling.text} border ${styling.border} flex items-center justify-center shrink-0 shadow-2xs`}>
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
                      {dateEarned ? new Date(dateEarned).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Verified Award'}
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

      {/* 5. Certificates Callout Card */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-100 text-[#0D9488] flex items-center justify-center shrink-0 shadow-2xs">
              <FileText className="w-5 h-5 text-[#0D9488]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-[#172B4D]">Official Donation Certificates Vault</h3>
                <Badge variant="teal" className="text-[10px] py-0.5">
                  {certificatesCount} Available
                </Badge>
              </div>
              <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed font-medium">
                View and download accredited digital certificates issued by certified blood centres.
              </p>
            </div>
          </div>

          <Link to="/donor/certificates" className="shrink-0">
            <Button variant="teal" size="sm" className="gap-2 text-xs w-full sm:w-auto shadow-xs">
              Open Vault <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Achievements;
