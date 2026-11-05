const { z } = require('zod');
const { BLOOD_GROUPS, LAB_OVERALL_RESULT, VERIFICATION_STATUS } = require('../constants');

exports.startTestingSchema = z.object({
  sampleCode: z.string().min(1, "Sample Code is required")
});

exports.recordResultsSchema = z.object({
  bloodGroupResult: z.enum(Object.values(BLOOD_GROUPS)).optional(),
  rhResult: z.enum(['POSITIVE', 'NEGATIVE']).optional(),
  screeningTests: z.array(z.object({
    testCode: z.string(),
    testName: z.string(),
    result: z.string(),
    resultValue: z.string().optional(),
    unit: z.string().optional()
  })).optional(),
  overallResult: z.enum(Object.values(LAB_OVERALL_RESULT)),
  remarks: z.string().optional()
});

exports.verifyResultSchema = z.object({
  verificationStatus: z.enum([VERIFICATION_STATUS.VERIFIED, VERIFICATION_STATUS.REJECTED]),
  remarks: z.string().optional()
});

exports.componentSeparationSchema = z.object({
  components: z.array(z.object({
    componentType: z.string(),
    volume: z.number().positive(),
    volumeUnit: z.string().default('ml'),
    storageTemperature: z.string().optional()
  })).min(1, "At least one component is required")
});