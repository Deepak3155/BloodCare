const { z } = require('zod');
const { USER_ROLES } = require('../constants');

exports.createStaffSchema = z.object({
  firstName: z.string().min(2).max(50),
  lastName: z.string().min(2).max(50),
  email: z.string().email(),
  phone: z.string().min(5),
  password: z.string().min(8), // creation requires initial password
  role: z.enum([USER_ROLES.BLOOD_BANK_ADMIN, USER_ROLES.STAFF, USER_ROLES.SUPER_ADMIN]),
  bloodBankId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ObjectId').optional(),
  branchId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ObjectId').optional(),
  designation: z.string().optional(),
  department: z.string().optional(),
  qualifications: z.array(z.string()).optional(),
  permissions: z.array(z.string()).optional()
}).strict();

exports.updateStaffProfileSchema = z.object({
  firstName: z.string().min(2).max(50).optional(),
  lastName: z.string().min(2).max(50).optional(),
  phone: z.string().min(5).optional(),
  designation: z.string().optional(),
  department: z.string().optional(),
  qualifications: z.array(z.string()).optional()
}).strict();

exports.updateStaffStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED'])
}).strict();
