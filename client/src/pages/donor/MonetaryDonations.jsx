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
import { Badge } from '../../components/ui/Badge';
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
      const transactionId = transaction?.transactionId || transaction?._id;

      // 3. Launch Razorpay Checkout Modal
      const options = {
        key: razorpayKey,
        amount: providerData.amount,
        currency: providerData.currency,
        name: 'BloodCare',
        description: `${PURPOSE_LABELS[purpose] || 'Voluntary Contribution'}`,
        order_id: providerData.providerOrderId || providerData.orderId,
        handler: async function (response) {
          try {
            // Cryptographic server-side HMAC-SHA256 signature verification
            const verifyRes = await verifyPayment(transactionId, {
              providerOrderId: response.razorpay_order_id,
              providerPaymentId: response.razorpay_payment_id,
              providerSignature: response.razorpay_signature
            });

            if (verifyRes.data?.success || verifyRes.data?.data?.transaction?.status === 'SUCCESS') {
              toast.success('Thank you! Your donation was verified and completed successfully.');
              setIsModalOpen(false);
              setAmount('');
              loadDonations();
            } else {
              toast.error(verifyRes.data?.message || 'Payment verification failed');
            }
          } catch (verifyErr) {
            console.error('Verification error:', verifyErr);
            toast.error(verifyErr.response?.data?.message || 'Payment verification failed on server');
          }
        },
        prefill: {
          name: `${user?.firstName || ''} ${user?.lastName || ''}`.trim(),
          email: user?.email || '',
          contact: user?.phone || ''
        },
        theme: {
          color: '#0D9488'
        },
        modal: {
          ondismiss: function () {
            toast.info('Payment checkout closed');
            setProcessing(false);
            loadDonations();
          }
        }
      };

      const razorpay = new window.Razorpay(options);
      razorpay.on('payment.failed', function (resp) {
        console.error('Payment failed event:', resp.error);
        toast.error(`Payment failed: ${resp.error?.description || 'Transaction declined'}`);
        setProcessing(false);
      });
      razorpay.open();
    } catch (err) {
      console.error('Payment processing failed:', err);
      toast.error(err.response?.data?.message || 'Unable to start payment checkout');
      setProcessing(false);
    }
  };

  const formatCurrencyAmount = (val, cur = 'INR') => {
    const numeric = (val || 0) / 100;
    if (cur === 'INR') {
      return `₹${numeric.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    return `$${numeric.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'COMPLETED':
      case 'SUCCESS':
        return (
          <Badge variant="success" className="text-[10px] gap-1 py-0.5">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> COMPLETED
          </Badge>
        );
      case 'PENDING':
      case 'PROCESSING':
        return (
          <Badge variant="teal" className="text-[10px] gap-1 py-0.5">
            <Clock className="w-3 h-3 text-[#0D9488]" /> PENDING
          </Badge>
        );
      case 'FAILED':
      case 'DECLINED':
      case 'CANCELLED':
        return (
          <Badge variant="danger" className="text-[10px] gap-1 py-0.5">
            <AlertCircle className="w-3 h-3 text-[#F06464]" /> {status}
          </Badge>
        );
      default:
        return (
          <Badge variant="secondary" className="text-[10px] py-0.5">
            {status || 'RECORDED'}
          </Badge>
        );
    }
  };

  // Lifetime contribution statistics
  const totalCompletedAmount = useMemo(() => {
    return donations
      .filter(d => d.status === 'COMPLETED' || d.status === 'SUCCESS')
      .reduce((sum, d) => sum + (d.amount || 0), 0);
  }, [donations]);

  const completedTransactionsCount = useMemo(() => {
    return donations.filter(d => d.status === 'COMPLETED' || d.status === 'SUCCESS').length;
  }, [donations]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[360px] p-12">
        <LoadingSpinner size="lg" text="Loading financial donation records..." />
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
              <Heart className="w-6 h-6 fill-[#0D9488]" />
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-[#172B4D] tracking-tight">
                  Financial Contributions
                </h1>
                <Badge variant="teal" className="text-[10px] py-0.5">
                  General Support Fund
                </Badge>
              </div>
              <p className="text-xs text-[#64748B] mt-0.5 font-medium">
                Support cold-chain storage equipment, donor awareness drives, and emergency mobile logistics
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2.5 shrink-0">
            <Button 
              onClick={() => setIsModalOpen(true)} 
              variant="teal"
              size="sm"
              className="gap-1.5 shadow-xs whitespace-nowrap font-bold text-xs"
            >
              <PlusSquare className="w-3.5 h-3.5" /> Make a Donation
            </Button>
          </div>
        </div>
      </div>

      {/* Integration Environment Status Banner */}
      {!razorpayKey && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5 shadow-xs">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <strong className="block font-bold text-xs text-amber-950">Payment Gateway Notice: Development Mode</strong>
            <span className="text-amber-800 text-[11px]">
              Live Razorpay checkout requires production API credentials (<code className="px-1.5 py-0.5 bg-amber-100 rounded font-mono font-semibold">VITE_RAZORPAY_KEY_ID</code>).
            </span>
          </div>
        </div>
      )}

      {/* 2. Four Bento Metric Cards matching Dashboard */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Metric 1: Total Contributions */}
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Total Contributions</span>
            <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#0D9488] flex items-center justify-center">
              <Heart className="w-3.5 h-3.5 fill-[#0D9488]" />
            </div>
          </div>
          <div className="my-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold text-[#0D9488] tracking-tight">
                {formatCurrencyAmount(totalCompletedAmount, 'INR')}
              </span>
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">Verified fulfilled payments</p>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Tax Exemption</span>
            <strong className="text-[#0D9488] font-bold">Tax Deductible 80G</strong>
          </div>
        </div>

        {/* Metric 2: Completed Transactions */}
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Completed Gifts</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="my-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold text-[#172B4D] tracking-tight">{completedTransactionsCount}</span>
              <span className="text-xs font-semibold text-[#64748B]">Sessions</span>
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">Fulfilled monetary transactions</p>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Success Rate</span>
            <strong className="text-emerald-600 font-bold">Verified on Server</strong>
          </div>
        </div>

        {/* Metric 3: Total Initiated */}
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">All Orders</span>
            <div className="w-7 h-7 rounded-lg bg-blue-50 text-[#142B4A] flex items-center justify-center">
              <CreditCard className="w-3.5 h-3.5 text-[#142B4A]" />
            </div>
          </div>
          <div className="my-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold text-[#142B4A] tracking-tight">{donations.length}</span>
              <span className="text-xs font-semibold text-[#64748B]">Records</span>
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">Total transaction history</p>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Audit Trail</span>
            <strong className="text-[#142B4A] font-bold">ACID Logged</strong>
          </div>
        </div>

        {/* Metric 4: Security Architecture */}
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">Payment Security</span>
            <div className="w-7 h-7 rounded-lg bg-slate-100 text-[#142B4A] flex items-center justify-center">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0D9488]" />
            </div>
          </div>
          <div className="my-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-[#142B4A] tracking-tight">HMAC-SHA256</span>
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">Server cryptographic sign-off</p>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Card Storage</span>
            <strong className="text-[#0D9488] font-bold">Zero Storage (PCI-DSS)</strong>
          </div>
        </div>
      </div>

      {/* 3. Donation History Table */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-xs overflow-hidden">
        <div className="p-4 border-b border-[#E2E8F0] flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#172B4D]">Payment History</h2>
            <p className="text-xs text-[#64748B]">Audited records of your financial support</p>
          </div>
          <span className="text-[11px] font-semibold text-[#64748B] bg-slate-100 px-2.5 py-0.5 rounded border border-slate-200">
            {donations.length} {donations.length === 1 ? 'Record' : 'Records'}
          </span>
        </div>
        
        {donations.length === 0 ? (
          <div className="py-10 text-center max-w-sm mx-auto">
            <div className="w-14 h-14 rounded-2xl bg-slate-50 text-slate-400 flex items-center justify-center mx-auto mb-3 border border-slate-200">
              <CreditCard className="w-7 h-7" />
            </div>
            <h3 className="text-base font-bold text-[#172B4D]">No Financial Contributions Yet</h3>
            <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
              Your financial contributions directly support regional blood bank operations, testing reagents, and mobile donation drives.
            </p>
            <Button 
              onClick={() => setIsModalOpen(true)} 
              variant="teal" 
              size="sm" 
              className="mt-4 gap-1.5 text-xs shadow-xs"
            >
              <PlusSquare className="w-3.5 h-3.5" /> Make First Contribution
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table className="w-full text-left text-xs border-collapse">
              <TableHeader>
                <tr className="border-b border-[#E2E8F0] text-[#64748B] font-bold uppercase tracking-wider bg-slate-50/50">
                  <th className="py-3 px-4">Transaction Code</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Purpose</th>
                  <th className="py-3 px-4 text-right">Status</th>
                </tr>
              </TableHeader>
              <TableBody className="divide-y divide-[#E2E8F0]">
                {donations.map((d, i) => (
                  <TableRow key={d._id || i} className="hover:bg-slate-50/70 transition-colors">
                    <TableCell className="py-2.5 px-3.5 font-mono font-bold text-[#142B4A]">
                      {d.donationCode || (d._id ? `#${d._id.slice(-8).toUpperCase()}` : '—')}
                    </TableCell>
                    <TableCell className="py-2.5 px-3.5 text-[#64748B]">
                      {d.createdAt ? new Date(d.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
                    </TableCell>
                    <TableCell className="py-2.5 px-3.5 font-bold text-[#172B4D]">
                      {formatCurrencyAmount(d.amount, d.currency)}
                      <span className="text-[10px] text-[#64748B] font-semibold ml-1 uppercase">
                        {d.currency}
                      </span>
                    </TableCell>
                    <TableCell className="py-2.5 px-3.5">
                      <span className="text-[11px] text-[#172B4D] font-medium">
                        {PURPOSE_LABELS[d.purpose] || d.purpose?.replace(/_/g, ' ') || 'General Fund'}
                      </span>
                    </TableCell>
                    <TableCell className="py-2.5 px-3.5 text-right">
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
