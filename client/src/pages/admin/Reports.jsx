import React, { useState, useEffect, useCallback } from 'react';
import { 
  getInventoryReport, getDonationReport, getBloodRequestReport, 
  getEmergencyRequestReport, getTransferReport, getDonorReport,
  getCampReport, getHospitalReport, getMonetaryDonationReport, getAchievementReport 
} from '../../features/reporting/services/reportingApi';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { toast } from '../../components/ui/Toast';
import { BarChart3, Filter, Download, RefreshCw, ShieldAlert } from 'lucide-react';

const REPORT_TYPES = [
  { id: 'inventory', name: 'Inventory Summary Report', fn: getInventoryReport },
  { id: 'donations', name: 'Blood Donations Activity Report', fn: getDonationReport },
  { id: 'blood-requests', name: 'Hospital Blood Requests Report', fn: getBloodRequestReport },
  { id: 'emergency', name: 'Emergency STAT Requests Report', fn: getEmergencyRequestReport },
  { id: 'transfers', name: 'Inter-Branch Stock Transfers Report', fn: getTransferReport },
  { id: 'donors', name: 'Voluntary Donor Registry Report', fn: getDonorReport },
  { id: 'camps', name: 'Donation Camps Report', fn: getCampReport },
  { id: 'hospitals', name: 'Enrolled Hospitals Directory Report', fn: getHospitalReport },
  { id: 'monetary', name: 'Monetary Contributions Report', fn: getMonetaryDonationReport },
  { id: 'achievements', name: 'Donor Milestones Report', fn: getAchievementReport }
];

