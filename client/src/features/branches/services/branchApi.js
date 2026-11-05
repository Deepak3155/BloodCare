import api from '../../../services/api';

export const getBranches = (params) => api.get('/branches', { params });
export const getBranch = (id) => api.get('/branches/' + id);
export const createBranch = (data) => api.post('/branches', data);
export const updateBranch = (id, data) => api.patch('/branches/' + id, data);
export const updateBranchStatus = (id, data) => api.patch('/branches/' + id + '/status', data);
