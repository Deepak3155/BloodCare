const { z } = require('zod');

exports.createBloodBankSchema = z.object({
  name: z.string().min(3).max(100),
  registrationNumber: z.string().min(3).max(50),
  licenseNumber: z.string().min(3).max(50).optional().or(z.literal('')),
  organizationType: z.string().optional().or(z.literal('')),
  address: z.string().min(5),
  city: z.string().min(2),
  state: z.string().min(2),
  country: z.string().min(2),
  postalCode: z.string().min(2),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  contactPhone: z.string().min(5),
  contactEmail: z.string().email(),
  website: z.string().url().optional().or(z.literal('')),
  operatingHours: z.string().optional().or(z.literal('')),
  emergencyContact: z.string().optional().or(z.literal('')),
  status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']).optional()
}).strict();

exports.updateBloodBankSchema = exports.createBloodBankSchema.partial().strict();

