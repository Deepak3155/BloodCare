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
  'features/laboratory/services/laboratoryApi.js': `
import api from '../../../services/api';

export const getLabQueue = (params) => api.get('/laboratory/queue', { params });
export const startTesting = (id, data) => api.post(\`/laboratory/units/\${id}/start\`, data);
export const recordResults = (id, data) => api.patch(\`/laboratory/units/\${id}/results\`, data);
export const verifyAndRelease = (id, data) => api.post(\`/laboratory/units/\${id}/verify\`, data);
export const separateComponents = (id, data) => api.post(\`/laboratory/units/\${id}/separate-components\`, data);
`,
  'pages/staff/laboratory/LaboratoryDashboard.jsx': `
import React, { useEffect, useState } from 'react';
import { getLabQueue } from '../../../features/laboratory/services/laboratoryApi';
import { FlaskConical, CheckCircle, AlertCircle, Clock } from 'lucide-react';

const LaboratoryDashboard = () => {
  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadQueue();
  }, []);

  const loadQueue = async () => {
    try {
      const res = await getLabQueue();
      setQueue(res.data.data.items);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="p-6">Loading Laboratory Queue...</div>;

  return (
    <div className="bg-white shadow rounded-lg p-6">
      <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center">
        <FlaskConical className="w-6 h-6 mr-2 text-red-600" />
        Laboratory Processing Queue
      </h2>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Unit Code</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Collection Date</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {queue.map(unit => (
              <tr key={unit._id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-gray-900">{unit.unitCode}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{new Date(unit.collectionDate).toLocaleDateString()}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                  {unit.status === 'QUARANTINED' && <span className="px-2 py-1 bg-yellow-100 text-yellow-800 rounded">Quarantined</span>}
                  {unit.status === 'TESTING' && <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded">In Testing</span>}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                   <a href={\`/staff/laboratory/\${unit._id}\`} className="text-red-600 hover:text-red-900">Process Unit</a>
                </td>
              </tr>
            ))}
            {queue.length === 0 && (
              <tr>
                <td colSpan="4" className="px-6 py-10 text-center text-gray-500">No units in queue</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
export default LaboratoryDashboard;
`,
  'pages/staff/laboratory/LabUnitDetail.jsx': `
import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { startTesting, recordResults, verifyAndRelease } from '../../../features/laboratory/services/laboratoryApi';

// A placeholder detailed component, since full integration needs dynamic data fetching which is mocked here for UI purposes
const LabUnitDetail = () => {
  const { id } = useParams();
  const [step, setStep] = useState(1);
  const [bloodGroup, setBloodGroup] = useState('O_POSITIVE');

  const handleStart = async () => {
    try {
      await startTesting(id, { sampleCode: 'SMP-' + Date.now() });
      setStep(2);
    } catch(e) { alert(e.response?.data?.message || 'Error'); }
  };

  const handleRecord = async () => {
    try {
      await recordResults(id, {
        bloodGroupResult: bloodGroup,
        rhResult: bloodGroup.includes('POSITIVE') ? 'POSITIVE' : 'NEGATIVE',
        overallResult: 'PASSED'
      });
      setStep(3);
    } catch(e) { alert(e.response?.data?.message || 'Error'); }
  };

  const handleVerify = async () => {
    try {
      await verifyAndRelease(id, { verificationStatus: 'VERIFIED' });
      alert('Unit verified and released successfully!');
      window.location.href = '/staff/laboratory';
    } catch(e) { alert(e.response?.data?.message || 'Error'); }
  };

  return (
    <div className="bg-white shadow rounded-lg p-6 max-w-3xl mx-auto">
      <h2 className="text-2xl font-bold text-gray-800 mb-6">Unit Processing</h2>
      
      {step === 1 && (
        <div>
          <p className="mb-4 text-gray-600">Unit is currently QUARANTINED. Start testing to generate a sample code and begin lab processing.</p>
          <button onClick={handleStart} className="bg-blue-600 text-white px-6 py-2 rounded">Start Testing</button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <p className="font-bold">Record Results</p>
          <div>
            <label className="block text-sm font-medium">Detected Blood Group</label>
            <select value={bloodGroup} onChange={e => setBloodGroup(e.target.value)} className="w-full p-2 border rounded">
              <option value="O_POSITIVE">O+</option>
              <option value="O_NEGATIVE">O-</option>
              <option value="A_POSITIVE">A+</option>
              <option value="B_POSITIVE">B+</option>
              <option value="AB_POSITIVE">AB+</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium">TTI Screening (HIV, HBV, HCV, Syphilis, Malaria)</label>
            <select className="w-full p-2 border rounded bg-green-50">
              <option>All Non-Reactive (PASSED)</option>
            </select>
          </div>
          <button onClick={handleRecord} className="bg-green-600 text-white px-6 py-2 rounded">Save Results</button>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <p className="font-bold text-red-600">Verification Required</p>
          <p className="text-sm text-gray-600">Another staff member must review these results before releasing the unit to inventory.</p>
          <button onClick={handleVerify} className="bg-indigo-600 text-white px-6 py-2 rounded">Verify & Release</button>
        </div>
      )}
    </div>
  );
};
export default LabUnitDetail;
`,
  'pages/staff/laboratory/ComponentSeparation.jsx': `
import React, { useState } from 'react';
import { separateComponents } from '../../../features/laboratory/services/laboratoryApi';

const ComponentSeparation = () => {
  const [unitId, setUnitId] = useState('');
  const [prbc, setPrbc] = useState(true);
  const [plasma, setPlasma] = useState(true);
  const [result, setResult] = useState(null);

  const handleSeparate = async (e) => {
    e.preventDefault();
    try {
      const components = [];
      if (prbc) components.push({ componentType: 'RED_BLOOD_CELLS', volume: 250 });
      if (plasma) components.push({ componentType: 'PLASMA', volume: 200 });

      const res = await separateComponents(unitId, { components });
      setResult(res.data.data.components);
    } catch(e) {
      alert(e.response?.data?.message || 'Separation failed');
    }
  };

  return (
    <div className="bg-white shadow rounded-lg p-6 max-w-3xl mx-auto">
      <h2 className="text-2xl font-bold text-gray-800 mb-6">Component Separation</h2>
      
      {!result ? (
        <form onSubmit={handleSeparate} className="space-y-4">
          <div>
            <label className="block text-sm font-medium">Parent Unit ID</label>
            <input required type="text" value={unitId} onChange={e => setUnitId(e.target.value)} className="w-full p-2 border rounded" placeholder="Enter released Unit ID" />
          </div>
          <div className="space-y-2">
             <label className="flex items-center space-x-2">
               <input type="checkbox" checked={prbc} onChange={e => setPrbc(e.target.checked)} />
               <span>Packed Red Blood Cells (PRBC) - 250ml</span>
             </label>
             <label className="flex items-center space-x-2">
               <input type="checkbox" checked={plasma} onChange={e => setPlasma(e.target.checked)} />
               <span>Fresh Frozen Plasma (FFP) - 200ml</span>
             </label>
          </div>
          <button type="submit" className="bg-red-600 text-white px-6 py-2 rounded font-bold">Process Separation</button>
        </form>
      ) : (
        <div className="bg-green-50 p-6 rounded border border-green-200">
           <h3 className="text-xl font-bold text-green-800 mb-4">Components Generated Successfully!</h3>
           <ul className="space-y-2">
             {result.map(c => (
               <li key={c.componentCode} className="flex justify-between font-mono bg-white p-2 rounded border">
                 <span>{c.componentType}</span>
                 <span className="font-bold">{c.componentCode}</span>
               </li>
             ))}
           </ul>
           <button onClick={() => setResult(null)} className="mt-6 text-blue-600 underline">Process Another</button>
        </div>
      )}
    </div>
  );
};
export default ComponentSeparation;
`
};

writeFiles(srcDir, files);
console.log('Frontend UI for Laboratory generated.');
