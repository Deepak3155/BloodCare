import api from '../../../services/api';

export const getTransfers = (params) => api.get('/inventory/transfers', { params });
export const getTransfer = (id) => api.get('/inventory/transfers/' + id);
export const requestTransfer = (data) => api.post('/inventory/transfers/request', data);
export const approveTransfer = (id) => api.post('/inventory/transfers/' + id + '/approve');
export const dispatchTransfer = (id, data) => api.post('/inventory/transfers/' + id + '/dispatch', data);
export const receiveTransfer = (id, data) => api.post('/inventory/transfers/' + id + '/receive', data);
