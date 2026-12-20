import api from '../../../services/api';

export const getMyHospital = () => api.get('/hospitals/me');
export const updateMyHospital = (data) => api.patch('/hospitals/me', data);
export const getHospitals = (params) => api.get('/hospitals', { params });
export const getHospital = (id) => api.get('/hospitals/' + id);
export const createHospital = (data) => api.post('/hospitals', data);
export const updateHospital = (id, data) => api.patch('/hospitals/' + id, data);
export const updateHospitalStatus = (id, data) => api.patch('/hospitals/' + id + '/status', data);
export const verifyHospital = (id, data) => api.patch('/hospitals/' + id + '/verify', data);
