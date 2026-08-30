const mongoose = require('mongoose');
const { createMemoryModel } = require('../utils/memoryModel');
const { createDualModel } = require('../utils/dualModel');

const executionSchema = new mongoose.Schema(
  {
    workflow: { type: mongoose.Schema.Types.ObjectId, ref: 'Workflow', required: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    workflowSnapshot: { type: mongoose.Schema.Types.Mixed, required: true },
    status: {
      type: String,
      enum: ['PENDING', 'RUNNING', 'COMPLETED', 'FAILED', 'RETRYING', 'PAUSED', 'CANCELLED'],
      default: 'PENDING',
    },
    currentNode: { type: String, default: null },
    startTime: { type: Date, default: null },
    endTime: { type: Date, default: null },
    duration: { type: Number, default: null },
    inputs: { type: mongoose.Schema.Types.Mixed, default: {} },
    outputs: { type: mongoose.Schema.Types.Mixed, default: {} },
    error: { type: mongoose.Schema.Types.Mixed, default: null },
    retryCount: { type: Number, default: 0 },
    langGraph: { type: String, enum: ['available', 'not-installed'], default: 'not-installed' },
  },
  { timestamps: true }
);

const MongooseExecution = mongoose.models.Execution || mongoose.model('Execution', executionSchema);
const MemoryExecution = createMemoryModel('Execution', {
  status: 'PENDING',
  currentNode: null,
  startTime: null,
  endTime: null,
  duration: null,
  inputs: {},
  outputs: {},
  error: null,
  retryCount: 0,
});

module.exports = createDualModel(MongooseExecution, MemoryExecution);
