const notificationService = require('../services/notificationService');

async function list(req, res, next) {
  try {
    const notifications = await notificationService.listForUser(req.user.id, { limit: req.query.limit });
    res.json({ success: true, data: { notifications } });
  } catch (err) {
    next(err);
  }
}

async function markRead(req, res, next) {
  try {
    const notification = await notificationService.markRead(req.user.id, req.params.id);
    res.json({ success: true, data: { notification } });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, markRead };
