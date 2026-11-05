import api from '../../../services/api';

export const getDashboardSummary = () => api.get('/reports/dashboard');
export const getInventoryReport = (params) => api.get('/reports/inventory', { params });
export const getDonationReport = (params) => api.get('/reports/donations', { params });
export const getBloodRequestReport = (params) => api.get('/reports/blood-requests', { params });
export const getEmergencyRequestReport = (params) => api.get('/reports/emergency-requests', { params });
export const getTransferReport = (params) => api.get('/reports/transfers', { params });
export const getDonorReport = (params) => api.get('/reports/donors', { params });
export const getCampReport = (params) => api.get('/reports/donation-camps', { params });
export const getHospitalReport = (params) => api.get('/reports/hospitals', { params });
export const getMonetaryDonationReport = (params) => api.get('/reports/monetary-donations', { params });
export const getAchievementReport = (params) => api.get('/reports/achievements', { params });
