import api from '../../../services/api';

export const getMonetaryDonations = (params) => api.get('/monetary-donations', { params });
export const getMonetaryDonation = (id) => api.get('/monetary-donations/' + id);
export const createMonetaryDonation = (data) => api.post('/monetary-donations', data);
export const initiatePayment = (id) => api.post('/monetary-donations/' + id + '/pay');
export const verifyPayment = (transactionId, data) => api.post('/payments/' + transactionId + '/verify', data);
export const getTransaction = (id) => api.get('/payments/' + id);
