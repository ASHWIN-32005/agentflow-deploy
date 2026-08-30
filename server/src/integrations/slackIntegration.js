const axios = require('axios');
const env = require('../config/env');
const { BaseIntegration, IntegrationError } = require('./baseIntegration');

class SlackIntegration extends BaseIntegration {
  constructor() {
    super('slack');
  }

  getAuthUrl(state) {
    if (!env.SLACK_CLIENT_ID) {
      throw new IntegrationError('INTEGRATION_NOT_CONFIGURED', 'SLACK_CLIENT_ID is not set on the server');
    }
    const params = new URLSearchParams({
      client_id: env.SLACK_CLIENT_ID,
      scope: 'chat:write,channels:read,channels:history',
      redirect_uri: env.SLACK_REDIRECT_URI,
      state,
    });
    return `https://slack.com/oauth/v2/authorize?${params.toString()}`;
  }

  async exchangeCode(code) {
    const { data } = await axios.post(
      'https://slack.com/api/oauth.v2.access',
      new URLSearchParams({
        client_id: env.SLACK_CLIENT_ID,
        client_secret: env.SLACK_CLIENT_SECRET,
        code,
        redirect_uri: env.SLACK_REDIRECT_URI,
      })
    );
    if (!data.ok) throw new IntegrationError('API_FAILURE', data.error || 'Slack OAuth exchange failed');
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token || null,
      expiresAt: null,
      scopes: (data.scope || '').split(','),
      meta: { teamId: data.team?.id, teamName: data.team?.name, botUserId: data.bot_user_id },
    };
  }

  async run(action, config, credentials) {
    this.requireCredentials(credentials);
    try {
      if (action === 'post_message') {
        const { data } = await axios.post(
          'https://slack.com/api/chat.postMessage',
          { channel: config.channel, text: config.text || config.message },
          { headers: { Authorization: `Bearer ${credentials.accessToken}` } }
        );
        if (!data.ok) {
          if (data.error === 'invalid_auth' || data.error === 'token_expired') {
            throw new IntegrationError('AUTH_EXPIRED', 'Slack authorization expired');
          }
          if (data.error === 'ratelimited') throw new IntegrationError('RATE_LIMIT', 'Slack rate limit exceeded');
          throw new IntegrationError('API_FAILURE', data.error || 'Slack API request failed');
        }
        return { ts: data.ts, channel: data.channel };
      }

      throw new IntegrationError('UNSUPPORTED_ACTION', `Slack integration has no action "${action}"`);
    } catch (err) {
      if (err.code) throw err;
      throw new IntegrationError('API_FAILURE', err.message || 'Slack API request failed');
    }
  }
}

module.exports = new SlackIntegration();
