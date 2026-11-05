const { z } = require('zod');
const { BLOOD_GROUPS } = require('../constants');

const createPatientSchema = z.object({
  firstName: z.string().min(2),
  lastName: z.string().min(2),
  dateOfBirth: z.string().datetime().optional().or(z.date().optional()),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']).optional(),
  bloodGroup: z.enum(Object.values(BLOOD_GROUPS)).optional(),
  rhFactor: z.enum(['POSITIVE', 'NEGATIVE']).optional(),
  medicalRecordNumber: z.string().optional(),
  ward: z.string().optional(),
  room: z.string().optional(),
  doctorName: z.string().optional(),
  doctorContact: z.string().optional(),
  diagnosis: z.string().optional()
}).strict();

const updatePatientSchema = z.object({
  firstName: z.string().min(2).optional(),
  lastName: z.string().min(2).optional(),
  dateOfBirth: z.string().datetime().optional().or(z.date().optional()),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']).optional(),
  bloodGroup: z.enum(Object.values(BLOOD_GROUPS)).optional(),
  rhFactor: z.enum(['POSITIVE', 'NEGATIVE']).optional(),
  medicalRecordNumber: z.string().optional(),
  ward: z.string().optional(),
  room: z.string().optional(),
  doctorName: z.string().optional(),
  doctorContact: z.string().optional(),
  diagnosis: z.string().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'DISCHARGED']).optional()
}).strict();

module.exports = {
  createPatientSchema,
  updatePatientSchema
};
