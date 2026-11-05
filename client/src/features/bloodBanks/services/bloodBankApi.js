import api from '../../../services/api';

export const getBloodBanks = (params) => api.get('/blood-banks', { params });
export const getBloodBank = (id) => api.get('/blood-banks/' + id);
export const createBloodBank = (data) => api.post('/blood-banks', data);
export const updateBloodBank = (id, data) => api.patch('/blood-banks/' + id, data);
export const updateBloodBankStatus = (id, data) => api.patch('/blood-banks/' + id + '/status', data);
