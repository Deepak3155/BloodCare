import api from '../../../services/api';

export const getSettings = (params) => api.get('/settings', { params });
export const updateSetting = (data) => api.patch('/settings', data);
