/**
 * Common interface every third-party integration wraps itself behind, so
 * agents and services never talk to a provider SDK directly (spec: "wrap
 * every integration behind the baseIntegration interface").
 */
class IntegrationError extends Error {
  constructor(code, message) {
    super(message || code);
    this.code = code;
  }
}

class BaseIntegration {
  constructor(provider) {
    this.provider = provider;
  }

  /** Build the OAuth authorization URL the user is redirected to. Override in subclass. */
  // eslint-disable-next-line no-unused-vars
  getAuthUrl(state) {
    throw new IntegrationError('NOT_IMPLEMENTED', `${this.provider} does not implement getAuthUrl`);
  }

  /** Exchange an OAuth callback code for tokens. Override in subclass. */
  // eslint-disable-next-line no-unused-vars
  async exchangeCode(code) {
    throw new IntegrationError('NOT_IMPLEMENTED', `${this.provider} does not implement exchangeCode`);
  }

  /**
   * Execute a provider action (e.g. "send", "post_message", "append_row").
   * `credentials` is the decrypted { accessToken, refreshToken, meta } for this user, or null
   * when the user has not connected this provider.
   */
  // eslint-disable-next-line no-unused-vars
  async run(action, config, credentials) {
    throw new IntegrationError('NOT_IMPLEMENTED', `${this.provider} does not implement run()`);
  }

  requireCredentials(credentials) {
    if (!credentials || !credentials.accessToken) {
      throw new IntegrationError(
        'INTEGRATION_NOT_CONNECTED',
        `${this.provider} is not connected for this user`
      );
    }
  }
}

module.exports = { BaseIntegration, IntegrationError };
