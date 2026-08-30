const Workflow = require('../models/Workflow');
const integrationService = require('./integrationService');
const executionService = require('./executionService');
const { IntegrationError } = require('../integrations/baseIntegration');

let timer = null;

/**
 * Find the first trigger node on a workflow configured for Gmail, e.g. a node
 * added as { type: 'trigger', data: { provider: 'gmail', config: { query, maxResults } } }
 * via the canvas or prompt-generated workflows (see aiService.buildDeterministicWorkflow).
 */
function findGmailTriggerNode(workflow) {
  return (workflow.nodes || []).find(
    (node) => node.type === 'trigger' && node.data?.provider === 'gmail'
  );
}

/**
 * One polling pass: for every active workflow with a Gmail trigger node, check
 * that user's inbox for unread mail matching the trigger's query, kick off a
 * run per matching message (the orchestrator gets the email as `inputs.email`),
 * and mark each handled message read so it isn't picked up again next pass.
 *
 * This intentionally does NOT throw — a single user's expired token or a
 * transient Gmail API error should never stop polling for everyone else.
 */
async function pollOnce() {
  let workflows;
  try {
    workflows = await Workflow.find({ status: 'active' });
  } catch (err) {
    console.error('[gmailPoller] Failed to list workflows:', err.message);
    return;
  }

  const candidates = workflows.filter((wf) => findGmailTriggerNode(wf));
  if (candidates.length === 0) return;

  await Promise.all(
    candidates.map(async (workflow) => {
      const triggerNode = findGmailTriggerNode(workflow);
      const config = triggerNode.data?.config || {};
      const userQuery = config.query || config.filter || '';
      const query = `is:unread ${userQuery}`.trim();
      const ownerId = workflow.owner;
      const workflowId = workflow._id || workflow.id;

      let result;
      try {
        result = await integrationService.runProviderAction(ownerId, 'gmail', 'read_full', {
          query,
          maxResults: config.maxResults || 5,
        });
      } catch (err) {
        if (err instanceof IntegrationError) {
          // Not connected / expired / not configured — nothing to do until the
          // user reconnects Gmail. Quietly skip rather than spamming logs.
          return;
        }
        console.error(`[gmailPoller] Failed to read Gmail for workflow ${workflowId}:`, err.message);
        return;
      }

      for (const email of result.messages || []) {
        try {
          await executionService.startExecution(ownerId, workflowId, {
            email,
            trigger: 'gmail_new_email',
          });
        } catch (err) {
          console.error(`[gmailPoller] Failed to start execution for workflow ${workflowId}:`, err.message);
          continue; // eslint-disable-line no-continue
        }

        try {
          await integrationService.runProviderAction(ownerId, 'gmail', 'mark_read', {
            messageId: email.id,
          });
        } catch (err) {
          console.error(`[gmailPoller] Failed to mark message ${email.id} read:`, err.message);
        }
      }
    })
  );
}

function startPolling(intervalMs) {
  if (timer) return;
  // Give the server a few seconds to finish booting before the first pass.
  timer = setInterval(() => {
    pollOnce().catch((err) => console.error('[gmailPoller] Unhandled error during poll:', err));
  }, intervalMs);
  if (typeof timer.unref === 'function') timer.unref();
  console.log(`[gmailPoller] Started — checking for new mail every ${Math.round(intervalMs / 1000)}s`);
}

function stopPolling() {
  if (timer) clearInterval(timer);
  timer = null;
}

module.exports = { pollOnce, startPolling, stopPolling };
