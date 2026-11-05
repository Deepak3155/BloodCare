const { z } = require('zod');
const { BLOOD_GROUPS, DONOR_STATUS, DONOR_AVAILABILITY, VERIFICATION_STATUS } = require('../constants');

exports.updateProfileSchema = z.object({
  firstName: z.string().min(2).max(50).optional(),
  lastName: z.string().min(2).max(50).optional(),
  phone: z.string().min(10).max(15).optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  postalCode: z.string().optional(),
  preferredContactMethod: z.enum(['EMAIL', 'PHONE', 'SMS', 'ANY']).optional(),
  notificationPreferences: z.record(z.boolean()).optional(),
  avatar: z.string().url().optional()
});

exports.updateAvailabilitySchema = z.object({
  availabilityStatus: z.enum(Object.values(DONOR_AVAILABILITY))
});

exports.updateEmergencySchema = z.object({
  emergencyAvailability: z.boolean()
});

exports.verifyDonorSchema = z.object({
  verificationStatus: z.enum([VERIFICATION_STATUS.VERIFIED, VERIFICATION_STATUS.REJECTED]),
  notes: z.string().optional(),
  bloodGroup: z.enum(Object.values(BLOOD_GROUPS)).optional(),
  rhFactor: z.enum(['POSITIVE', 'NEGATIVE']).optional()
});

exports.statusSchema = z.object({
  donorStatus: z.enum(Object.values(DONOR_STATUS))
});

exports.deferralSchema = z.object({
  deferralType: z.enum(['TEMPORARY', 'PERMANENT']),
  reasonCode: z.string(),
  reason: z.string(),
  startDate: z.string().datetime(),
  endDate: z.string().datetime().optional().nullable(),
  permanent: z.boolean(),
  notes: z.string().optional()
});

exports.searchSchema = z.object({
  bloodGroup: z.enum(Object.values(BLOOD_GROUPS)).optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  availabilityStatus: z.enum(Object.values(DONOR_AVAILABILITY)).optional(),
  emergencyAvailability: z.union([
    z.boolean(),
    z.string().refine(val => val === 'true' || val === 'false', {
      message: 'Invalid boolean string, must be "true" or "false"'
    }).transform(val => val === 'true')
  ]).optional(),
  page: z.union([z.number().int().positive(), z.string().regex(/^\d+$/).transform(Number)]).optional(),
  limit: z.union([z.number().int().positive(), z.string().regex(/^\d+$/).transform(Number)]).optional()
});