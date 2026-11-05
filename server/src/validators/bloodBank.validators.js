const { z } = require('zod');

exports.createBloodBankSchema = z.object({
  name: z.string().min(3).max(100),
  registrationNumber: z.string().min(3).max(50),
  licenseNumber: z.string().min(3).max(50).optional(),
  organizationType: z.string().optional(),
  address: z.string().min(5),
  city: z.string().min(2),
  state: z.string().min(2),
  country: z.string().min(2),
  postalCode: z.string().min(2),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  contactPhone: z.string().min(5),
  contactEmail: z.string().email(),
  website: z.string().url().optional(),
  operatingHours: z.string().optional(),
  emergencyContact: z.string().optional()
}).strict();

exports.updateBloodBankSchema = exports.createBloodBankSchema.partial().strict();
