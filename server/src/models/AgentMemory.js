const mongoose = require('mongoose');
const { createMemoryModel } = require('../utils/memoryModel');
const { createDualModel } = require('../utils/dualModel');

const agentMemorySchema = new mongoose.Schema(
  {
    workflow: { type: mongoose.Schema.Types.ObjectId, ref: 'Workflow', required: true },
    execution: { type: mongoose.Schema.Types.ObjectId, ref: 'Execution', required: true },
    agentId: {
      type: String,
      enum: ['planner', 'execution', 'validation', 'recovery', 'monitoring'],
      required: true,
    },
    key: { type: String, required: true },
    value: { type: mongoose.Schema.Types.Mixed },
    confidenceScore: { type: Number, default: null },
  },
  { timestamps: true }
);

const MongooseAgentMemory =
  mongoose.models.AgentMemory || mongoose.model('AgentMemory', agentMemorySchema);
const MemoryAgentMemory = createMemoryModel('AgentMemory', { confidenceScore: null });

module.exports = createDualModel(MongooseAgentMemory, MemoryAgentMemory);
