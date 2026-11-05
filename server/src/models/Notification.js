const mongoose = require('mongoose');
const { NOTIFICATION_CHANNEL, NOTIFICATION_PRIORITY } = require('../constants');

const notificationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, required: true },
  title: { type: String, required: true },
  message: { type: String, required: true },
  priority: { type: String, enum: Object.values(NOTIFICATION_PRIORITY), default: NOTIFICATION_PRIORITY.NORMAL },
  relatedEntityType: { type: String },
  relatedEntityId: { type: mongoose.Schema.Types.ObjectId },
  channel: { type: String, enum: Object.values(NOTIFICATION_CHANNEL), default: NOTIFICATION_CHANNEL.IN_APP },
  read: { type: Boolean, default: false },
  readAt: { type: Date },
  deliveredAt: { type: Date }
}, { timestamps: true });

notificationSchema.index({ userId: 1 });
notificationSchema.index({ read: 1 });
notificationSchema.index({ createdAt: 1 });
notificationSchema.index({ userId: 1, type: 1, relatedEntityId: 1 }, { unique: true, partialFilterExpression: { relatedEntityId: { $exists: true, $type: 'objectId' } } });

module.exports = mongoose.model('Notification', notificationSchema);