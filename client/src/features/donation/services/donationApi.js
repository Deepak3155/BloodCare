import api from '../../../services/api';

export const getDonations = (params) => api.get('/donations', { params });
export const completeCollection = (id, data) => api.patch(`/donations/${id}/complete-collection`, data);
