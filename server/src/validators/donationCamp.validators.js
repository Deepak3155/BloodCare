const { z } = require('zod');
const { CAMP_STATUS } = require('../constants');

const createCampSchema = z.object({
  name: z.string().min(3),
  organizer: z.string().optional(),
  location: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  postalCode: z.string().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  startDate: z.string().datetime().or(z.date()),
  endDate: z.string().datetime().or(z.date()).optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  expectedDonors: z.number().positive().optional(),
  registrationLimit: z.number().positive().optional(),
  contactName: z.string().optional(),
  contactPhone: z.string().optional(),
  description: z.string().optional(),
  status: z.enum([CAMP_STATUS.DRAFT, CAMP_STATUS.UPCOMING, CAMP_STATUS.ACTIVE]).optional()
}).strict();

const updateCampSchema = z.object({
  name: z.string().min(3).optional(),
  organizer: z.string().optional(),
  location: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  postalCode: z.string().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  startDate: z.string().datetime().or(z.date()).optional(),
  endDate: z.string().datetime().or(z.date()).optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  expectedDonors: z.number().positive().optional(),
  registrationLimit: z.number().positive().optional(),
  contactName: z.string().optional(),
  contactPhone: z.string().optional(),
  description: z.string().optional()
}).strict();

const publishCampSchema = z.object({
  status: z.enum([CAMP_STATUS.UPCOMING, CAMP_STATUS.ACTIVE])
}).strict();

module.exports = {
  createCampSchema,
  updateCampSchema,
  publishCampSchema
};
