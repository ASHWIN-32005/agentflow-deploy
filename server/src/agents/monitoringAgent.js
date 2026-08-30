const ExecutionLog = require('../models/ExecutionLog');
const { emitAgentEvent } = require('../config/socket');

/**
 * Monitoring Agent — the single place that writes the ExecutionLog timeline
 * and emits the matching Socket.IO event, so every other agent's step is
 * observable in real time without duplicating that plumbing everywhere.
 */
async function record({ executionId, workflowId, nodeId = null, agent, level = 'info', message, metadata = {} }) {
  const log = await ExecutionLog.create({
    execution: executionId,
    workflow: workflowId,
    nodeId,
    agent,
    level,
    message,
    metadata,
  });

  emitAgentEvent(executionId, {
    id: log._id || log.id,
    nodeId,
    agent,
    level,
    message,
    metadata,
    timestamp: log.createdAt,
  });

  return log;
}

module.exports = { record };
