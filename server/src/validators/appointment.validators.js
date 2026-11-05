const { z } = require('zod');

exports.createAppointmentSchema = z.object({
  branchId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid branchId'),
  campId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid campId').optional(),
  appointmentDate: z.string().datetime(),
  startTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid format (HH:MM)'),
  endTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid format (HH:MM)').optional(),
  appointmentType: z.string().optional()
});

exports.rescheduleAppointmentSchema = z.object({
  appointmentDate: z.string().datetime(),
  startTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid format (HH:MM)'),
  endTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid format (HH:MM)').optional()
});