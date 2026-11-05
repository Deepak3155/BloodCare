const { z } = require('zod');
const { EMERGENCY_SEVERITY, BLOOD_GROUPS, COMPONENT_TYPES } = require('../constants');

exports.createEmergencyRequestSchema = z.object({
  patientId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid patientId'),
  bloodGroup: z.enum(Object.values(BLOOD_GROUPS)),
  rhFactor: z.enum(['POSITIVE', 'NEGATIVE']),
  componentType: z.enum(Object.values(COMPONENT_TYPES)),
  unitsRequired: z.number().int().min(1),
  requiredImmediately: z.boolean().optional(),
  emergencyType: z.string().optional(),
  severity: z.enum(Object.values(EMERGENCY_SEVERITY)),
  incidentDetails: z.string().optional(),
  hospitalLocation: z.string().optional(),
  contactPerson: z.string().optional(),
  contactPhone: z.string().optional(),
  doctorName: z.string().optional(),
  doctorContact: z.string().optional()
}).strict();
