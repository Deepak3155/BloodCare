import api from '../../../services/api';

export const getStaffList = (params) => api.get('/staff', { params });
export const getMyStaffProfile = () => api.get('/staff/me');
export const getStaff = (id) => api.get('/staff/' + id);
export const createStaff = (data) => api.post('/staff', data);
export const updateStaff = (id, data) => api.patch('/staff/' + id, data);
export const updateStaffStatus = (id, data) => api.patch('/staff/' + id + '/status', data);
