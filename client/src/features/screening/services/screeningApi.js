import api from '../../../services/api';

export const createScreening = (data) => api.post('/screenings', data);
export const recordScreeningDecision = (id, data) => api.patch(`/screenings/${id}/decision`, data);