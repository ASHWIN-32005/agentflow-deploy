const integrationService = require('../services/integrationService');
const aiService = require('../services/aiService');
const { IntegrationError } = require('../integrations/baseIntegration');

const DEFAULT_ACTION_BY_PROVIDER = {
  gmail: 'send',
  slack: 'post_message',
  discord: 'post_message',
  'google-sheets': 'append_row',
};

function interpolate(str, context) {
  if (typeof str !== 'string') return str;
  // Node ids are generated as `${type}-${n}` (e.g. "ai-2"), so the path
  // segment between {{ }} must allow hyphens, not just \w (word chars).
  return str.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (_match, path) => {
    const value = path.split('.').reduce((acc, key) => (acc == null ? acc : acc[key]), context);
    return value === undefined || value === null ? '' : String(value);
  });
}

function resolveConfig(config, context) {
  if (!config || typeof config !== 'object') return config;
  const resolved = {};
  Object.entries(config).forEach(([key, value]) => {
    resolved[key] = typeof value === 'string' ? interpolate(value, context) : value;
  });
  return resolved;
}

async function runTriggerNode(node, context) {
  return { triggered: true, config: node.data?.config || {}, inputs: context.inputs || {} };
}

async function runActionNode(node, context, userId) {
  const provider = node.data?.provider;
  const config = resolveConfig(node.data?.config || {}, context);

  if (!provider || provider === 'none') {
    return { skipped: true, reason: 'No provider configured on this action node', config };
  }

  const action = config.action || DEFAULT_ACTION_BY_PROVIDER[provider];
  if (!action) {
    throw new IntegrationError('UNSUPPORTED_ACTION', `No default action for provider "${provider}"`);
  }

  return integrationService.runProviderAction(userId, provider, action, config);
}

async function runAiNode(node, context) {
  const config = resolveConfig(node.data?.config || {}, context);
  const task = config.task || 'generic';
  const basePrompt = config.prompt || node.data?.label || 'Process the workflow input';

  const taskPrompts = {
    summarize: `Summarize the following content concisely:\n\n${JSON.stringify(context.inputs || {})}`,
    generate_reply: `Draft a professional reply based on this context:\n\n${JSON.stringify(context.inputs || {})}`,
    extract_fields: `Extract structured fields as JSON from this content:\n\n${JSON.stringify(context.inputs || {})}`,
    generic: basePrompt,
  };

  const prompt = taskPrompts[task] || basePrompt;
  const { text, source } = await aiService.generateText(prompt);
  return { task, output: text, source };
}

async function runLogicNode(node, context) {
  const config = resolveConfig(node.data?.config || {}, context);
  const { field, operator = '==', value } = config;
  const subject = field ? field.split('.').reduce((acc, key) => (acc == null ? acc : acc[key]), context) : undefined;

  let matched = true;
  if (field !== undefined) {
    switch (operator) {
      case '>':
        matched = Number(subject) > Number(value);
        break;
      case '<':
        matched = Number(subject) < Number(value);
        break;
      case '>=':
        matched = Number(subject) >= Number(value);
        break;
      case '<=':
        matched = Number(subject) <= Number(value);
        break;
      case '!=':
        matched = String(subject) !== String(value);
        break;
      default:
        matched = String(subject) === String(value);
    }
  }

  return { matched, subject, operator, value };
}

/** Execution Agent — runs a single node against the correct integration or AI provider. */
async function run(node, context, userId) {
  switch (node.type) {
    case 'trigger':
      return runTriggerNode(node, context);
    case 'action':
      return runActionNode(node, context, userId);
    case 'ai':
      return runAiNode(node, context);
    case 'logic':
    case 'condition':
      return runLogicNode(node, context);
    default:
      return { skipped: true, reason: `Unknown node type "${node.type}"` };
  }
}

module.exports = { run };
