const { z } = require('zod');

exports.createBranchSchema = z.object({
  name: z.string().min(3).max(100),
  registrationNumber: z.string().optional(),
  address: z.string().min(5),
  city: z.string().min(2),
  state: z.string().min(2),
  country: z.string().min(2),
  postalCode: z.string().min(2),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  phone: z.string().min(5).optional(),
  email: z.string().email().optional(),
  operatingHours: z.string().optional(),
  storageFacilities: z.array(z.string()).optional()
}).strict();

exports.updateBranchSchema = exports.createBranchSchema.partial().strict();
