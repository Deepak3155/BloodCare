const express = require('express');
const controller = require('../controllers/notification.controller');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect); // All authenticated users can access their own notifications

router.get('/unread-count', controller.getUnreadCount);
router.patch('/read-all', controller.markAllAsRead);
router.get('/', controller.getNotifications);
router.get('/:id', controller.getNotificationById);
router.patch('/:id/read', controller.markAsRead);

module.exports = router;
