const plannerAgent = require('./plannerAgent');
const executionAgent = require('./executionAgent');
const validationAgent = require('./validationAgent');
const recoveryAgent = require('./recoveryAgent');
const monitoringAgent = require('./monitoringAgent');
const notificationService = require('../services/notificationService');
const { emitExecutionStatus } = require('../config/socket');

const MAX_RETRIES = 3;

// In-memory per-execution control flags so pause/resume/cancel can steer a
// run that is already looping through nodes. Cheap and process-local, which
// is fine here since Phase 6's BullMQ worker runs the same orchestrator
// in-process per job.
const controls = new Map();

function getControl(executionId) {
  const key = String(executionId);
  if (!controls.has(key)) controls.set(key, { paused: false, cancelled: false });
  return controls.get(key);
}

function pauseExecution(executionId) {
  getControl(executionId).paused = true;
}

function resumeExecution(executionId) {
  getControl(executionId).paused = false;
}

function cancelExecution(executionId) {
  const ctrl = getControl(executionId);
  ctrl.cancelled = true;
  ctrl.paused = false;
}

function clearControl(executionId) {
  controls.delete(String(executionId));
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

let langGraphChecked = null;
function checkLangGraphAvailability() {
  if (langGraphChecked !== null) return langGraphChecked;
  try {
    // eslint-disable-next-line global-require
    require.resolve('@langchain/langgraph');
    langGraphChecked = 'available';
  } catch {
    langGraphChecked = 'not-installed';
  }
  return langGraphChecked;
}

async function waitWhilePaused(execution) {
  const ctrl = getControl(execution._id || execution.id);
  if (!ctrl.paused) return;

  execution.status = 'PAUSED';
  await execution.save();
  emitExecutionStatus(execution._id || execution.id, 'PAUSED');

  while (ctrl.paused && !ctrl.cancelled) {
    // eslint-disable-next-line no-await-in-loop
    await sleep(400);
  }

  if (!ctrl.cancelled) {
    execution.status = 'RUNNING';
    await execution.save();
    emitExecutionStatus(execution._id || execution.id, 'RUNNING');
  }
}

async function finalize(execution, status, extra = {}) {
  execution.status = status;
  execution.endTime = new Date();
  execution.currentNode = null;
  const start = execution.startTime ? new Date(execution.startTime).getTime() : Date.now();
  execution.duration = Date.now() - start;
  Object.assign(execution, extra);
  await execution.save();
  emitExecutionStatus(execution._id || execution.id, status);
  clearControl(execution._id || execution.id);
}

/**
 * Orchestrator — runs a workflow through the fixed agent chain (planner ->
 * execution -> validation -> recovery -> monitoring), honoring pause /
 * resume / cancel, and persisting the full timeline as it goes.
 */
async function runWorkflow(execution, workflow, userId) {
  const executionId = execution._id || execution.id;
  const workflowId = workflow._id || workflow.id;

  execution.status = 'RUNNING';
  execution.startTime = new Date();
  execution.langGraph = checkLangGraphAvailability();
  await execution.save();
  emitExecutionStatus(executionId, 'RUNNING');

  await monitoringAgent.record({
    executionId,
    workflowId,
    agent: 'monitoring',
    level: 'info',
    message: 'Execution started',
    metadata: { langGraph: execution.langGraph },
  });

  const plan = plannerAgent.plan(workflow);
  await monitoringAgent.record({
    executionId,
    workflowId,
    agent: 'planner',
    level: plan.warnings.length ? 'warning' : 'success',
    message: `Planned ${plan.order.length} node(s) with confidence ${plan.confidence}`,
    metadata: { order: plan.order, confidence: plan.confidence, warnings: plan.warnings },
  });

  const context = { inputs: execution.inputs || {} };
  const nodeMap = new Map((workflow.nodes || []).map((n) => [n.id, n]));

  for (const nodeId of plan.order) {
    const ctrl = getControl(executionId);
    // eslint-disable-next-line no-await-in-loop
    await waitWhilePaused(execution);
    if (ctrl.cancelled) {
      await monitoringAgent.record({
        executionId,
        workflowId,
        nodeId,
        agent: 'monitoring',
        level: 'warning',
        message: 'Execution cancelled by user',
      });
      // eslint-disable-next-line no-await-in-loop
      await finalize(execution, 'CANCELLED', { outputs: context });
      return execution;
    }

    const node = nodeMap.get(nodeId);
    if (!node) continue; // eslint-disable-line no-continue

    execution.currentNode = nodeId;
    // eslint-disable-next-line no-await-in-loop
    await execution.save();

    // eslint-disable-next-line no-await-in-loop
    await monitoringAgent.record({
      executionId,
      workflowId,
      nodeId,
      agent: 'execution',
      level: 'info',
      message: `Running node "${node.data?.label || nodeId}"`,
      metadata: { type: node.type, provider: node.data?.provider },
    });

    let attempt = 0;
    // eslint-disable-next-line no-constant-condition
    while (true) {
      try {
        // eslint-disable-next-line no-await-in-loop
        const output = await executionAgent.run(node, context, userId);
        validationAgent.validate(node, output);
        context[nodeId] = output;

        // eslint-disable-next-line no-await-in-loop
        await monitoringAgent.record({
          executionId,
          workflowId,
          nodeId,
          agent: 'validation',
          level: 'success',
          message: `Node "${node.data?.label || nodeId}" completed and validated`,
          metadata: { output },
        });
        break;
      } catch (err) {
        // eslint-disable-next-line no-await-in-loop
        await monitoringAgent.record({
          executionId,
          workflowId,
          nodeId,
          agent: 'execution',
          level: 'error',
          message: err.message,
          metadata: { code: err.code || 'UNKNOWN' },
        });

        const { classification, decision, delayMs } = recoveryAgent.decide(err, attempt, MAX_RETRIES);

        // eslint-disable-next-line no-await-in-loop
        await monitoringAgent.record({
          executionId,
          workflowId,
          nodeId,
          agent: 'recovery',
          level: decision === 'escalate' ? 'error' : 'warning',
          message: `Classified as ${classification} -> ${decision}`,
          metadata: { classification, decision, attempt },
        });

        if (decision === 'retry_with_backoff') {
          attempt += 1;
          execution.retryCount = (execution.retryCount || 0) + 1;
          execution.status = 'RETRYING';
          // eslint-disable-next-line no-await-in-loop
          await execution.save();
          emitExecutionStatus(executionId, 'RETRYING');
          // eslint-disable-next-line no-await-in-loop
          await sleep(delayMs);

          // Cancellation can arrive while we're asleep in backoff — honor it
          // immediately rather than firing off another retry attempt first.
          if (ctrl.cancelled) {
            // eslint-disable-next-line no-await-in-loop
            await monitoringAgent.record({
              executionId,
              workflowId,
              nodeId,
              agent: 'monitoring',
              level: 'warning',
              message: 'Execution cancelled by user during retry backoff',
            });
            // eslint-disable-next-line no-await-in-loop
            await finalize(execution, 'CANCELLED', { outputs: context });
            return execution;
          }

          execution.status = 'RUNNING';
          // eslint-disable-next-line no-await-in-loop
          await execution.save();
          emitExecutionStatus(executionId, 'RUNNING');
          // eslint-disable-next-line no-continue
          continue;
        }

        // eslint-disable-next-line no-await-in-loop
        await finalize(execution, 'FAILED', {
          error: { code: classification, message: err.message, nodeId },
          outputs: context,
        });

        // eslint-disable-next-line no-await-in-loop
        await notificationService.create({
          ownerId: userId,
          workflowId,
          executionId,
          type: 'escalation',
          title: `Workflow "${workflow.name}" failed`,
          message: `Node "${node.data?.label || nodeId}" failed: ${err.message}`,
        });

        return execution;
      }
    }
  }

  await finalize(execution, 'COMPLETED', { outputs: context });
  await monitoringAgent.record({
    executionId,
    workflowId,
    agent: 'monitoring',
    level: 'success',
    message: 'Execution completed successfully',
  });
  await notificationService.create({
    ownerId: userId,
    workflowId,
    executionId,
    type: 'success',
    title: `Workflow "${workflow.name}" completed`,
    message: `All ${plan.order.length} node(s) executed successfully.`,
  });

  return execution;
}

module.exports = {
  runWorkflow,
  pauseExecution,
  resumeExecution,
  cancelExecution,
  checkLangGraphAvailability,
};
