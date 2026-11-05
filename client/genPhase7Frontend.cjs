const fs = require('fs');
const path = require('path');

const writeFiles = (baseDir, files) => {
  for (const [filename, content] of Object.entries(files)) {
    const fullPath = path.join(baseDir, filename);
    const dir = path.dirname(fullPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(fullPath, content.trim());
  }
};

const srcDir = path.join(__dirname, 'src');

const files = {
  'features/inventory/services/inventoryApi.js': `
import api from '../../../services/api';

export const getInventoryAvailability = (params) => api.get('/inventory/availability', { params });
export const reserveComponent = (requestId, data) => api.post(\`/inventory/requests/\${requestId}/reserve\`, data);
`,
  'features/bloodRequests/services/bloodRequestApi.js': `
import api from '../../../services/api';

export const createBloodRequest = (data) => api.post('/blood-requests', data);
export const getMyBloodRequests = (params) => api.get('/blood-requests', { params });
`,
  'pages/staff/inventory/InventoryDashboard.jsx': `
import React, { useEffect, useState } from 'react';
import { getInventoryAvailability } from '../../../features/inventory/services/inventoryApi';

const InventoryDashboard = () => {
  const [data, setData] = useState({ units: [], components: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadInventory();
  }, []);

  const loadInventory = async () => {
    try {
      const res = await getInventoryAvailability();
      setData(res.data.data);
    } catch(e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="p-6">Loading Inventory...</div>;

  return (
    <div className="bg-white shadow rounded-lg p-6">
      <h2 className="text-2xl font-bold text-gray-800 mb-6">Aggregate Inventory Dashboard</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
         <div>
            <h3 className="font-bold mb-4">Whole Blood Units (AVAILABLE)</h3>
            <ul className="space-y-2">
               {data.units.map((u, i) => (
                  <li key={i} className="flex justify-between bg-red-50 p-2 rounded">
                    <span>{u._id.bloodGroup} ({u._id.rhFactor})</span>
                    <span className="font-bold">{u.count} bags</span>
                  </li>
               ))}
               {data.units.length === 0 && <p className="text-gray-500 text-sm">No units available</p>}
            </ul>
         </div>
         <div>
            <h3 className="font-bold mb-4">Separated Components (AVAILABLE)</h3>
            <ul className="space-y-2">
               {data.components.map((c, i) => (
                  <li key={i} className="flex justify-between bg-blue-50 p-2 rounded">
                    <span>{c._id.bloodGroup} {c._id.componentType}</span>
                    <span className="font-bold">{c.count} bags</span>
                  </li>
               ))}
               {data.components.length === 0 && <p className="text-gray-500 text-sm">No components available</p>}
            </ul>
         </div>
      </div>
    </div>
  );
};
export default InventoryDashboard;
`,
  'pages/hospital/requests/BloodRequestList.jsx': `
import React, { useEffect, useState } from 'react';
import { getMyBloodRequests } from '../../../features/bloodRequests/services/bloodRequestApi';

const BloodRequestList = () => {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadRequests();
  }, []);

  const loadRequests = async () => {
    try {
      const res = await getMyBloodRequests();
      setRequests(res.data.data.items);
    } catch(e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="p-6">Loading requests...</div>;

  return (
    <div className="bg-white shadow rounded-lg p-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800">My Blood Requests</h2>
        <a href="/hospital/requests/create" className="bg-red-600 text-white px-4 py-2 rounded">New Request</a>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Req Code</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Units</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {requests.map(req => (
              <tr key={req._id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-gray-900">{req.requestCode}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{req.bloodGroup} {req.componentType}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{req.unitsRequested}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  <span className="px-2 py-1 bg-yellow-100 text-yellow-800 rounded">{req.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
export default BloodRequestList;
`,
  'pages/hospital/requests/CreateBloodRequest.jsx': `
import React, { useState } from 'react';
import { createBloodRequest } from '../../../features/bloodRequests/services/bloodRequestApi';

const CreateBloodRequest = () => {
  const [form, setForm] = useState({
     patientId: '654321654321654321654321', // mock objectid
     bloodGroup: 'O_POSITIVE',
     rhFactor: 'POSITIVE',
     componentType: 'RED_BLOOD_CELLS',
     unitsRequested: 1,
     urgency: 'ROUTINE',
     requiredBy: new Date().toISOString()
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await createBloodRequest(form);
      alert('Request created successfully');
      window.location.href = '/hospital/requests';
    } catch(err) {
      alert(err.response?.data?.message || 'Error creating request');
    }
  };

  return (
    <div className="bg-white shadow rounded-lg p-6 max-w-2xl mx-auto">
      <h2 className="text-2xl font-bold text-gray-800 mb-6">Create Blood Request</h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium">Blood Group</label>
          <select value={form.bloodGroup} onChange={e => setForm({...form, bloodGroup: e.target.value})} className="w-full p-2 border rounded">
            <option value="O_POSITIVE">O+</option>
            <option value="A_POSITIVE">A+</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium">Component Type</label>
          <select value={form.componentType} onChange={e => setForm({...form, componentType: e.target.value})} className="w-full p-2 border rounded">
            <option value="RED_BLOOD_CELLS">Red Blood Cells</option>
            <option value="PLASMA">Plasma</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium">Units Requested</label>
          <input type="number" min="1" value={form.unitsRequested} onChange={e => setForm({...form, unitsRequested: parseInt(e.target.value)})} className="w-full p-2 border rounded" />
        </div>
        <button type="submit" className="bg-red-600 text-white px-6 py-2 rounded">Submit Request</button>
      </form>
    </div>
  );
};
export default CreateBloodRequest;
`
};

writeFiles(srcDir, files);
console.log('Frontend UI for Phase 7 generated.');
