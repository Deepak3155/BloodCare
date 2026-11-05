import api from '../../../services/api';

export const getAchievements = (params) => api.get('/achievements', { params });
export const getDonorAchievements = (donorId) => api.get('/donors/' + donorId + '/achievements');
