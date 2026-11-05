const { z } = require('zod');

exports.screeningDecisionSchema = z.object({
  screeningOutcome: z.enum(['ELIGIBLE', 'DEFERRED', 'INELIGIBLE']),
  notes: z.string().optional(),
  deferralData: z.object({
    deferralType: z.enum(['TEMPORARY', 'PERMANENT']),
    reasonCode: z.string(),
    reason: z.string(),
    endDate: z.string().datetime().optional()
  }).optional()
}).refine(data => {
  if (data.screeningOutcome === 'DEFERRED' && !data.deferralData) return false;
  return true;
}, "Deferral data is required when outcome is DEFERRED");

exports.createScreeningSchema = z.object({
  appointmentId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  vitals: z.object({
    bloodPressure: z.string().optional(),
    pulse: z.number().optional(),
    temperature: z.number().optional(),
    hemoglobin: z.number().optional(),
    weight: z.number().optional()
  }).optional(),
  responses: z.array(z.object({
    questionCode: z.string(),
    answer: z.any(),
    notes: z.string().optional()
  })).optional()
});