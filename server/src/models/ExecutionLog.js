const mongoose = require('mongoose');
const { createMemoryModel } = require('../utils/memoryModel');
const { createDualModel } = require('../utils/dualModel');

const executionLogSchema = new mongoose.Schema(
  {
    execution: { type: mongoose.Schema.Types.ObjectId, ref: 'Execution', required: true },
    workflow: { type: mongoose.Schema.Types.ObjectId, ref: 'Workflow', required: true },
    nodeId: { type: String, default: null },
    agent: {
      type: String,
      enum: ['planner', 'execution', 'validation', 'recovery', 'monitoring'],
      required: true,
    },
    level: { type: String, enum: ['info', 'warning', 'error', 'success'], default: 'info' },
    message: { type: String, required: true },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

const MongooseExecutionLog =
  mongoose.models.ExecutionLog || mongoose.model('ExecutionLog', executionLogSchema);
const MemoryExecutionLog = createMemoryModel('ExecutionLog', { level: 'info', metadata: {} });

module.exports = createDualModel(MongooseExecutionLog, MemoryExecutionLog);
