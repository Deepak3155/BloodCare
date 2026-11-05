import api from '../../../services/api';

export const getLabQueue = (params) => api.get('/laboratory/queue', { params });
export const startTesting = (id, data) => api.post(`/laboratory/units/${id}/start`, data);
export const recordResults = (id, data) => api.patch(`/laboratory/units/${id}/results`, data);
export const verifyAndRelease = (id, data) => api.post(`/laboratory/units/${id}/verify`, data);
export const separateComponents = (id, data) => api.post(`/laboratory/units/${id}/separate-components`, data);