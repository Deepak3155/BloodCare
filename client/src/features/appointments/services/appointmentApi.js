import api from '../../../services/api';

export const createAppointment = (data) => api.post('/appointments', data);
export const getMyAppointments = () => api.get('/appointments/me');
export const updateAppointmentStatus = (id, status, reason) => api.patch(`/appointments/${id}/status`, { status, reason });
export const listAppointments = (params) => api.get('/appointments', { params });