export default function Reports() {
  const [activeReport, setActiveReport] = useState('inventory');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  
  // Date filters
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const fetchReport = useCallback(async () => {
    if (startDate && endDate && new Date(startDate) > new Date(endDate)) {
      toast.error('Start date cannot be after end date');
      return;
    }

    setLoading(true);
    try {
      const params = {};
      if (startDate) params.startDate = new Date(startDate).toISOString();
      if (endDate) params.endDate = new Date(endDate).toISOString();

      const reportConfig = REPORT_TYPES.find(r => r.id === activeReport);
      const res = await reportConfig.fn(params);
      setData(res.data?.data || null);
    } catch (err) {
      console.error(err);
      toast.error('Failed to compile report from persisted ledger');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [activeReport, startDate, endDate]);

  useEffect(() => {
    fetchReport();
  }, [activeReport]); // eslint-disable-line react-hooks/exhaustive-deps

  const getNormalizedRows = (rawData) => {
    if (!rawData) return [];
    const rawList = Array.isArray(rawData)
      ? rawData
      : (rawData.items || rawData.donations || rawData.requests || rawData.transfers || rawData.donors || []);
    if (!Array.isArray(rawList)) return [];

    return rawList.map(item => {
      if (!item || typeof item !== 'object') return { value: item };
      if (item._id && typeof item._id === 'object') {
        const { _id, ...rest } = item;
        return { ..._id, ...rest };
      }
      return item;
    });
  };

  const sanitizeCsvCell = (val) => {
    let str = String(val ?? '');
    // Neutralize spreadsheet formula injection triggers: =, +, -, @, tab, \r
    if (/^[=\+\-@\t\r]/.test(str)) {
      str = "'" + str;
    }
    return `"${str.replace(/"/g, '""')}"`;
  };

  const handleExportCSV = () => {
    const list = getNormalizedRows(data);
    if (!Array.isArray(list) || list.length === 0) {
      toast.error('No tabular records to export');
      return;
    }

    const headers = Object.keys(list[0]).filter(k => typeof list[0][k] !== 'object' && k !== '__v' && k !== '_id');
    if (headers.length === 0) {
      toast.error('Data format does not support direct CSV serialisation');
      return;
    }

    const csvContent = [
      headers.map(sanitizeCsvCell).join(','),
      ...list.map(row => headers.map(h => sanitizeCsvCell(row[h])).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `bloodcare-${activeReport}-report-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Report successfully exported to CSV');
  };

  const renderMetrics = () => {
    if (!data?.metrics && !data?.summary) return null;
    const metrics = data.metrics || data.summary;
    
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {Object.entries(metrics).map(([key, value]) => {
          if (typeof value === 'object') return null;
          return (
            <div key={key} className="bg-[#F5F7FA] p-4 rounded-xl border border-[#E2E8F0]">
              <p className="text-xs text-[#64748B] uppercase font-bold tracking-wider mb-1">
                {key.replace(/([A-Z])/g, ' $1').trim()}
              </p>
              <p className="text-2xl font-bold text-[#142B4A]">{String(value)}</p>
            </div>
          );
        })}
      </div>
    );
  };

  const renderDataList = () => {
    const list = getNormalizedRows(data);
    if (!Array.isArray(list) || list.length === 0) {
      return (
        <div className="py-12 border-t border-[#E2E8F0] mt-6">
          <EmptyState 
            icon={BarChart3} 
            title="No data" 
            description="No records found for this report period." 
          />
        </div>
      );
    }

    const headers = Object.keys(list[0]).filter(k => typeof list[0][k] !== 'object' && k !== '__v' && k !== '_id');

    return (
      <div className="mt-6 border border-[#E2E8F0] rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
            <thead className="bg-[#F5F7FA] text-[#64748B] font-semibold text-xs uppercase tracking-wider">
              <tr>
                {headers.map(h => (
                  <th key={h} className="px-5 py-3.5">
                    {h.replace(/([A-Z])/g, ' $1').trim()}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-[#172B4D] bg-white">
              {list.map((item, idx) => (
                <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                  {headers.map(h => (
                    <td key={h} className="px-5 py-3.5 text-xs">
                      {String(item[h] ?? '—')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const activeReportObj = REPORT_TYPES.find(r => r.id === activeReport);
  const dataRowsCount = getNormalizedRows(data).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-[#E2E8F0]">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-[#142B4A]">Platform Reports & Analytics</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-teal-50 text-[#0D9488] font-semibold border border-teal-200">
              Persisted Data Only
            </span>
          </div>
          <p className="text-sm text-[#64748B] mt-1">
            Query verified operational logs, blood bank inventory distributions and requisition trends.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {dataRowsCount > 0 && (
            <Button 
              variant="outline" 
              onClick={handleExportCSV}
              className="border-[#0D9488] text-[#0D9488] hover:bg-teal-50"
            >
              <Download className="w-4 h-4 mr-2" /> Export to CSV
            </Button>
          )}
          <Button 
            onClick={fetchReport} 
            isLoading={loading}
            className="bg-[#142B4A] hover:bg-[#1a385f] text-white"
          >
            <RefreshCw className="w-4 h-4 mr-2" /> Refresh Report
          </Button>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        {/* Configuration Sidebar */}
        <div className="w-full lg:w-80 shrink-0 space-y-4">
          <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] shadow-sm space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-[#E2E8F0]">
              <Filter className="w-4 h-4 text-[#0D9488]" />
              <h2 className="text-sm font-bold text-[#142B4A]">Report Parameters</h2>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Select Domain *</label>
              <select
                value={activeReport}
                onChange={(e) => setActiveReport(e.target.value)}
                className="w-full h-10 px-3 py-2 text-xs bg-[#F5F7FA] border border-[#E2E8F0] rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
              >
                {REPORT_TYPES.map(r => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
            </div>

            <div className="pt-1">
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">Start Date</label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="text-xs bg-[#F5F7FA]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1">End Date</label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="text-xs bg-[#F5F7FA]"
              />
            </div>

            <div className="pt-2">
              <Button 
                onClick={fetchReport} 
                isLoading={loading}
                className="w-full bg-[#0D9488] hover:bg-[#0b7a6f] text-white text-xs font-semibold"
              >
                Compile Report
              </Button>
            </div>
          </div>

          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs text-slate-600 space-y-1.5">
            <div className="flex items-center gap-1.5 font-bold text-[#142B4A]">
              <ShieldAlert className="w-4 h-4 text-slate-500" />
              <span>Data Integrity Policy</span>
            </div>
            <p>
              Metrics are calculated dynamically from immutable MongoDB event logs. No simulated projections or unverified external claims are rendered.
            </p>
          </div>
        </div>

        {/* Output Main View */}
        <div className="flex-1 min-w-0">
          <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm p-6 min-h-[480px]">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-[#E2E8F0]">
              <div>
                <h3 className="text-base font-bold text-[#142B4A]">{activeReportObj?.name}</h3>
                <p className="text-xs text-[#64748B]">
                  {startDate || endDate 
                    ? `Window: ${startDate || 'Earliest'} to ${endDate || 'Current'}` 
                    : 'Displaying complete chronological records'}
                </p>
              </div>
              {dataRowsCount > 0 && (
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-[#172B4D]">
                  {dataRowsCount} Records
                </span>
              )}
            </div>

            {loading ? (
              <div className="py-24 flex justify-center items-center">
                <LoadingSpinner text="Aggregating records from database..." />
              </div>
            ) : data && dataRowsCount > 0 ? (
              <div>
                {renderMetrics()}
                {renderDataList()}
              </div>
            ) : data && dataRowsCount === 0 ? (
              <div className="py-20 flex flex-col items-center justify-center text-center p-6">
                <div className="w-12 h-12 rounded-xl bg-slate-100 text-[#64748B] flex items-center justify-center mb-3">
                  <BarChart3 className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-[#142B4A]">No data</h4>
                <p className="text-xs text-[#64748B] max-w-sm mt-1">
                  No verified records match the chosen criteria for <span className="font-semibold text-[#172B4D]">{activeReportObj?.name}</span>. Try broadening the date range or choosing another domain.
                </p>
                <div className="mt-4 p-3 bg-slate-50 border border-slate-200 rounded-lg text-[11px] text-[#64748B] max-w-md">
                  💡 <span className="font-semibold text-[#142B4A]">Export Availability:</span> The <strong>Export to CSV</strong> button enables automatically as soon as tabular rows are compiled from persisted system events.
                </div>
              </div>
            ) : (
              <div className="py-20 flex flex-col items-center justify-center text-center p-6">
                <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-200 text-[#0D9488] flex items-center justify-center mb-3">
                  <BarChart3 className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-[#142B4A]">Ready to Generate Report</h4>
                <p className="text-xs text-[#64748B] max-w-md mt-1">
                  Select a domain from the sidebar parameters (Donation Trends, Inventory Distribution, Requisition Fulfillment, Blood Bank Activity, or Audit Log) and click <strong className="text-[#142B4A]">Compile Report</strong> to aggregate live data.
                </p>
                <div className="mt-4 p-3 bg-slate-50 border border-slate-200 rounded-lg text-[11px] text-[#64748B] max-w-md text-left space-y-1">
                  <p className="font-semibold text-[#142B4A]">Export & Compliance Notes:</p>
                  <ul className="list-disc list-inside space-y-0.5 text-slate-600">
                    <li>Reports are generated directly from immutable database records.</li>
                    <li>One-click CSV export with spreadsheet formula sanitization is available for all compiled datasets.</li>
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
