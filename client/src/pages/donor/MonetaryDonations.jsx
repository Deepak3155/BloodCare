import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { 
  getMonetaryDonations, 
  createMonetaryDonation, 
  initiatePayment, 
  verifyPayment 
} from '../../features/monetaryDonations/services/monetaryDonationApi';
import { Table, TableBody, TableCell, TableHeader, TableRow } from '../../components/ui/Table';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Modal } from '../../components/ui/Modal';
import { 
  PlusSquare, 
  Heart, 
  ShieldCheck, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  CreditCard,
  AlertTriangle
} from 'lucide-react';
import { toast } from '../../components/ui/Toast';
import useAuthStore from '../../store/authStore';
import { useRazorpay } from '../../hooks/useRazorpay';

const PURPOSE_LABELS = {
  'GENERAL_FUND': 'General Blood Bank Operations',
  'EQUIPMENT': 'Medical Equipment & Cold Storage',
  'RESEARCH': 'Testing & Component Research',
  'CAMPAIGN': 'Voluntary Donor Awareness Campaigns'
};

const MonetaryDonations = () => {
  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [processing, setProcessing] = useState(false);
  
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('INR');
  const [purpose, setPurpose] = useState('GENERAL_FUND');
  
  const isRazorpayLoaded = useRazorpay();
  const { user } = useAuthStore();
  const razorpayKey = import.meta.env.VITE_RAZORPAY_KEY_ID || 'rzp_test_public_key';

  const loadDonations = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getMonetaryDonations();
      setDonations(res.data?.data?.items || res.data?.data?.donations || []);
    } catch (err) { 
      console.error(err);
      toast.error('Failed to load donation history');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDonations();
  }, [loadDonations]);

  const handleDonate = async (e) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (!amount || isNaN(numAmount) || numAmount <= 0) {
      toast.error('Please enter a valid amount');
      return;
    }

    if (!razorpayKey) {
      toast.error('Payment gateway configuration is missing in this environment');
      return;
    }
    
    if (!isRazorpayLoaded) {
      toast.error('Payment gateway is still loading. Please try again in a moment.');
      return;
    }

    setProcessing(true);
    let donationId = null;

    try {
      // 1. Create Donation (amount converted to smallest integer currency unit: paise or cents)
      const donationPayload = {
        amount: Math.round(numAmount * 100),
        currency,
        purpose
      };
      
      const createRes = await createMonetaryDonation(donationPayload);
      donationId = createRes.data.data._id;
      
      // 2. Initiate Payment order on backend
      const initRes = await initiatePayment(donationId);
      const { transaction, providerData } = initRes.data.data;
      
      // 3. Configure Razorpay Checkout
      const options = {
        key: razorpayKey,
        amount: providerData.amount, 
        currency: providerData.currency || currency,
        name: 'BloodCare Transfusion Network',
        description: `Fund Donation - ${PURPOSE_LABELS[purpose] || purpose}`,
        order_id: providerData.id || providerData.providerOrderId,
        prefill: {
          name: user ? `${user.firstName || ''} ${user.lastName || ''}`.trim() : undefined,
          email: user?.email || undefined,
          contact: user?.phone || undefined
        },
        theme: {
          color: '#0D9488'
        },
        handler: async function (response) {
          try {
            toast.info('Verifying payment signature with server...');
            // 4. Send callback to server-side cryptographic signature verification endpoint
            await verifyPayment(transaction.transactionId, {
              providerOrderId: response.razorpay_order_id,
              providerPaymentId: response.razorpay_payment_id,
              providerSignature: response.razorpay_signature
            });
            
            toast.success('Payment successful!');
            setIsModalOpen(false);
            setAmount('');
            loadDonations();
          } catch (verifyErr) {
            console.error('Payment verification failed:', verifyErr);
            toast.error(verifyErr.response?.data?.message || 'Payment verification failed');
            loadDonations();
          } finally {
            setProcessing(false);
          }
        },
        modal: {
          ondismiss: function() {
            setProcessing(false);
            toast.info('Payment was cancelled.');
            loadDonations();
          }
        }
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', function (failRes) {
        setProcessing(false);
        toast.error(`Payment Failed: ${failRes.error?.description || 'Transaction declined'}`);
        loadDonations();
      });
      rzp.open();
    } catch (err) {
      console.error('Donation initiation failed:', err);
      toast.error(err.response?.data?.message || 'Could not initiate donation payment');
      setProcessing(false);
    }
  };

  const formatCurrencyAmount = (amountInSmallestUnit, curr) => {
    const val = (amountInSmallestUnit / 100);
    if (curr === 'INR') {
      return `₹${val.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    if (curr === 'USD') {
      return `$${val.toFixed(2)}`;
    }
    return `${curr} ${val.toFixed(2)}`;
  };

  const getStatusBadge = (status) => {
    if (status === 'COMPLETED' || status === 'SUCCESS') {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle2 className="w-3 h-3 mr-1" /> COMPLETED
        </span>
      );
    }
    if (status === 'FAILED') {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
          <AlertCircle className="w-3 h-3 mr-1" /> FAILED
        </span>
      );
    }
    if (status === 'PENDING') {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
          <Clock className="w-3 h-3 mr-1" /> PENDING
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
        {status}
      </span>
    );
  };

  // Lifetime contribution statistics
  const totalCompletedAmount = useMemo(() => {
    return donations
      .filter(d => d.status === 'COMPLETED' || d.status === 'SUCCESS')
      .reduce((sum, d) => sum + (d.amount || 0), 0);
  }, [donations]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[360px] p-12">
        <LoadingSpinner size="lg" text="Loading financial donation records..." />
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-12 max-w-5xl mx-auto">
      {/* Header Banner */}
      <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#0D9488] flex items-center justify-center shrink-0 border border-teal-100">
            <Heart className="w-5 h-5 fill-[#0D9488]" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#172B4D] tracking-tight">
              Financial Contributions
            </h1>
            <p className="text-xs text-[#64748B] mt-0.5">
              Support cold-chain storage equipment, donor awareness drives, and emergency logistics
            </p>
          </div>
        </div>
        
        <Button 
          onClick={() => setIsModalOpen(true)} 
          variant="teal"
          size="sm"
          className="font-bold gap-1.5 text-xs h-9 shrink-0"
        >
          <PlusSquare className="w-4 h-4" /> Make a Donation
        </Button>
      </div>

      {/* Integration Environment Status Banner */}
      {!razorpayKey && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <strong className="block font-bold">Payment Gateway Notice: Development Mode</strong>
            <span>
              Live Razorpay checkout requires production API credentials (<code className="px-1 py-0.5 bg-amber-100 rounded font-mono">VITE_RAZORPAY_KEY_ID</code>).
            </span>
          </div>
        </div>
      )}

      {/* Financial Summary Bento Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="bg-white p-4 rounded-2xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">Total Contributions</span>
          <div className="my-2">
            <span className="text-2xl font-bold text-[#172B4D] tracking-tight">
              {formatCurrencyAmount(totalCompletedAmount, 'INR')}
            </span>
            <p className="text-[11px] text-[#64748B] mt-0.5">Verified fulfilled payments</p>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] text-[10px] text-[#0D9488] font-bold">
            Tax Deductible Receipt Available
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">Donation Sessions</span>
          <div className="my-2">
            <span className="text-2xl font-bold text-[#172B4D] tracking-tight">{donations.length}</span>
            <p className="text-[11px] text-[#64748B] mt-0.5">Initiated transaction records</p>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] text-[10px] text-[#64748B]">
            All transactions audited on server
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">Security Architecture</span>
          <div className="my-2">
            <span className="text-sm font-bold text-[#0D9488] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#0D9488]" /> Server HMAC-SHA256
            </span>
            <p className="text-[11px] text-[#64748B] mt-0.5">
              Signatures validated server-side; zero card storage
            </p>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] text-[10px] text-[#64748B]">
            Razorpay Gateway Integrated
          </div>
        </div>
      </div>

      {/* Donation History Table */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs overflow-hidden">
        <div className="p-4 border-b border-[#E2E8F0] flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#172B4D]">Payment History</h2>
            <p className="text-[11px] text-[#64748B]">Audited records of your financial support</p>
          </div>
          <span className="text-[11px] font-semibold text-[#64748B] bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
            {donations.length} {donations.length === 1 ? 'Record' : 'Records'}
          </span>
        </div>
        
        {donations.length === 0 ? (
          <div className="py-8 text-center max-w-sm mx-auto">
            <div className="w-10 h-10 rounded-xl bg-slate-50 text-slate-400 flex items-center justify-center mx-auto mb-2 border border-slate-200">
              <CreditCard className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-[#172B4D]">No Financial Contributions Yet</h3>
            <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
              Your financial contributions directly support regional blood bank operations, testing reagents, and mobile donation drives.
            </p>
            <Button 
              onClick={() => setIsModalOpen(true)} 
              variant="teal" 
              size="sm" 
              className="mt-3 gap-1.5 text-xs h-8"
            >
              <PlusSquare className="w-3.5 h-3.5" /> Make First Contribution
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table className="w-full text-left text-xs border-collapse">
              <TableHeader>
                <tr className="border-b border-[#E2E8F0] text-[#64748B] font-bold uppercase tracking-wider bg-slate-50/50">
                  <th className="py-2.5 px-4">Transaction Code</th>
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4">Amount</th>
                  <th className="py-2.5 px-4">Purpose</th>
                  <th className="py-2.5 px-4 text-right">Status</th>
                </tr>
              </TableHeader>
              <TableBody className="divide-y divide-[#E2E8F0]">
                {donations.map((d, i) => (
                  <TableRow key={d._id || i} className="hover:bg-slate-50/70 transition-colors">
                    <TableCell className="py-2.5 px-4 font-mono font-bold text-[#142B4A]">
                      {d.donationCode || (d._id ? `#${d._id.slice(-8).toUpperCase()}` : '—')}
                    </TableCell>
                    <TableCell className="py-2.5 px-4 text-[#64748B]">
                      {d.createdAt ? new Date(d.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}
                    </TableCell>
                    <TableCell className="py-2.5 px-4 font-bold text-[#172B4D]">
                      {formatCurrencyAmount(d.amount, d.currency)}
                      <span className="text-[10px] text-[#64748B] font-semibold ml-1 uppercase">
                        {d.currency}
                      </span>
                    </TableCell>
                    <TableCell className="py-2.5 px-4">
                      <span className="text-[11px] text-[#172B4D]">
                        {PURPOSE_LABELS[d.purpose] || d.purpose?.replace(/_/g, ' ') || 'General Fund'}
                      </span>
                    </TableCell>
                    <TableCell className="py-2.5 px-4 text-right">
                      {getStatusBadge(d.status)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* Donation Modal */}
      <Modal 
        isOpen={isModalOpen} 
        onClose={() => !processing && setIsModalOpen(false)}
        title="Make a Monetary Donation"
      >
        <form onSubmit={handleDonate} className="space-y-5 pt-2">
          {/* Security notice */}
          <div className="bg-teal-50/80 p-3.5 rounded-xl border border-teal-100 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#0D9488] shrink-0 mt-0.5" />
            <div className="text-xs">
              <p className="font-bold text-[#172B4D]">Payment Gateway Security Notice</p>
              <p className="text-[#64748B] mt-0.5">
                Payments are processed via Razorpay. Order verification is cryptographically confirmed on our secure backend before any donation receipt is generated.
              </p>
            </div>
          </div>

          {!razorpayKey && (
            <div className="bg-amber-50 p-3 rounded-xl border border-amber-200 text-amber-800 text-xs">
              <strong>Notice:</strong> Razorpay merchant key is not configured in this environment. Live transactions cannot proceed.
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label htmlFor="amount-input" className="block text-xs font-bold text-[#64748B] uppercase tracking-wider mb-2">
                Donation Amount *
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B] font-bold text-sm">
                  {currency === 'INR' ? '₹' : '$'}
                </span>
                <Input 
                  id="amount-input"
                  type="number" 
                  min="1" 
                  step="0.01" 
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  disabled={processing}
                  placeholder={currency === 'INR' ? '500' : '50.00'}
                  className="pl-8 rounded-xl border-[#E2E8F0] focus:border-[#0D9488] focus:ring-[#0D9488] py-2.5 font-bold text-base text-[#172B4D]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="currency-select" className="block text-xs font-bold text-[#64748B] uppercase tracking-wider mb-2">
                Currency *
              </label>
              <Select
                id="currency-select"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                disabled={processing}
                className="rounded-xl border-[#E2E8F0] focus:border-[#0D9488] focus:ring-[#0D9488] py-2.5 font-semibold text-xs text-[#172B4D]"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
              </Select>
            </div>
          </div>
          
          <div>
            <label htmlFor="purpose-select" className="block text-xs font-bold text-[#64748B] uppercase tracking-wider mb-2">
              Donation Purpose
            </label>
            <Select 
              id="purpose-select"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              disabled={processing}
              className="rounded-xl border-[#E2E8F0] focus:border-[#0D9488] focus:ring-[#0D9488] py-2.5 font-medium text-xs text-[#172B4D]"
            >
              <option value="GENERAL_FUND">General Blood Bank Operations</option>
              <option value="EQUIPMENT">Medical Equipment & Cold Storage</option>
              <option value="RESEARCH">Testing & Component Separation Research</option>
              <option value="CAMPAIGN">Voluntary Donor Awareness Campaigns</option>
            </Select>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-[#E2E8F0]">
            <Button 
              type="button" 
              variant="outline" 
              size="sm"
              onClick={() => setIsModalOpen(false)}
              disabled={processing}
              className="rounded-xl font-bold px-5"
            >
              Cancel
            </Button>
            <Button 
              type="submit" 
              variant="teal"
              size="sm"
              disabled={processing || !amount}
              isLoading={processing}
              className="rounded-xl font-bold px-6 shadow-xs"
            >
              {processing ? 'Processing...' : 'Proceed to Payment'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default MonetaryDonations;
