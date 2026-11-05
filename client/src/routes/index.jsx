import { createBrowserRouter } from 'react-router-dom';
import PublicLayout from '../layouts/PublicLayout';
import AuthLayout from '../layouts/AuthLayout';
import AdminLayout from '../layouts/AdminLayout';
import DonorLayout from '../layouts/DonorLayout';
import HospitalLayout from '../layouts/HospitalLayout';
import RoleRoute from './RoleRoute';

import Login from '../pages/auth/Login';
import Register from '../pages/auth/Register';
import ForgotPassword from '../pages/auth/ForgotPassword';
import ResetPassword from '../pages/auth/ResetPassword';

import Dashboard from '../pages/donor/Dashboard';
import Profile from '../pages/donor/Profile';
import Donations from '../pages/donor/Donations';
import Appointments from '../pages/donor/Appointments';
import Achievements from '../pages/donor/Achievements';
import Certificates from '../pages/donor/Certificates';
import MonetaryDonations from '../pages/donor/MonetaryDonations';
import Requests from '../pages/donor/Requests';
import FindDonors from '../pages/public/FindDonors';

import StaffDashboard from '../pages/staff/StaffDashboard';
import AppointmentList from '../pages/staff/appointments/AppointmentList';
import Collection from '../pages/staff/donations/Collection';
import LaboratoryDashboard from '../pages/staff/laboratory/LaboratoryDashboard';
import LabUnitDetail from '../pages/staff/laboratory/LabUnitDetail';
import ComponentSeparation from '../pages/staff/laboratory/ComponentSeparation';
import InventoryDashboard from '../pages/staff/inventory/InventoryDashboard';
import StaffRequestList from '../pages/staff/requests/StaffRequestList';

import HospitalDashboard from '../pages/hospital/HospitalDashboard';
import BloodRequestList from '../pages/hospital/requests/BloodRequestList';
import CreateBloodRequest from '../pages/hospital/requests/CreateBloodRequest';
import EmergencyRequests from '../pages/hospital/emergency/EmergencyRequests';
import PatientList from '../pages/hospital/patients/PatientList';

import AdminDashboard from '../pages/admin/AdminDashboard';
import SystemSettings from '../pages/admin/SystemSettings';
import Reports from '../pages/admin/Reports';
import DonorList from '../pages/admin/donors/DonorList';
import DonorDetails from '../pages/admin/donors/DonorDetails';
import StaffList from '../pages/admin/staff/StaffList';
import HospitalList from '../pages/admin/hospitals/HospitalList';

// Placeholder Pages
import Home from '../pages/public/Home';
const Unauthorized = () => <div className="p-8 text-red-500"><h1>403 - Unauthorized</h1></div>;
const Placeholder = ({ title }) => <div className="p-8 bg-white shadow rounded-lg m-6"><h1 className="text-xl font-bold">{title}</h1></div>;

const router = createBrowserRouter([
  {
    path: '/',
    element: <PublicLayout />,
    children: [
      { index: true, element: <Home /> },
      { path: 'find-donors', element: <FindDonors /> },
      { path: 'unauthorized', element: <Unauthorized /> }
    ],
  },
  {
    element: <AuthLayout />,
    children: [
      { path: 'login', element: <Login /> },
      { path: 'register', element: <Register /> },
      { path: 'forgot-password', element: <ForgotPassword /> },
      { path: 'reset-password', element: <ResetPassword /> },
    ]
  },
  {
    path: '/admin',
    element: (
      <RoleRoute allowedRoles={['SUPER_ADMIN', 'BLOOD_BANK_ADMIN']}>
        <AdminLayout />
      </RoleRoute>
    ),
    children: [
      { index: true, element: <AdminDashboard /> },
      { path: 'requests', element: <Placeholder title="Admin Blood Requests" /> },
      { path: 'reports', element: <Reports /> },
      { path: 'settings', element: <SystemSettings /> },
      { path: 'blood-banks', element: <Placeholder title="Blood Banks Management" /> },
      { path: 'branches', element: <Placeholder title="Branches Management" /> },
      { path: 'hospitals', element: <HospitalList /> },
      { path: 'staff', element: <StaffList /> },
      { path: 'donors', element: <DonorList /> },
      { path: 'donors/:id', element: <DonorDetails /> },
    ],
  },
  {
    path: '/donor',
    element: (
      <RoleRoute allowedRoles={['DONOR']}>
        <DonorLayout />
      </RoleRoute>
    ),
    children: [
      { index: true, element: <Dashboard /> },
      { path: 'profile', element: <Profile /> },
      { path: 'donations', element: <Donations /> },
      { path: 'appointments', element: <Appointments /> },
      { path: 'requests', element: <Requests /> },
      { path: 'achievements', element: <Achievements /> },
      { path: 'certificates', element: <Certificates /> },
      { path: 'fund-donation', element: <MonetaryDonations /> },
      { path: 'notifications', element: <Placeholder title="Notifications center" /> },
    ],
  },
  {
    path: '/staff',
    element: (
      <RoleRoute allowedRoles={['STAFF', 'SUPER_ADMIN', 'BLOOD_BANK_ADMIN']}>
        <AdminLayout />
      </RoleRoute>
    ),
    children: [
      { index: true, element: <StaffDashboard /> },
      { path: 'appointments', element: <AppointmentList /> },
      { path: 'donations/collection', element: <Collection /> },
      { path: 'laboratory', element: <LaboratoryDashboard /> },
      { path: 'laboratory/components', element: <ComponentSeparation /> },
      { path: 'laboratory/:id', element: <LabUnitDetail /> },
      { path: 'inventory', element: <InventoryDashboard /> },
      { path: 'requests', element: <StaffRequestList /> },
    ],
  },
  {
    path: '/hospital',
    element: (
      <RoleRoute allowedRoles={['HOSPITAL']}>
        <HospitalLayout />
      </RoleRoute>
    ),
    children: [
      { index: true, element: <HospitalDashboard /> },
      { path: 'requests', element: <BloodRequestList /> },
      { path: 'requests/create', element: <CreateBloodRequest /> },
      { path: 'patients', element: <PatientList /> },
      { path: 'emergency', element: <EmergencyRequests /> },
    ],
  }
]);

export default router;
