const { z } = require('zod');

exports.completeCollectionSchema = z.object({
  collectionVolume: z.number().min(100, 'Collection volume must be at least 100ml').max(500, 'Collection volume cannot exceed 500ml'),
  targetVolume: z.number().min(350).max(450).optional(),
  collectionUnit: z.string().default('ml'),
  anticoagulant: z.string().optional(),
  donorWeight: z.number().min(30).max(250).optional(),
  collectionStartTime: z.string().datetime().default(() => new Date(Date.now() - 15 * 60000).toISOString()),
  collectionEndTime: z.string().datetime().default(() => new Date().toISOString()),
  notes: z.string().optional(),
  interruptionReason: z.string().optional(),
  isPartialCollection: z.boolean().optional()
}).refine((data) => {
  if (data.donorWeight !== undefined && data.donorWeight !== null) {
    if (data.donorWeight < 45) return false;
    // Applicable Indian Protocol: 350ml for 45-55kg (inclusive). 450ml requires weight > 55kg.
    if (data.collectionVolume > 350 && data.donorWeight <= 55) return false;
    if (data.targetVolume && data.targetVolume > 350 && data.donorWeight <= 55) return false;
  }
  return true;
}, {
  message: 'Donors weighing 55 kg or less are restricted to maximum 350 ml collection. 450 ml collection requires weight > 55 kg. Minimum weight is 45 kg.',
  path: ['collectionVolume']
});
