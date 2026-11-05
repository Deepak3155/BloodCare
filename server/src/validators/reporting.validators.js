const { z } = require('zod');
const { BLOOD_GROUPS } = require('../constants');

// Reusable date range and scoping validator
exports.reportFilterSchema = z.object({
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  branchId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ObjectId').optional(),
  bloodGroup: z.enum(Object.values(BLOOD_GROUPS)).optional(),
  componentType: z.string().optional(),
  status: z.string().optional()
}).strict().refine(data => {
  if (data.startDate && data.endDate) {
    return new Date(data.startDate) <= new Date(data.endDate);
  }
  return true;
}, {
  message: "startDate must be before or equal to endDate",
  path: ["startDate"]
});
