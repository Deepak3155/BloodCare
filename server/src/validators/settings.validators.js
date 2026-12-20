const { z } = require('zod');

exports.updateSettingSchema = z.object({
  settingKey: z.string().min(1).max(100),
  settingValue: z.any(),
  dataType: z.enum(['STRING', 'NUMBER', 'BOOLEAN', 'JSON']).optional(),
  description: z.string().optional(),
  version: z.number().optional(),
  bloodBankId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ObjectId').nullable().optional()
}).strict().refine(data => data.settingValue !== undefined, {
  message: "settingValue is required",
  path: ["settingValue"]
});
