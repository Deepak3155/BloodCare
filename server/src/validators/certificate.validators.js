const { z } = require('zod');

exports.generateCertificateSchema = z.object({
  certificateType: z.string().optional()
}).strict();
