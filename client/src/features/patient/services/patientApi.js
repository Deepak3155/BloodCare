import api from '../../../services/api';

export const getPatients = (params) => api.get('/patients', { params });
export const getPatient = (id) => api.get('/patients/' + id);
export const createPatient = (data) => api.post('/patients', data);
export const updatePatient = (id, data) => api.patch('/patients/' + id, data);
