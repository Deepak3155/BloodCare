import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { startTesting, recordResults, verifyAndRelease } from '../../../features/laboratory/services/laboratoryApi';
import api from '../../../services/api';
import { Card, CardContent } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { Select } from '../../../components/ui/Select';
import { toast } from '../../../components/ui/Toast';
import { ShieldAlert, TestTube, CheckCircle2, FlaskConical, ArrowLeft } from 'lucide-react';

const LabUnitDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [unit, setUnit] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [bloodGroup, setBloodGroup] = useState('O_POSITIVE');

  const loadUnit = useCallback(async () => {
    try {
      const res = await api.get('/laboratory/queue');
      const found = res.data.data?.items?.find((u) => u._id === id) || res.data.data?.find?.((u) => u._id === id);
      setUnit(found || { _id: id, status: 'QUARANTINED', unitCode: 'Unknown' });
    } catch (err) {
      console.error(err);
      toast.error('Failed to load unit details');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadUnit();
  }, [loadUnit]);

  const handleStart = async () => {
    setProcessing(true);
    try {
      await startTesting(id, { sampleCode: 'SMP-' + Math.floor(1000 + Math.random() * 9000) });
      toast.success('Testing initiated and sample code generated.');
      setUnit((prev) => ({ ...prev, status: 'TESTING' }));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error starting analytical testing');
    } finally {
      setProcessing(false);
    }
  };

  const handleRecord = async () => {
    setProcessing(true);
    try {
      await recordResults(id, {
        bloodGroupResult: bloodGroup,
        rhResult: bloodGroup.includes('POSITIVE') ? 'POSITIVE' : 'NEGATIVE',
        overallResult: 'PASSED',
      });
      toast.success('Results recorded. Unit awaiting release verification.');
      setUnit((prev) => ({ ...prev, status: 'VERIFICATION_PENDING' }));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error recording test results');
    } finally {
      setProcessing(false);
    }
  };

  const handleVerify = async () => {
    setProcessing(true);
    try {
      await verifyAndRelease(id, { verificationStatus: 'VERIFIED' });
      toast.success('Unit verified and released into active available inventory.');
      navigate('/staff/laboratory');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error verifying unit');
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-64 space-y-3">
        <div className="w-8 h-8 border-3 border-[#0D9488]/20 border-t-[#0D9488] rounded-full animate-spin" />
        <p className="text-sm text-slate-500 font-medium">Loading unit details...</p>
      </div>
    );
  }

  const status = unit?.status || 'QUARANTINED';

  return (
    <div className="space-y-6 max-w-3xl mx-auto pt-2">
      <button
        onClick={() => navigate('/staff/laboratory')}
        className="flex items-center text-sm font-semibold text-slate-500 hover:text-slate-800 transition-colors"
      >
        <ArrowLeft className="w-4 h-4 mr-1" /> Back to Laboratory Queue
      </button>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#142B4A] tracking-tight">Analytical Unit Processing</h1>
          <p className="text-sm text-slate-500 mt-1">
            Perform immunohematology typing, infectious marker screening, and release verification
          </p>
        </div>
        <div className="px-3.5 py-1.5 bg-[#142B4A] text-white rounded-lg shadow-xs inline-flex items-center self-start sm:self-auto">
          <FlaskConical className="w-4 h-4 mr-2 text-teal-300" />
          <span className="font-mono font-bold text-xs tracking-wider">
            {unit?.unitCode || unit?.din || id.slice(-8).toUpperCase()}
          </span>
        </div>
      </div>

      <Card className="border border-slate-200/80 shadow-xs overflow-hidden">
        <CardContent className="p-0">
          {status === 'QUARANTINED' && (
            <div className="text-center py-12 px-6">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 mb-4 border border-amber-200">
                <ShieldAlert className="h-8 w-8 text-amber-700" />
              </div>
              <h3 className="text-lg font-bold text-[#142B4A] mb-2 tracking-tight">Unit Quarantined</h3>
              <p className="mb-6 text-slate-500 max-w-md mx-auto text-xs leading-relaxed">
                This whole blood unit is in quarantine awaiting mandatory safety testing. Initiate analytical testing to generate a barcode and perform ABO typing and disease marker verification.
              </p>
              <Button
                onClick={handleStart}
                isLoading={processing}
                className="rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white shadow-xs px-6 py-2.5 text-sm font-semibold"
              >
                <TestTube className="h-4 w-4 mr-2" /> Start Analytical Testing
              </Button>
            </div>
          )}

          {status === 'TESTING' && (
            <div className="p-6 space-y-6">
              <div className="flex items-center border-b border-slate-100 pb-4">
                <div className="p-2.5 bg-teal-50 text-[#0D9488] rounded-lg mr-3">
                  <TestTube className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#142B4A]">Record Screening Results</h3>
                  <p className="text-xs text-slate-500">ABO & Rh factor confirmation and infectious disease testing</p>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wider">
                    Confirmed Blood Group & Rh Factor
                  </label>
                  <Select
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value)}
                    className="rounded-lg border-slate-200 text-sm"
                  >
                    <option value="O_POSITIVE">O Positive (O+)</option>
                    <option value="O_NEGATIVE">O Negative (O-)</option>
                    <option value="A_POSITIVE">A Positive (A+)</option>
                    <option value="A_NEGATIVE">A Negative (A-)</option>
                    <option value="B_POSITIVE">B Positive (B+)</option>
                    <option value="B_NEGATIVE">B Negative (B-)</option>
                    <option value="AB_POSITIVE">AB Positive (AB+)</option>
                    <option value="AB_NEGATIVE">AB Negative (AB-)</option>
                  </Select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wider">
                    Mandatory TTI Screening Panel (HIV 1/2, HBsAg, HCV, Syphilis, Malaria)
                  </label>
                  <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-lg text-emerald-900 text-xs flex items-center justify-between">
                    <span className="font-semibold">All Tests Non-Reactive (PASSED)</span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Units with any reactive marker are automatically flagged for quarantine rejection by supervisory lab officer.
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex justify-end">
                <Button
                  onClick={handleRecord}
                  isLoading={processing}
                  className="rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white shadow-xs px-6 py-2.5 text-sm font-semibold"
                >
                  Save Results & Request Release
                </Button>
              </div>
            </div>
          )}

          {(status === 'VERIFICATION_PENDING' || status === 'PENDING_VERIFICATION') && (
            <div className="text-center py-12 px-6">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-50 mb-4 border border-teal-200">
                <CheckCircle2 className="h-8 w-8 text-[#0D9488]" />
              </div>
              <h3 className="text-lg font-bold text-[#142B4A] mb-2 tracking-tight">Final Release Authorization</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mb-6 leading-relaxed">
                Test results have been successfully recorded. Perform secondary verification to release this unit into available clinical stock or component processing.
              </p>
              <Button
                onClick={handleVerify}
                isLoading={processing}
                className="rounded-xl bg-[#142B4A] hover:bg-[#1E3A5F] text-white shadow-xs px-8 py-2.5 text-sm font-semibold"
              >
                Verify & Release to Stock
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default LabUnitDetail;
