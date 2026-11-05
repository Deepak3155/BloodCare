import React, { useState, useEffect } from 'react';
import { 
  getInventoryReport, getDonationReport, getBloodRequestReport, 
  getEmergencyRequestReport, getTransferReport, getDonorReport,
  getCampReport, getHospitalReport, getMonetaryDonationReport, getAchievementReport 
} from '../../features/reporting/services/reportingApi';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { toast } from '../../components/ui/Toast';
import { BarChart3, Filter } from 'lucide-react';
import useAuthStore from '../../store/authStore';

const REPORT_TYPES = [
  { id: 'inventory', name: 'Inventory Report', fn: getInventoryReport },
  { id: 'donations', name: 'Donations Report', fn: getDonationReport },
  { id: 'blood-requests', name: 'Blood Requests Report', fn: getBloodRequestReport },
  { id: 'emergency', name: 'Emergency Requests Report', fn: getEmergencyRequestReport },
  { id: 'transfers', name: 'Transfers Report', fn: getTransferReport },
  { id: 'donors', name: 'Donors Report', fn: getDonorReport },
  { id: 'camps', name: 'Donation Camps Report', fn: getCampReport },
  { id: 'hospitals', name: 'Hospitals Report', fn: getHospitalReport },
  { id: 'monetary', name: 'Monetary Donations Report', fn: getMonetaryDonationReport },
  { id: 'achievements', name: 'Achievements Report', fn: getAchievementReport }
];

const Reports = () => {
  const { user } = useAuthStore();
  const [activeReport, setActiveReport] = useState('inventory');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  
  // Filters (valid for backend)
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const fetchReport = async () => {
    setLoading(true);
    try {
      const params = {};
      if (startDate) params.startDate = new Date(startDate).toISOString();
      if (endDate) params.endDate = new Date(endDate).toISOString();
      // Scoping handled by backend

      const reportConfig = REPORT_TYPES.find(r => r.id === activeReport);
      const res = await reportConfig.fn(params);
      setData(res.data.data);
    } catch (err) {
      console.error(err);
      toast.error('Failed to generate report');
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeReport]);

  const renderMetrics = () => {
    if (!data?.metrics && !data?.summary) return null;
    const metrics = data.metrics || data.summary;
    
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {Object.entries(metrics).map(([key, value]) => {
          if (typeof value === 'object') return null; // Skip nested objects for top level summary
          return (
            <div key={key} className="bg-gray-50 p-4 rounded-lg border border-gray-200">
              <p className="text-xs text-gray-500 uppercase font-semibold mb-1">
                {key.replace(/([A-Z])/g, ' $1').trim()}
              </p>
              <p className="text-2xl font-bold text-gray-900">{value}</p>
            </div>
          );
        })}
      </div>
    );
  };

  const renderDataList = () => {
    const list = data?.items || data?.donations || data?.requests || data?.transfers || data?.donors || [];
    if (!Array.isArray(list) || list.length === 0) return (
      <div className="py-12 border-t border-gray-100 mt-6">
        <EmptyState icon={BarChart3} title="No data" description="No records found for this report period." />
      </div>
    );

    // Extract headers from first item (excluding nested objects for simplicity in generic table)
    const headers = Object.keys(list[0]).filter(k => typeof list[0][k] !== 'object' && k !== '__v' && k !== '_id');

    return (
      <div className="mt-6 overflow-x-auto border rounded-lg">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              {headers.map(h => (
                <th key={h} className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {h.replace(/([A-Z])/g, ' $1').trim()}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {list.map((item, idx) => (
              <tr key={idx}>
                {headers.map(h => (
                  <td key={h} className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {String(item[h])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Analytics & Reports</h2>
      </div>

      <div className="flex flex-col md:flex-row gap-6">
        {/* Sidebar Controls */}
        <div className="w-full md:w-1/4 space-y-6">
          <Card>
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-sm flex items-center">
                <Filter className="h-4 w-4 mr-2 text-gray-500" /> Report Configuration
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Select Report</label>
                <Select value={activeReport} onChange={(e) => setActiveReport(e.target.value)}>
                  {REPORT_TYPES.map(r => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </Select>
              </div>
              
              <div className="pt-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
                <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
                <Input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} />
              </div>
              
              <div className="pt-4">
                <Button className="w-full" onClick={fetchReport} isLoading={loading}>
                  Generate Report
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Report Output */}
        <div className="w-full md:w-3/4">
          <Card className="min-h-[500px]">
            <CardHeader className="border-b bg-gray-50 pb-4">
              <CardTitle>
                {REPORT_TYPES.find(r => r.id === activeReport)?.name} Output
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              {loading ? (
                <div className="flex justify-center items-center h-64">
                  <LoadingSpinner text="Compiling report data..." />
                </div>
              ) : data ? (
                <div>
                  {renderMetrics()}
                  {renderDataList()}
                </div>
              ) : (
                <div className="flex justify-center items-center h-64">
                  <EmptyState icon={BarChart3} title="Ready to generate" description="Configure filters and click Generate Report." />
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Reports;
