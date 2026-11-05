import React, { useEffect, useState } from 'react';
import { listDonors } from '../../../features/donor/services/donorApi';
import { Search, Eye } from 'lucide-react';
import { Link } from 'react-router-dom';

const DonorList = () => {
  const [donors, setDonors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [params, setParams] = useState({ page: 1, limit: 10, bloodGroup: '' });
  const [pagination, setPagination] = useState({ total: 0, pages: 1 });

  useEffect(() => {
    loadDonors();
  }, [loadDonors]);

  const loadDonors = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await listDonors(params);
      setDonors(res.data.data.items);
      setPagination(res.data.data.pagination);
    } catch (err) { console.error(err); 
      console.error('Failed to load donors');
    } finally {
      setLoading(false);
    }
  }, [params]);

  const handleSearch = (e) => {
    e.preventDefault();
    setParams({ ...params, page: 1 });
  };

  return (
    <div className="bg-white shadow rounded-lg p-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800">Manage Donors</h2>
      </div>

      <form onSubmit={handleSearch} className="flex gap-4 mb-6">
        <select 
          className="p-2 border rounded"
          value={params.bloodGroup}
          onChange={(e) => setParams({ ...params, bloodGroup: e.target.value })}
        >
          <option value="">All Blood Groups</option>
          <option value="A_POSITIVE">A+</option>
          <option value="A_NEGATIVE">A-</option>
          <option value="B_POSITIVE">B+</option>
          <option value="B_NEGATIVE">B-</option>
          <option value="O_POSITIVE">O+</option>
          <option value="O_NEGATIVE">O-</option>
          <option value="AB_POSITIVE">AB+</option>
          <option value="AB_NEGATIVE">AB-</option>
        </select>
        <button type="submit" className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 flex items-center">
          <Search className="w-4 h-4 mr-2" /> Filter
        </button>
      </form>

      {loading ? (
        <div className="py-10 text-center">Loading...</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Donor Code</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Name</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Blood Group</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Verification</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {donors.map((d) => (
                <tr key={d.id}>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{d.donorCode}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{d.firstName} {d.lastName}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{d.bloodGroup?.replace('_POSITIVE', '+').replace('_NEGATIVE', '-')}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${d.donorStatus === 'ACTIVE' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                      {d.donorStatus}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${d.verificationStatus === 'VERIFIED' ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-800'}`}>
                      {d.verificationStatus}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <Link to={`/admin/donors/${d.id}`} className="text-red-600 hover:text-red-900 flex items-center justify-end">
                      <Eye className="w-4 h-4 mr-1" /> View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-4 flex justify-between items-center text-sm text-gray-600">
            <span>Showing page {pagination.page} of {pagination.pages} (Total: {pagination.total})</span>
            <div className="space-x-2">
              <button 
                disabled={params.page <= 1} 
                onClick={() => setParams({...params, page: params.page - 1})}
                className="px-3 py-1 border rounded disabled:opacity-50"
              >Prev</button>
              <button 
                disabled={params.page >= pagination.pages} 
                onClick={() => setParams({...params, page: params.page + 1})}
                className="px-3 py-1 border rounded disabled:opacity-50"
              >Next</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DonorList;