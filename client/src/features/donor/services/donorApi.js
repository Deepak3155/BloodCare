import api from '../../../services/api';

export const getMyProfile = () => api.get('/donors/me');
export const updateMyProfile = (data) => api.patch('/donors/me', data);
export const getMyStats = () => api.get('/donors/me/stats');
export const getMyDonations = () => api.get('/donors/me/donations');
export const getMyAppointments = () => api.get('/donors/me/appointments');
export const getMyAchievements = () => api.get('/donors/me/achievements');
export const getMyRecognitionSummary = () => api.get('/donors/me/recognition');
export const getMyCertificates = () => api.get('/donors/me/certificates');
export const getMyRequests = () => api.get('/donors/me/requests');

export const updateAvailability = (availabilityStatus) => api.patch('/donors/me/availability', { availabilityStatus });
export const updateEmergencyAvailability = (emergencyAvailability) => api.patch('/donors/me/emergency-availability', { emergencyAvailability });

export const searchDonors = (params) => api.get('/donors/search', { params });
export const listDonors = (params) => api.get('/donors', { params });
export const getDonor = (id) => api.get(`/donors/${id}`);
export const verifyDonor = (id, data) => api.patch(`/donors/${id}/verify`, data);
export const updateDonorStatus = (id, data) => api.patch(`/donors/${id}/status`, data);
export const createDeferral = (id, data) => api.post(`/donors/${id}/deferrals`, data);
export const getDonorHistory = (id) => api.get(`/donors/${id}/history`);