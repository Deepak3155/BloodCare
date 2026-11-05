import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { getMyCertificates } from '../../features/donor/services/donorApi';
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
  ShieldCheck 
} from 'lucide-react';
import { toast } from '../../components/ui/Toast';

const Certificates = () => {
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadCertificates = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getMyCertificates();
      setCertificates(res.data?.data?.certificates || []);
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

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[300px] p-8">
        <LoadingSpinner size="lg" text="Loading certificates vault..." />
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-12 max-w-5xl mx-auto">
      {/* Header Banner */}
      <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#0D9488] flex items-center justify-center shrink-0 border border-teal-100">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-[#172B4D] tracking-tight">Donation Certificates</h1>
              <Badge variant="teal" className="text-[10px] py-0 px-2">
                {certificates.length} On Record
              </Badge>
            </div>
            <p className="text-xs text-[#64748B] mt-0.5">
              Accredited digital certificates of appreciation issued by certified blood centres
            </p>
          </div>
        </div>

        <Link to="/donor/appointments" className="shrink-0">
          <Button variant="teal" size="sm" className="gap-1.5 text-xs font-bold h-9">
            <PlusSquare className="w-4 h-4" /> Book Donation Slot
          </Button>
        </Link>
      </div>

      {/* Main Content */}
      {certificates.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-8 text-center shadow-xs">
          <div className="w-10 h-10 rounded-xl bg-slate-50 text-slate-400 flex items-center justify-center mx-auto mb-2 border border-slate-200">
            <FileText className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-bold text-[#172B4D]">No Certificates Issued Yet</h3>
          <p className="text-xs text-[#64748B] max-w-sm mx-auto mt-1 leading-relaxed">
            Certificates are generated and accredited automatically upon completing voluntary whole blood and component donation visits.
          </p>
          <div className="mt-4">
            <Link to="/donor/appointments">
              <Button variant="teal" size="sm" className="gap-1.5 text-xs h-8">
                <PlusSquare className="w-3.5 h-3.5" /> Schedule Your First Donation
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {certificates.map((cert) => {
            const certCode = cert.certificateCode || cert._id?.slice(-10).toUpperCase() || 'CERT-RECORD';
            const issueDate = cert.issuedAt || cert.createdAt;
            const formattedDate = issueDate ? new Date(issueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Verified Date';

            return (
              <div 
                key={cert._id} 
                className="bg-white rounded-2xl border border-[#E2E8F0] p-4.5 shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-teal-50 text-[#0D9488] flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <span className="font-mono text-xs font-bold text-[#142B4A]">
                        {certCode}
                      </span>
                    </div>

                    <Badge variant={cert.status === 'ISSUED' ? 'success' : 'secondary'} className="text-[10px] py-0 px-2">
                      <CheckCircle2 className="w-3 h-3 mr-1 text-emerald-600" />
                      {cert.status || 'ISSUED'}
                    </Badge>
                  </div>

                  <h3 className="font-bold text-sm text-[#172B4D] mb-1 leading-snug">
                    Certificate of Appreciation
                  </h3>
                  <p className="text-xs text-[#64748B] mb-3 leading-relaxed">
                    Issued for voluntary life-saving contribution to the national blood transfusion reserve.
                  </p>
                </div>

                <div className="pt-3 border-t border-[#E2E8F0] space-y-3">
                  <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                    <span className="flex items-center gap-1 font-medium">
                      <Calendar className="w-3 h-3 text-slate-400" />
                      Issued {formattedDate}
                    </span>
                    <span className="font-semibold text-[#0D9488]">Accredited</span>
                  </div>

                  <Button 
                    variant="outline" 
                    size="sm"
                    className="w-full text-xs font-semibold h-8.5 gap-1.5" 
                    onClick={() => handleDownload(cert)}
                  >
                    {cert.certificateUrl ? (
                      <><Download className="w-3.5 h-3.5" /> Download Certificate</>
                    ) : (
                      <><ExternalLink className="w-3.5 h-3.5" /> View Certificate Record</>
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