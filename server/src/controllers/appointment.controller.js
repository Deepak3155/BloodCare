const appointmentService = require('../services/appointment.service');
const { createAppointmentSchema } = require('../validators/appointment.validators');
const { successResponse, errorResponse } = require('../utils/response');

exports.createAppointment = async (req, res, next) => {
  try {
    const validatedData = createAppointmentSchema.parse(req.body);
    const appointment = await appointmentService.createAppointment(req.user.sub, validatedData);
    return successResponse(res, 201, 'Appointment booked', { appointment });
  } catch (error) {
    if (error.name === 'ZodError') return errorResponse(res, 422, 'Validation Error', error.errors);
    next(error);
  }
};

exports.getMyAppointments = async (req, res, next) => {
  try {
    const appointments = await appointmentService.getMyAppointments(req.user.sub);
    return successResponse(res, 200, 'Appointments retrieved', { appointments });
  } catch (error) {
    next(error);
  }
};

exports.updateStatus = async (req, res, next) => {
  try {
    const appointment = await appointmentService.updateStatus(req.params.id, req.body.status, req.user.sub, req.body.reason, req.user);
    return successResponse(res, 200, 'Appointment status updated', { appointment });
  } catch (error) {
    if (error.statusCode) return errorResponse(res, error.statusCode, error.message);
    next(error);
  }
};

exports.listAppointments = async (req, res, next) => {
  try {
    const { page, limit, ...filters } = req.query;
    const result = await appointmentService.listAppointments(filters, Number(page) || 1, Math.min(Math.max(Number(limit) || 20, 1), 100), req.user);
    return successResponse(res, 200, 'Appointments retrieved', result);
  } catch (error) {
    if (error.statusCode) return errorResponse(res, error.statusCode, error.message);
    next(error);
  }
};
