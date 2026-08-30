const env = require('../config/env');
const orchestrator = require('../agents/orchestrator');

let Queue = null;
let Worker = null;
let IORedis = null;
try {
  // eslint-disable-next-line global-require
  ({ Queue, Worker } = require('bullmq'));
  // eslint-disable-next-line global-require
  IORedis = require('ioredis');
} catch {
  Queue = null;
}

let queue = null;
let worker = null;
let mode = 'memory';

const QUEUE_NAME = 'agentflow-workflow-execution';

/**
 * Initializes the BullMQ/Redis-backed execution queue when REDIS_URL is
 * configured. Falls back to running executions inline (in-process) so local
 * dev and small deployments work without standing up Redis.
 */
function initQueue() {
  if (!env.REDIS_URL || !Queue) {
    mode = 'memory';
    console.warn(
      '[queue] REDIS_URL not set (or bullmq/ioredis unavailable) — using the in-memory execution queue fallback.'
    );
    return { mode };
  }

  try {
    const connection = new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null });

    queue = new Queue(QUEUE_NAME, { connection });
    worker = new Worker(
      QUEUE_NAME,
      async (job) => {
        // eslint-disable-next-line global-require
        const Execution = require('../models/Execution');
        const { executionId, workflowSnapshot, userId } = job.data;
        const liveExecution = await Execution.findById(executionId);
        if (!liveExecution) {
          console.warn(`[queue] Execution ${executionId} not found — skipping job ${job.id}`);
          return;
        }
        await orchestrator.runWorkflow(liveExecution, workflowSnapshot, userId);
      },
      { connection }
    );

    worker.on('failed', (job, err) => {
      console.error(`[queue] Job ${job?.id} failed:`, err.message);
    });

    mode = 'bullmq';
    console.log(`[queue] BullMQ worker listening on "${QUEUE_NAME}" (Redis-backed)`);
  } catch (err) {
    mode = 'memory';
    console.error('[queue] Failed to initialize BullMQ/Redis, falling back to in-memory execution:', err.message);
  }

  return { mode };
}

/**
 * Enqueue a workflow run. `execution` must be the live model instance (so
 * the in-memory fallback path, which cannot round-trip through JSON, can
 * mutate it directly); the BullMQ path re-fetches it inside the worker by id.
 */
async function enqueueExecution({ execution, workflowSnapshot, userId }) {
  const executionId = String(execution._id || execution.id);

  if (mode === 'bullmq' && queue) {
    await queue.add(
      'run',
      { executionId, workflowSnapshot, userId },
      { attempts: 1, removeOnComplete: 200, removeOnFail: 200 }
    );
    return { mode };
  }

  setImmediate(() => {
    orchestrator.runWorkflow(execution, workflowSnapshot, userId).catch((err) => {
      console.error('[queue] In-memory execution run failed:', err);
    });
  });
  return { mode };
}

function getMode() {
  return mode;
}

module.exports = { initQueue, enqueueExecution, getMode };
