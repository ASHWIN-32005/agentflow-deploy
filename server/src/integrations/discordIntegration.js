const axios = require('axios');
const env = require('../config/env');
const { BaseIntegration, IntegrationError } = require('./baseIntegration');

class DiscordIntegration extends BaseIntegration {
  constructor() {
    super('discord');
  }

  getAuthUrl(state) {
    if (!env.DISCORD_CLIENT_ID) {
      throw new IntegrationError('INTEGRATION_NOT_CONFIGURED', 'DISCORD_CLIENT_ID is not set on the server');
    }
    const params = new URLSearchParams({
      client_id: env.DISCORD_CLIENT_ID,
      redirect_uri: env.DISCORD_REDIRECT_URI,
      response_type: 'code',
      scope: 'identify guilds',
      state,
    });
    return `https://discord.com/api/oauth2/authorize?${params.toString()}`;
  }

  async exchangeCode(code) {
    const { data } = await axios.post(
      'https://discord.com/api/oauth2/token',
      new URLSearchParams({
        client_id: env.DISCORD_CLIENT_ID,
        client_secret: env.DISCORD_CLIENT_SECRET,
        grant_type: 'authorization_code',
        code,
        redirect_uri: env.DISCORD_REDIRECT_URI,
      }),
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
    );
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token || null,
      expiresAt: data.expires_in ? new Date(Date.now() + data.expires_in * 1000) : null,
      scopes: (data.scope || '').split(' '),
    };
  }

  // Posting uses the server-wide bot token (a Discord bot cannot post as an
  // arbitrary user via OAuth) — the bot must be invited to the target guild.
  async run(action, config) {
    if (!env.DISCORD_BOT_TOKEN) {
      throw new IntegrationError('INTEGRATION_NOT_CONNECTED', 'DISCORD_BOT_TOKEN is not configured');
    }
    try {
      if (action === 'post_message') {
        const { data } = await axios.post(
          `https://discord.com/api/v10/channels/${config.channelId}/messages`,
          { content: config.text || config.message },
          { headers: { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}` } }
        );
        return { messageId: data.id };
      }
      throw new IntegrationError('UNSUPPORTED_ACTION', `Discord integration has no action "${action}"`);
    } catch (err) {
      if (err.code) throw err;
      const status = err.response?.status;
      if (status === 401) throw new IntegrationError('AUTH_EXPIRED', 'Discord bot token invalid or expired');
      if (status === 429) throw new IntegrationError('RATE_LIMIT', 'Discord API rate limit exceeded');
      throw new IntegrationError('API_FAILURE', err.message || 'Discord API request failed');
    }
  }
}

module.exports = new DiscordIntegration();
