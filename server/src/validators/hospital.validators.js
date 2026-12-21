const { z } = require('zod');
const { VERIFICATION_STATUS } = require('../constants');

exports.registerHospitalSchema = z.object({
  firstName: z.string().min(2, 'First name is required'),
  lastName: z.string().min(2, 'Last name is required'),
  email: z.string().email('Invalid email format'),
  phone: z.string().min(10, 'Phone number must be at least 10 characters'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  
  legalName: z.string().min(2, 'Legal name is required'),
  hospitalCode: z.string().min(2, 'Hospital code is required'),
  registrationNumber: z.string().min(2, 'Registration number is required'),
  address: z.string().min(5, 'Address is required'),
  city: z.string().min(2, 'City is required'),
  state: z.string().min(2, 'State is required'),
  country: z.string().min(2, 'Country is required'),
  postalCode: z.string().min(2, 'Postal code is required'),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
});

exports.updateHospitalProfileSchema = z.object({
  displayName: z.string().optional(),
  licenseNumber: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  country: z.string().optional(),
  postalCode: z.string().optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  phone: z.string().optional(),
  email: z.string().email('Invalid email format').optional(),
  emergencyPhone: z.string().optional(),
  website: z.string().optional(),
  emergencyDepartment: z.boolean().optional(),
  authorizedContact: z.string().optional(),
}).strict();

exports.createHospitalSchema = z.object({
  legalName: z.string().trim().min(2, 'Hospital name is required'),
  displayName: z.string().trim().optional(),
  hospitalCode: z.string().trim().min(2, 'Hospital code is required'),
  registrationNumber: z.string().trim().min(2, 'Registration number is required'),
  licenseNumber: z.string().trim().optional(),
  authorizedContact: z.string().trim().optional(),
  email: z.string().trim().email('Invalid email format'),
  phone: z.string().trim().min(10, 'Phone number must be at least 10 characters'),
  emergencyPhone: z.string().trim().optional(),
  website: z.string().trim().optional(),
  emergencyDepartment: z.boolean().optional(),
  address: z.string().trim().min(5, 'Complete address is required'),
  city: z.string().trim().min(2, 'City is required'),
  state: z.string().trim().min(2, 'State is required'),
  country: z.string().trim().min(2, 'Country is required').default('India'),
  postalCode: z.string().trim().min(2, 'PIN / Postal code is required'),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']).optional(),
  bloodBankId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid blood bank ID').optional()
});

exports.verifyHospitalSchema = z.object({
  status: z.enum(Object.values(VERIFICATION_STATUS)),
  notes: z.string().optional(),
  rejectionReason: z.string().optional()
});
