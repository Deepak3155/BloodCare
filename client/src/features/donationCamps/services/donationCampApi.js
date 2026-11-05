import api from '../../../services/api';

export const getCamps = (params) => api.get('/donation-camps', { params });
export const getCamp = (id) => api.get('/donation-camps/' + id);
export const createCamp = (data) => api.post('/donation-camps', data);
export const updateCamp = (id, data) => api.patch('/donation-camps/' + id, data);
export const updateCampStatus = (id, data) => api.patch('/donation-camps/' + id + '/status', data);
