import api from '../../../services/api';

export const getEmergencyRequests = (params) => api.get('/emergency-requests', { params });
export const getEmergencyRequest = (id) => api.get('/emergency-requests/' + id);
export const createEmergencyRequest = (data) => api.post('/emergency-requests', data);
export const updateEmergencyRequestStatus = (id, data) => api.patch('/emergency-requests/' + id + '/status', data);
export const escalateEmergencyRequest = (id) => api.post('/emergency-requests/' + id + '/escalate');
