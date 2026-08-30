const { IntegrationError } = require('../integrations/baseIntegration');

const REQUIRED_FIELDS = {
  gmail: { send: ['messageId'], read: ['messages'] },
  slack: { post_message: ['ts'] },
  discord: { post_message: ['messageId'] },
  'google-sheets': { append_row: ['updates'], read_range: ['values'] },
};

function missingFieldsError(message) {
  return new IntegrationError('MISSING_FIELDS', message);
}

/** Validation Agent — verifies a node's output contains the fields its type/provider requires. */
function validate(node, output) {
  if (output === undefined || output === null) {
    throw missingFieldsError(`Node "${node.id}" produced no output`);
  }

  if (output.skipped) return { valid: true, skipped: true };

  if (node.type === 'action' && node.data?.provider && node.data.provider !== 'none') {
    const config = node.data.config || {};
    const action = config.action || null;
    const providerRules = REQUIRED_FIELDS[node.data.provider];
    const requiredFields = providerRules ? providerRules[action] || Object.values(providerRules)[0] : null;

    if (requiredFields) {
      const missing = requiredFields.filter((field) => output[field] === undefined);
      if (missing.length > 0) {
        throw missingFieldsError(`Node "${node.id}" is missing required field(s): ${missing.join(', ')}`);
      }
    }
  }

  if (node.type === 'ai' && !output.output) {
    throw missingFieldsError(`AI node "${node.id}" produced empty output`);
  }

  if ((node.type === 'logic' || node.type === 'condition') && output.matched === undefined) {
    throw missingFieldsError(`Condition node "${node.id}" did not evaluate to a boolean`);
  }

  return { valid: true };
}

module.exports = { validate };
