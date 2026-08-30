const mongoose = require('mongoose');
const { createMemoryModel } = require('../utils/memoryModel');
const { createDualModel } = require('../utils/dualModel');

const nodeSchema = new mongoose.Schema(
  {
    id: String,
    type: String,
    position: { x: Number, y: Number },
    data: mongoose.Schema.Types.Mixed,
  },
  { _id: false }
);

const edgeSchema = new mongoose.Schema(
  {
    id: String,
    source: String,
    target: String,
    animated: { type: Boolean, default: true },
    label: String,
  },
  { _id: false }
);

const workflowSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['draft', 'active', 'paused', 'archived'], default: 'draft' },
    triggerConfig: { type: mongoose.Schema.Types.Mixed, default: { type: 'manual' } },
    nodes: { type: [nodeSchema], default: [] },
    edges: { type: [edgeSchema], default: [] },
    version: { type: Number, default: 1 },
    tags: { type: [String], default: [] },
    generatedFromPrompt: { type: String, default: '' },
    generationSource: { type: String, enum: ['manual', 'openrouter', 'gemini', 'deterministic'], default: 'manual' },
  },
  { timestamps: true }
);

const MongooseWorkflow = mongoose.models.Workflow || mongoose.model('Workflow', workflowSchema);
const MemoryWorkflow = createMemoryModel('Workflow', {
  status: 'draft',
  nodes: [],
  edges: [],
  version: 1,
  tags: [],
});

module.exports = createDualModel(MongooseWorkflow, MemoryWorkflow);
