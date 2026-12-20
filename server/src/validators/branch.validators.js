const { z } = require('zod');

exports.createBranchSchema = z.object({
  bloodBankId: z.string().optional(),
  name: z.string().min(3).max(100),
  registrationNumber: z.string().optional().or(z.literal('')),
  address: z.string().min(5),
  city: z.string().min(2),
  state: z.string().min(2),
  country: z.string().min(2).optional(),
  postalCode: z.string().min(2),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  phone: z.string().min(5).optional().or(z.literal('')),
  email: z.string().email().optional().or(z.literal('')),
  operatingHours: z.string().optional().or(z.literal('')),
  storageFacilities: z.array(z.string()).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']).optional()
}).strict();

exports.updateBranchSchema = exports.createBranchSchema.partial().strict();
