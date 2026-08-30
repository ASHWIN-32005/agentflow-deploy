const Notification = require('../models/Notification');
const { emitNotification } = require('../config/socket');

async function create({ ownerId, workflowId = null, executionId = null, type = 'info', title, message }) {
  const notification = await Notification.create({
    owner: ownerId,
    workflow: workflowId,
    execution: executionId,
    type,
    title,
    message,
    isRead: false,
  });

  emitNotification(ownerId, notification);
  return notification;
}

async function listForUser(ownerId, { limit = 30 } = {}) {
  return Notification.find({ owner: ownerId }).sort({ createdAt: -1 }).limit(Number(limit));
}

async function markRead(ownerId, notificationId) {
  const notification = await Notification.findById(notificationId);
  if (!notification || String(notification.owner) !== String(ownerId)) {
    const err = new Error('Notification not found');
    err.status = 404;
    err.code = 'NOTIFICATION_NOT_FOUND';
    throw err;
  }
  notification.isRead = true;
  await notification.save();
  return notification;
}

module.exports = { create, listForUser, markRead };
