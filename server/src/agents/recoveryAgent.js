const KNOWN_CODES = ['MISSING_FIELDS', 'API_FAILURE', 'AUTH_EXPIRED', 'RATE_LIMIT', 'INTEGRATION_NOT_CONNECTED'];

const NON_RETRYABLE = new Set(['MISSING_FIELDS', 'AUTH_EXPIRED', 'INTEGRATION_NOT_CONNECTED', 'UNSUPPORTED_ACTION']);

function classify(err) {
  if (err && KNOWN_CODES.includes(err.code)) return err.code;
  if (err && err.code === 'UNSUPPORTED_ACTION') return 'MISSING_FIELDS';
  return 'TRANSIENT';
}

/**
 * Recovery Agent — classifies a node-execution failure and decides whether
 * to retry with exponential backoff or escalate to the operator.
 */
function decide(err, retryCount = 0, maxRetries = 3) {
  const classification = classify(err);

  if (NON_RETRYABLE.has(classification)) {
    return { classification, decision: 'escalate', delayMs: 0 };
  }

  if (retryCount >= maxRetries) {
    return { classification, decision: 'escalate', delayMs: 0 };
  }

  const baseDelay = classification === 'RATE_LIMIT' ? 5000 : 1000;
  const delayMs = baseDelay * 2 ** retryCount;
  return { classification, decision: 'retry_with_backoff', delayMs };
}

module.exports = { classify, decide };
