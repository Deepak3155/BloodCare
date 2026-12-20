import api from '../../../services/api';

export const createBloodRequest = (data) => api.post('/blood-requests', data);
export const getMyBloodRequests = (params) => api.get('/blood-requests', { params });
export const getBloodRequests = (params) => api.get('/blood-requests', { params });
export const getBloodRequest = (id) => api.get('/blood-requests/' + id);
export const cancelBloodRequest = (id) => api.post('/blood-requests/' + id + '/cancel');
