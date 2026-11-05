const Notification = require('../models/Notification');
const { NOTIFICATION_PRIORITY, NOTIFICATION_CHANNEL } = require('../constants');

exports.createNotification = async (data, options = {}) => {
  const { userId, type, title, message, priority, relatedEntityType, relatedEntityId, channel } = data;
  const { session } = options;

  if (relatedEntityId) {
    // Idempotent creation if relatedEntityId is present
    const query = { userId, type, relatedEntityId };
    const update = {
      $setOnInsert: {
        userId, type, title, message, priority, relatedEntityType, relatedEntityId, channel
      }
    };
    
    const result = await Notification.findOneAndUpdate(query, update, { upsert: true, new: true, session });
    return result;
  } else {
    // Non-idempotent creation if no entity id
    const result = await Notification.create([{
      userId, type, title, message, priority, relatedEntityType, relatedEntityId, channel
    }], { session });
    return result[0];
  }
};

exports.getUserNotifications = async (userId, query = {}) => {
  const { page = 1, limit = 20, unreadOnly } = query;
  
  const filter = { userId };
  if (unreadOnly === 'true') {
    filter.read = false;
  }

  const skip = (page - 1) * limit;
  const notifications = await Notification.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);

  const total = await Notification.countDocuments(filter);

  return {
    notifications,
    pagination: {
      total,
      page: parseInt(page),
      limit: parseInt(limit),
      pages: Math.ceil(total / limit)
    }
  };
};

exports.getNotificationById = async (userId, id) => {
  const notification = await Notification.findOne({ _id: id, userId });
  if (!notification) {
    const error = new Error('Notification not found');
    error.statusCode = 404;
    throw error;
  }
  return notification;
};

exports.markAsRead = async (userId, id) => {
  const notification = await Notification.findOne({ _id: id, userId });
  if (!notification) {
    const error = new Error('Notification not found');
    error.statusCode = 404;
    throw error;
  }

  if (!notification.read) {
    notification.read = true;
    notification.readAt = new Date();
    await notification.save();
  }
  
  return notification;
};

exports.markAllAsRead = async (userId) => {
  const result = await Notification.updateMany(
    { userId, read: false },
    { $set: { read: true, readAt: new Date() } }
  );
  return { modifiedCount: result.modifiedCount };
};

exports.getUnreadCount = async (userId) => {
  const count = await Notification.countDocuments({ userId, read: false });
  return { unreadCount: count };
};
