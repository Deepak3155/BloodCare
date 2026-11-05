import api from '../../../services/api';

export const getInventoryAvailability = (params) => api.get('/inventory/availability', { params });
export const getInventoryList = (params) => api.get('/inventory/components', { params });
export const reserveComponent = (requestId, data) => api.post(`/inventory/requests/${requestId}/reserve`, data);
export const issueComponent = (data) => api.post('/inventory/issues', data);
