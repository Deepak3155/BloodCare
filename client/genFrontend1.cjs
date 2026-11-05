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
  'features/appointments/services/appointmentApi.js': `
import api from '../../../services/api';

export const createAppointment = (data) => api.post('/appointments', data);
export const getMyAppointments = () => api.get('/appointments/me');
export const updateAppointmentStatus = (id, status, reason) => api.patch(\`/appointments/\${id}/status\`, { status, reason });
export const listAppointments = (params) => api.get('/appointments', { params });
`,
  'features/screening/services/screeningApi.js': `
import api from '../../../services/api';

export const createScreening = (data) => api.post('/screenings', data);
export const recordScreeningDecision = (id, data) => api.patch(\`/screenings/\${id}/decision\`, data);
`,
  'features/donation/services/donationApi.js': `
import api from '../../../services/api';

export const completeCollection = (id, data) => api.patch(\`/donations/\${id}/complete-collection\`, data);
`,
  'pages/donor/Appointments.jsx': `
import React, { useEffect, useState } from 'react';
import { getMyAppointments, createAppointment, updateAppointmentStatus } from '../../features/appointments/services/appointmentApi';
import { Calendar, Clock, MapPin, CheckCircle, XCircle } from 'lucide-react';

const Appointments = () => {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showBooking, setShowBooking] = useState(false);
  const [formData, setFormData] = useState({
    branchId: '65f1a3b8e4b0a1a2b3c4d5e6', // Simulated valid MongoDB ID for phase 5
    appointmentDate: new Date().toISOString().split('T')[0],
    startTime: '10:00'
  });

  useEffect(() => {
    loadAppointments();
  }, []);

  const loadAppointments = async () => {
    try {
      const res = await getMyAppointments();
      setAppointments(res.data.data.appointments);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleBook = async (e) => {
    e.preventDefault();
    try {
      await createAppointment({
        ...formData,
        appointmentDate: new Date(formData.appointmentDate).toISOString()
      });
      setShowBooking(false);
      loadAppointments();
    } catch (e) {
      alert(e.response?.data?.message || 'Booking failed');
    }
  };

  const handleCancel = async (id) => {
    if (confirm('Are you sure you want to cancel this appointment?')) {
      try {
        await updateAppointmentStatus(id, 'CANCELLED', 'Donor requested cancellation');
        loadAppointments();
      } catch (e) {
        alert('Cancellation failed');
      }
    }
  };

  return (
    <div className="bg-white shadow rounded-lg p-6 max-w-5xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800">My Appointments</h2>
        <button onClick={() => setShowBooking(true)} className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 flex items-center">
          <Calendar className="w-4 h-4 mr-2" /> Book Appointment
        </button>
      </div>

      {showBooking && (
        <div className="mb-8 p-6 bg-gray-50 rounded-lg border">
          <h3 className="text-lg font-bold mb-4">Book New Appointment</h3>
          <form onSubmit={handleBook} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Branch (Simulated)</label>
              <select disabled className="w-full p-2 border rounded bg-gray-100">
                <option>Main City Blood Bank</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Date</label>
              <input required type="date" value={formData.appointmentDate} onChange={e => setFormData({...formData, appointmentDate: e.target.value})} className="w-full p-2 border rounded" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Time</label>
              <input required type="time" value={formData.startTime} onChange={e => setFormData({...formData, startTime: e.target.value})} className="w-full p-2 border rounded" />
            </div>
            <div className="col-span-full flex justify-end gap-2 mt-4">
              <button type="button" onClick={() => setShowBooking(false)} className="px-4 py-2 border rounded">Cancel</button>
              <button type="submit" className="bg-red-600 text-white px-6 py-2 rounded hover:bg-red-700">Confirm Booking</button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div className="text-center py-10">Loading...</div>
      ) : appointments.length === 0 ? (
        <div className="text-center py-10 text-gray-500">No appointments found.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {appointments.map(apt => (
            <div key={apt._id} className="border rounded-lg p-4 relative">
              <div className="flex justify-between items-start mb-2">
                <span className={\`text-xs font-bold px-2 py-1 rounded \${apt.status === 'COMPLETED' ? 'bg-green-100 text-green-800' : apt.status === 'CANCELLED' ? 'bg-red-100 text-red-800' : 'bg-blue-100 text-blue-800'}\`}>
                  {apt.status}
                </span>
                {['BOOKED', 'CONFIRMED'].includes(apt.status) && (
                  <button onClick={() => handleCancel(apt._id)} className="text-red-500 hover:text-red-700"><XCircle className="w-5 h-5"/></button>
                )}
              </div>
              <p className="font-bold text-lg mb-1">{new Date(apt.appointmentDate).toLocaleDateString()}</p>
              <p className="text-gray-600 flex items-center text-sm mb-1"><Clock className="w-4 h-4 mr-2"/> {apt.startTime}</p>
              <p className="text-gray-600 flex items-center text-sm"><MapPin className="w-4 h-4 mr-2"/> {apt.branchId?.name || 'Main Branch'}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
export default Appointments;
`,
  'pages/staff/appointments/AppointmentList.jsx': `
import React, { useEffect, useState } from 'react';
import { listAppointments, updateAppointmentStatus } from '../../../features/appointments/services/appointmentApi';
import { createScreening } from '../../../features/screening/services/screeningApi';

const AppointmentList = () => {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAppointments();
  }, []);

  const loadAppointments = async () => {
    try {
      const res = await listAppointments({});
      setAppointments(res.data.data.items);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleAction = async (id, action) => {
    try {
      if (action === 'CHECK_IN') {
        await updateAppointmentStatus(id, 'CHECKED_IN');
      } else if (action === 'SCREENING') {
        await createScreening({ appointmentId: id });
        alert('Screening started! Move to Screening Queue.');
      } else {
        await updateAppointmentStatus(id, action);
      }
      loadAppointments();
    } catch (e) {
      alert(e.response?.data?.message || 'Action failed');
    }
  };

  if (loading) return <div className="p-6">Loading...</div>;

  return (
    <div className="bg-white shadow rounded-lg p-6">
      <h2 className="text-2xl font-bold text-gray-800 mb-6">Today's Appointments</h2>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Code</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Donor</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Time</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {appointments.map(apt => (
              <tr key={apt._id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">{apt.appointmentCode}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{apt.donorId?.userId?.firstName} {apt.donorId?.userId?.lastName}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{apt.startTime}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-bold">{apt.status}</td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-2">
                  {apt.status === 'BOOKED' && <button onClick={() => handleAction(apt._id, 'CONFIRMED')} className="text-blue-600 hover:text-blue-900">Confirm</button>}
                  {apt.status === 'CONFIRMED' && <button onClick={() => handleAction(apt._id, 'CHECKED_IN')} className="text-green-600 hover:text-green-900">Check In</button>}
                  {apt.status === 'CHECKED_IN' && <button onClick={() => handleAction(apt._id, 'SCREENING')} className="text-purple-600 hover:text-purple-900">Start Screening</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
export default AppointmentList;
`,
  'pages/staff/donations/Collection.jsx': `
import React, { useState } from 'react';
import { completeCollection } from '../../../features/donation/services/donationApi';

const Collection = () => {
  const [donationId, setDonationId] = useState('');
  const [volume, setVolume] = useState(450);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await completeCollection(donationId, {
        collectionVolume: Number(volume),
        collectionStartTime: new Date(Date.now() - 600000).toISOString(), // 10 mins ago
        collectionEndTime: new Date().toISOString()
      });
      setResult(res.data.data);
    } catch (e) {
      alert(e.response?.data?.message || 'Collection failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white shadow rounded-lg p-6 max-w-2xl mx-auto">
      <h2 className="text-2xl font-bold text-gray-800 mb-6">Blood Collection</h2>
      
      {!result ? (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium">Donation ID</label>
            <input required type="text" value={donationId} onChange={e => setDonationId(e.target.value)} className="mt-1 w-full p-2 border rounded" placeholder="Copy ID from Database" />
          </div>
          <div>
            <label className="block text-sm font-medium">Volume (ml)</label>
            <input required type="number" value={volume} onChange={e => setVolume(e.target.value)} className="mt-1 w-full p-2 border rounded" />
          </div>
          <button type="submit" disabled={loading} className="w-full bg-red-600 text-white p-3 rounded font-bold hover:bg-red-700">
            {loading ? 'Processing...' : 'Complete Collection'}
          </button>
        </form>
      ) : (
        <div className="bg-green-50 border border-green-200 p-6 rounded text-center">
          <h3 className="text-2xl font-bold text-green-800 mb-2">SUCCESS</h3>
          <p className="text-lg text-gray-700">Blood Unit Created</p>
          <div className="text-4xl font-mono text-gray-900 my-4">{result.bloodUnit.unitCode}</div>
          <p className="text-sm font-bold text-gray-500">Status: {result.bloodUnit.status}</p>
          <button onClick={() => setResult(null)} className="mt-6 text-blue-600 underline">Start Next Collection</button>
        </div>
      )}
    </div>
  );
};
export default Collection;
`
};

writeFiles(srcDir, files);
console.log('Frontend UI for Phase 5 generated.');
