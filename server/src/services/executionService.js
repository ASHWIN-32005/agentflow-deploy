const Execution = require('../models/Execution');
const ExecutionLog = require('../models/ExecutionLog');
const workflowService = require('./workflowService');
const orchestrator = require('../agents/orchestrator');
const executionQueue = require('../queues/executionQueue');

function notFoundError() {
  const err = new Error('Execution not found');
  err.status = 404;
  err.code = 'EXECUTION_NOT_FOUND';
  return err;
}

async function assertOwnership(executionId, ownerId) {
  const execution = await Execution.findById(executionId);
  if (!execution || String(execution.owner) !== String(ownerId)) throw notFoundError();
  return execution;
}

/**
 * Kick off a workflow run. The run itself happens asynchronously (Phase 6
 * hands this same call to a BullMQ worker instead of running it inline) so
 * the API responds immediately with the execution record the client can
 * subscribe to over Socket.IO.
 */
async function startExecution(ownerId, workflowId, inputs = {}) {
  const workflow = await workflowService.assertOwnership(workflowId, ownerId);
  const snapshot = typeof workflow.toObject === 'function' ? workflow.toObject() : workflow;

  const execution = await Execution.create({
    workflow: workflowId,
    owner: ownerId,
    workflowSnapshot: snapshot,
    status: 'PENDING',
    inputs,
    outputs: {},
    retryCount: 0,
  });

  // Hands off to the execution queue: BullMQ/Redis when configured, an
  // in-process fallback otherwise. Either way the orchestrator persists all
  // state changes + emits socket events itself; this call just kicks it off.
  try {
    await executionQueue.enqueueExecution({ execution, workflowSnapshot: snapshot, userId: ownerId });
  } catch (err) {
    console.error('[executionService] Failed to enqueue execution, running inline:', err);
    setImmediate(() => {
      orchestrator.runWorkflow(execution, snapshot, ownerId).catch(async (runErr) => {
        console.error('[executionService] Unhandled orchestrator error:', runErr);
        try {
          execution.status = 'FAILED';
          execution.error = { code: 'INTERNAL_ERROR', message: runErr.message };
          execution.endTime = new Date();
          if (typeof execution.save === 'function') await execution.save();
        } catch (saveErr) {
          console.error('[executionService] Failed to persist error state:', saveErr);
        }
      });
    });
  }

  return execution;
}

async function listExecutions(ownerId, { workflowId, status, page = 1, limit = 20 } = {}) {
  const filter = { owner: ownerId };
  if (workflowId) filter.workflow = workflowId;
  if (status) filter.status = status;

  const skip = (Number(page) - 1) * Number(limit);
  const [items, total] = await Promise.all([
    Execution.find(filter).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
    Execution.countDocuments(filter),
  ]);

  return {
    items,
    pagination: { page: Number(page), limit: Number(limit), total, pages: Math.max(1, Math.ceil(total / Number(limit))) },
  };
}

async function getExecution(ownerId, executionId) {
  return assertOwnership(executionId, ownerId);
}

async function getTimeline(ownerId, executionId) {
  await assertOwnership(executionId, ownerId);
  return ExecutionLog.find({ execution: executionId }).sort({ createdAt: 1 });
}

async function pauseExecution(ownerId, executionId) {
  const execution = await assertOwnership(executionId, ownerId);
  if (!['RUNNING', 'RETRYING'].includes(execution.status)) {
    const err = new Error(`Cannot pause an execution with status ${execution.status}`);
    err.status = 409;
    err.code = 'INVALID_STATE';
    throw err;
  }
  orchestrator.pauseExecution(executionId);
  return execution;
}

async function resumeExecution(ownerId, executionId) {
  const execution = await assertOwnership(executionId, ownerId);
  if (execution.status !== 'PAUSED') {
    const err = new Error(`Cannot resume an execution with status ${execution.status}`);
    err.status = 409;
    err.code = 'INVALID_STATE';
    throw err;
  }
  orchestrator.resumeExecution(executionId);
  return execution;
}

async function cancelExecution(ownerId, executionId) {
  const execution = await assertOwnership(executionId, ownerId);
  if (['COMPLETED', 'FAILED', 'CANCELLED'].includes(execution.status)) {
    const err = new Error(`Cannot cancel an execution with status ${execution.status}`);
    err.status = 409;
    err.code = 'INVALID_STATE';
    throw err;
  }
  orchestrator.cancelExecution(executionId);
  return execution;
}

module.exports = {
  startExecution,
  listExecutions,
  getExecution,
  getTimeline,
  pauseExecution,
  resumeExecution,
  cancelExecution,
};
