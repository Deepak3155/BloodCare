const notificationService = require('../services/notification.service');
const { successResponse } = require('../utils/response');

exports.getNotifications = async (req, res, next) => {
  try {
    const result = await notificationService.getUserNotifications(req.user.sub, req.query);
    return successResponse(res, 200, 'Notifications retrieved successfully', result);
  } catch (error) {
    next(error);
  }
};

exports.getNotificationById = async (req, res, next) => {
  try {
    const result = await notificationService.getNotificationById(req.user.sub, req.params.id);
    return successResponse(res, 200, 'Notification retrieved successfully', result);
  } catch (error) {
    next(error);
  }
};

exports.markAsRead = async (req, res, next) => {
  try {
    const result = await notificationService.markAsRead(req.user.sub, req.params.id);
    return successResponse(res, 200, 'Notification marked as read', result);
  } catch (error) {
    next(error);
  }
};

exports.markAllAsRead = async (req, res, next) => {
  try {
    const result = await notificationService.markAllAsRead(req.user.sub);
    return successResponse(res, 200, 'All notifications marked as read', result);
  } catch (error) {
    next(error);
  }
};

exports.getUnreadCount = async (req, res, next) => {
  try {
    const result = await notificationService.getUnreadCount(req.user.sub);
    return successResponse(res, 200, 'Unread count retrieved', result);
  } catch (error) {
    next(error);
  }
};
