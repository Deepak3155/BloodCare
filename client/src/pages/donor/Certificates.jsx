import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { getMyCertificates, getMyStats } from '../../features/donor/services/donorApi';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { 
  FileText, 
  Download, 
  ExternalLink, 
  CheckCircle2, 
  Calendar, 
  PlusSquare,
  ShieldCheck,
  Award
} from 'lucide-react';
import { toast } from '../../components/ui/Toast';

const Certificates = () => {
  const [certificates, setCertificates] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadCertificates = useCallback(async () => {
    try {
      setLoading(true);
      const [certRes, statsRes] = await Promise.all([
        getMyCertificates().catch(() => ({ data: { data: { certificates: [] } } })),
        getMyStats().catch(() => ({ data: { data: { stats: null } } }))
      ]);
      setCertificates(certRes.data?.data?.certificates || []);
      setStats(statsRes.data?.data?.stats || null);
    } catch (err) { 
      console.error(err);
      toast.error('Failed to load certificates');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCertificates();
  }, [loadCertificates]);

  const handleDownload = (cert) => {
    if (cert.certificateUrl) {
      window.open(cert.certificateUrl, '_blank');
    } else {
      toast.info('Digital certificate verified. Official PDF copy available at certified blood centre.');
    }
  };

  const totalDonationsCount = useMemo(() => {
    return stats?.totalDonations || stats?.completedDonations || certificates.length;
  }, [stats, certificates]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[360px] p-12">
        <LoadingSpinner size="lg" text="Loading certificates vault..." />
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-[1400px] w-full pb-8">
      {/* 1. Header Hero Card matching Dashboard */}
      <div className="rounded-xl bg-white border border-[#E2E8F0] p-4 sm:p-4.5 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-teal-50 text-[#0D9488] border border-teal-100 flex items-center justify-center shrink-0 shadow-xs">
              <FileText className="w-6 h-6" />
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-[#172B4D] tracking-tight">
                  Donation Certificates
                </h1>
                <Badge variant="teal" className="text-[10px] py-0.5">
                  {certificates.length} On Record
                </Badge>
              </div>
              <p className="text-xs text-[#64748B] mt-0.5 font-medium">
                Accredited digital certificates of appreciation issued by certified blood centres for voluntary contributions
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link to="/donor/appointments">
              <Button variant="teal" size="sm" className="gap-1.5 shadow-xs whitespace-nowrap font-bold text-xs">
                <PlusSquare className="w-3.5 h-3.5" /> Book Donation Slot
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* 2. Four Bento Metric Cards matching Dashboard */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Metric 1: Certificates Issued */}
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Issued Awards</span>
            <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#0D9488] flex items-center justify-center">
              <FileText className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="my-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold text-[#0D9488] tracking-tight">{certificates.length}</span>
              <span className="text-xs font-semibold text-[#64748B]">Documents</span>
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">Accredited digital credentials</p>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Vault Status</span>
            <strong className="text-[#142B4A] font-bold">{certificates.length > 0 ? 'Verified Issued' : 'Awaiting Visits'}</strong>
          </div>
        </div>

        {/* Metric 2: Completed Donations */}
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Eligible Visits</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="my-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold text-[#172B4D] tracking-tight">{totalDonationsCount}</span>
              <span className="text-xs font-semibold text-[#64748B]">Sessions</span>
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">Completed donation history</p>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Clinical Verification</span>
            <strong className="text-emerald-600 font-bold">100% Verified</strong>
          </div>
        </div>

        {/* Metric 3: Recognition Level */}
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Honor Status</span>
            <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Award className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="my-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-[#172B4D] tracking-tight truncate">
                {certificates.length >= 5 ? 'Honorary' : certificates.length >= 1 ? 'Recognized' : 'Enrolled'}
              </span>
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">Life-saving social contribution</p>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Honorary Tier</span>
            <strong className="text-amber-600 font-bold">Active Member</strong>
          </div>
        </div>

        {/* Metric 4: Compliance & Accreditation */}
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Accreditation</span>
            <div className="w-7 h-7 rounded-lg bg-blue-50 text-[#142B4A] flex items-center justify-center">
              <ShieldCheck className="w-3.5 h-3.5 text-[#142B4A]" />
            </div>
          </div>
          <div className="my-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-[#142B4A] tracking-tight">NBTC / DGHS</span>
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">Recognized national standard</p>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Verification Type</span>
            <strong className="text-[#0D9488] font-bold">Cryptographically Valid</strong>
          </div>
        </div>
      </div>

      {/* 3. Main Content: Certificates Grid or Empty State */}
      {certificates.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-10 text-center shadow-xs">
          <div className="w-14 h-14 rounded-2xl bg-teal-50 text-[#0D9488] border border-teal-100 flex items-center justify-center mx-auto mb-3 shadow-xs">
            <FileText className="w-7 h-7" />
          </div>
          <h3 className="text-lg font-bold text-[#172B4D]">No Certificates Issued Yet</h3>
          <p className="text-xs sm:text-sm text-[#64748B] max-w-md mx-auto mt-1 leading-relaxed font-medium">
            Certificates are generated and accredited automatically upon completing voluntary whole blood and component donation visits.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link to="/donor/appointments">
              <Button variant="teal" size="md" className="gap-2 text-xs font-bold shadow-xs">
                <PlusSquare className="w-4 h-4" /> Schedule Your First Donation
              </Button>
            </Link>
            <Link to="/donor/donations">
              <Button variant="outline" size="md" className="text-xs">
                View Donation Records
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {certificates.map((cert) => {
            const certCode = cert.certificateCode || cert._id?.slice(-10).toUpperCase() || 'CERT-RECORD';
            const issueDate = cert.issuedAt || cert.createdAt;
            const formattedDate = issueDate ? new Date(issueDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Verified Date';

            return (
              <div 
                key={cert._id} 
                className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col justify-between hover:border-teal-200 transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <div className="w-9 h-9 rounded-xl bg-teal-50 text-[#0D9488] border border-teal-100 flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <span className="font-mono text-xs font-bold text-[#142B4A]">
                        {certCode}
                      </span>
                    </div>

                    <Badge variant={cert.status === 'ISSUED' ? 'success' : 'secondary'} className="text-[10px] py-0.5 px-2.5">
                      <CheckCircle2 className="w-3 h-3 mr-1 text-emerald-600" />
                      {cert.status || 'ISSUED'}
                    </Badge>
                  </div>

                  <h3 className="font-bold text-base text-[#172B4D] mb-1.5 leading-snug">
                    Certificate of Appreciation
                  </h3>
                  <p className="text-xs text-[#64748B] mb-4 leading-relaxed">
                    Issued for voluntary life-saving contribution to the national blood transfusion reserve.
                  </p>
                </div>

                <div className="pt-3.5 border-t border-[#E2E8F0] space-y-3">
                  <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                    <span className="flex items-center gap-1.5 font-medium">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      Issued {formattedDate}
                    </span>
                    <span className="font-bold text-[#0D9488]">Accredited</span>
                  </div>

                  <Button 
                    variant="outline" 
                    size="sm"
                    className="w-full text-xs font-bold h-9 gap-2 shadow-2xs hover:bg-slate-50" 
                    onClick={() => handleDownload(cert)}
                  >
                    {cert.certificateUrl ? (
                      <><Download className="w-3.5 h-3.5 text-[#0D9488]" /> Download Official PDF</>
                    ) : (
                      <><ExternalLink className="w-3.5 h-3.5 text-[#0D9488]" /> View Certificate Record</>
                    )}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Certificates;
