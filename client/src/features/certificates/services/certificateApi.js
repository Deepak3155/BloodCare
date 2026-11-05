import api from '../../../services/api';

export const getCertificates = (params) => api.get('/certificates', { params });
export const getCertificate = (id) => api.get('/certificates/' + id);
export const verifyCertificate = (code) => api.get('/certificates/verify/' + code);
export const generateCertificate = (data) => api.post('/certificates', data);
