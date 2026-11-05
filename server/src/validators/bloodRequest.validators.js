const { z } = require('zod');
const { BLOOD_GROUPS, COMPONENT_TYPES, URGENCY } = require('../constants');

exports.createRequestSchema = z.object({
  patientId: z.string().min(1),
  bloodGroup: z.enum(Object.values(BLOOD_GROUPS)),
  rhFactor: z.enum(['POSITIVE', 'NEGATIVE']),
  componentType: z.enum(Object.values(COMPONENT_TYPES)),
  unitsRequested: z.number().int().min(1),
  urgency: z.enum(Object.values(URGENCY)),
  requiredBy: z.string().datetime(),
  clinicalIndication: z.string().optional(),
  doctorName: z.string().optional(),
  requestNotes: z.string().optional()
});