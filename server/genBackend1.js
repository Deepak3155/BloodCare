const fs = require('fs');
const path = require('path');

const writeFiles = (baseDir, files) => {
  for (const [filename, content] of Object.entries(files)) {
    const fullPath = path.join(baseDir, filename);
    const dir = path.dirname(fullPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(fullPath, content.trim());
  }
};

const srcDir = path.join(__dirname, 'src');

const files = {
  'models/DonorScreening.js': `
const mongoose = require('mongoose');

const screeningResponseSchema = new mongoose.Schema({
  questionCode: { type: String, required: true },
  answer: { type: mongoose.Schema.Types.Mixed, required: true },
  notes: { type: String }
}, { _id: false });

const donorScreeningSchema = new mongoose.Schema({
  screeningCode: { type: String, required: true, unique: true },
  donorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Donor', required: true },
  appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', required: true },
  donationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Donation' },
  screeningDate: { type: Date, required: true, default: Date.now },
  conductedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  vitals: {
    bloodPressure: String,
    pulse: Number,
    temperature: Number,
    hemoglobin: Number,
    weight: Number
  },
  responses: [screeningResponseSchema],
  screeningOutcome: { type: String, enum: ['PENDING', 'ELIGIBLE', 'DEFERRED', 'INELIGIBLE', 'REQUIRES_REVIEW'], default: 'PENDING' },
  deferralId: { type: mongoose.Schema.Types.ObjectId, ref: 'Deferral' },
  notes: { type: String }
}, { timestamps: true });

donorScreeningSchema.index({ donorId: 1 });
donorScreeningSchema.index({ appointmentId: 1 });
donorScreeningSchema.index({ screeningCode: 1 });

module.exports = mongoose.model('DonorScreening', donorScreeningSchema);
`,
  'validators/appointment.validators.js': `
const { z } = require('zod');

exports.createAppointmentSchema = z.object({
  branchId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid branchId'),
  campId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid campId').optional(),
  appointmentDate: z.string().datetime(),
  startTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid format (HH:MM)'),
  endTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid format (HH:MM)').optional(),
  appointmentType: z.string().optional()
});

exports.rescheduleAppointmentSchema = z.object({
  appointmentDate: z.string().datetime(),
  startTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid format (HH:MM)'),
  endTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid format (HH:MM)').optional()
});
`,
  'validators/screening.validators.js': `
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
`,
  'validators/donation.validators.js': `
const { z } = require('zod');

exports.completeCollectionSchema = z.object({
  collectionVolume: z.number().positive(),
  collectionUnit: z.string().default('ml'),
  collectionStartTime: z.string().datetime(),
  collectionEndTime: z.string().datetime(),
  notes: z.string().optional()
});
`
};

writeFiles(srcDir, files);

// Also append DonorScreening to models/index.js
const modelsIndexPath = path.join(srcDir, 'models', 'index.js');
let modelsIndex = fs.readFileSync(modelsIndexPath, 'utf8');
if (!modelsIndex.includes('DonorScreening')) {
  modelsIndex = modelsIndex.replace('module.exports = {', "const DonorScreening = require('./DonorScreening');\n\nmodule.exports = {");
  modelsIndex = modelsIndex.replace('module.exports = {', "module.exports = {\n  DonorScreening,");
  fs.writeFileSync(modelsIndexPath, modelsIndex);
}

console.log('Backend Models and Validators generated.');
