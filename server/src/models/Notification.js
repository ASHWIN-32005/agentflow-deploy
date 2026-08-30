const mongoose = require('mongoose');
const { createMemoryModel } = require('../utils/memoryModel');
const { createDualModel } = require('../utils/dualModel');

const notificationSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    workflow: { type: mongoose.Schema.Types.ObjectId, ref: 'Workflow', default: null },
    execution: { type: mongoose.Schema.Types.ObjectId, ref: 'Execution', default: null },
    type: { type: String, enum: ['success', 'failure', 'escalation', 'info'], default: 'info' },
    title: { type: String, required: true },
    message: { type: String, required: true },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const MongooseNotification =
  mongoose.models.Notification || mongoose.model('Notification', notificationSchema);
const MemoryNotification = createMemoryModel('Notification', { type: 'info', isRead: false });

module.exports = createDualModel(MongooseNotification, MemoryNotification);
