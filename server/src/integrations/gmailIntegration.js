const { google } = require('googleapis');
const env = require('../config/env');
const { BaseIntegration, IntegrationError } = require('./baseIntegration');

const SCOPES = [
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/userinfo.email',
];

function client() {
  return new google.auth.OAuth2(env.GMAIL_CLIENT_ID, env.GMAIL_CLIENT_SECRET, env.GMAIL_REDIRECT_URI);
}

function encodeMessage({ to, subject, body }) {
  const message = [
    `To: ${to}`,
    `Subject: ${subject}`,
    'Content-Type: text/plain; charset=utf-8',
    '',
    body || '',
  ].join('\n');
  return Buffer.from(message).toString('base64url');
}

class GmailIntegration extends BaseIntegration {
  constructor() {
    super('gmail');
  }

  getAuthUrl(state) {
    if (!env.GMAIL_CLIENT_ID) {
      throw new IntegrationError('INTEGRATION_NOT_CONFIGURED', 'GMAIL_CLIENT_ID is not set on the server');
    }
    return client().generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent',
      scope: SCOPES,
      state,
    });
  }

  async exchangeCode(code) {
    const oAuth2Client = client();
    const { tokens } = await oAuth2Client.getToken(code);
    return {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token || null,
      expiresAt: tokens.expiry_date ? new Date(tokens.expiry_date) : null,
      scopes: SCOPES,
    };
  }

  authorizedClient(credentials) {
    const oAuth2Client = client();
    oAuth2Client.setCredentials({
      access_token: credentials.accessToken,
      refresh_token: credentials.refreshToken,
    });
    return oAuth2Client;
  }

  async run(action, config, credentials) {
    this.requireCredentials(credentials);
    const gmail = google.gmail({ version: 'v1', auth: this.authorizedClient(credentials) });

    try {
      if (action === 'send') {
        const raw = encodeMessage(config);
        const res = await gmail.users.messages.send({ userId: 'me', requestBody: { raw } });
        return { messageId: res.data.id, threadId: res.data.threadId };
      }

      if (action === 'read') {
        const res = await gmail.users.messages.list({
          userId: 'me',
          maxResults: config.maxResults || 5,
          q: config.query || '',
        });
        return { messages: res.data.messages || [] };
      }

      throw new IntegrationError('UNSUPPORTED_ACTION', `Gmail integration has no action "${action}"`);
    } catch (err) {
      if (err.code) throw err;
      const status = err.response?.status;
      if (status === 401) throw new IntegrationError('AUTH_EXPIRED', 'Gmail authorization expired');
      if (status === 429) throw new IntegrationError('RATE_LIMIT', 'Gmail API rate limit exceeded');
      throw new IntegrationError('API_FAILURE', err.message || 'Gmail API request failed');
    }
  }
}

module.exports = new GmailIntegration();
