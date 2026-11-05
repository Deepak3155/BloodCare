const { z } = require('zod');

exports.createAchievementSchema = z.object({
  code: z.string().min(2),
  name: z.string().min(2),
  description: z.string().optional(),
  icon: z.string().optional(),
  points: z.number().int().min(0).optional(),
  requirementType: z.string().optional(),
  requirementValue: z.number().int().optional(),
  active: z.boolean().optional()
}).strict();

exports.updateAchievementSchema = z.object({
  name: z.string().min(2).optional(),
  description: z.string().optional(),
  icon: z.string().optional(),
  points: z.number().int().min(0).optional(),
  requirementType: z.string().optional(),
  requirementValue: z.number().int().optional(),
  active: z.boolean().optional()
}).strict();
