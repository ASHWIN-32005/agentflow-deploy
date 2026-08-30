const Workflow = require('../models/Workflow');
const Execution = require('../models/Execution');

function notFoundError(message = 'Workflow not found') {
  const err = new Error(message);
  err.status = 404;
  err.code = 'WORKFLOW_NOT_FOUND';
  return err;
}

async function assertOwnership(workflowId, ownerId) {
  const workflow = await Workflow.findById(workflowId);
  if (!workflow || String(workflow.owner) !== String(ownerId)) {
    throw notFoundError();
  }
  return workflow;
}

async function createWorkflow(ownerId, payload) {
  const workflow = await Workflow.create({
    name: payload.name,
    description: payload.description || '',
    owner: ownerId,
    status: payload.status || 'draft',
    triggerConfig: payload.triggerConfig || { type: 'manual' },
    nodes: payload.nodes || [],
    edges: payload.edges || [],
    tags: payload.tags || [],
    version: 1,
    generationSource: 'manual',
  });
  return workflow;
}

async function listWorkflows(ownerId, { search = '', status, page = 1, limit = 20 } = {}) {
  const filter = { owner: ownerId };
  if (status) filter.status = status;
  if (search) filter.$or = [{ name: { $regex: search, $options: 'i' } }, { description: { $regex: search, $options: 'i' } }];

  const skip = (Number(page) - 1) * Number(limit);
  const [items, total] = await Promise.all([
    Workflow.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(Number(limit)),
    Workflow.countDocuments(filter),
  ]);

  return {
    items,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total,
      pages: Math.max(1, Math.ceil(total / Number(limit))),
    },
  };
}

async function getWorkflow(ownerId, workflowId) {
  return assertOwnership(workflowId, ownerId);
}

async function updateWorkflow(ownerId, workflowId, payload) {
  const workflow = await assertOwnership(workflowId, ownerId);

  const updatable = ['name', 'description', 'status', 'triggerConfig', 'nodes', 'edges', 'tags'];
  updatable.forEach((key) => {
    if (payload[key] !== undefined) workflow[key] = payload[key];
  });
  workflow.version = (workflow.version || 1) + 1;
  await workflow.save();
  return workflow;
}

async function duplicateWorkflow(ownerId, workflowId) {
  const source = await assertOwnership(workflowId, ownerId);
  const src = typeof source.toObject === 'function' ? source.toObject() : source;
  const clone = await Workflow.create({
    name: `${src.name} (copy)`,
    description: src.description,
    owner: ownerId,
    status: 'draft',
    triggerConfig: src.triggerConfig,
    nodes: src.nodes,
    edges: src.edges,
    tags: src.tags,
    version: 1,
    generationSource: src.generationSource || 'manual',
    generatedFromPrompt: src.generatedFromPrompt || '',
  });
  return clone;
}

async function deleteWorkflow(ownerId, workflowId) {
  await assertOwnership(workflowId, ownerId);
  await Workflow.findByIdAndDelete(workflowId);
  return { deleted: true };
}

async function getDashboardStats(ownerId) {
  const [workflows, executions] = await Promise.all([
    Workflow.find({ owner: ownerId }),
    Execution.find({ owner: ownerId }).sort({ createdAt: -1 }).limit(200),
  ]);

  const workflowsByStatus = workflows.reduce(
    (acc, w) => {
      acc[w.status] = (acc[w.status] || 0) + 1;
      return acc;
    },
    { draft: 0, active: 0, paused: 0, archived: 0 }
  );

  const totalExecutions = executions.length;
  const completed = executions.filter((e) => e.status === 'COMPLETED').length;
  const failed = executions.filter((e) => e.status === 'FAILED').length;
  const running = executions.filter((e) => ['RUNNING', 'RETRYING'].includes(e.status)).length;
  const successRate = totalExecutions === 0 ? 0 : Math.round((completed / totalExecutions) * 100);

  return {
    totalWorkflows: workflows.length,
    workflowsByStatus,
    totalExecutions,
    runningExecutions: running,
    completedExecutions: completed,
    failedExecutions: failed,
    successRate,
    recentExecutions: executions.slice(0, 8),
  };
}

module.exports = {
  createWorkflow,
  listWorkflows,
  getWorkflow,
  updateWorkflow,
  duplicateWorkflow,
  deleteWorkflow,
  getDashboardStats,
  assertOwnership,
};
