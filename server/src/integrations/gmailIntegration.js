const { google } = require('googleapis');
const env = require('../config/env');
const { BaseIntegration, IntegrationError } = require('./baseIntegration');

// gmail.modify is a superset of gmail.readonly (read + label/mark-as-read writes,
// but never permanent delete) — needed so the polling trigger can mark a
// processed message as read via the "mark_read" action.
const SCOPES = [
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/userinfo.email',
];

function client() {
  return new google.auth.OAuth2(env.GMAIL_CLIENT_ID, env.GMAIL_CLIENT_SECRET, env.GMAIL_REDIRECT_URI);
}

function encodeMessage({ to, subject, body, inReplyTo, references }) {
  const headers = [`To: ${to}`, `Subject: ${subject || ''}`];
  if (inReplyTo) headers.push(`In-Reply-To: ${inReplyTo}`);
  if (references) headers.push(`References: ${references}`);
  headers.push('Content-Type: text/plain; charset=utf-8');
  const message = [...headers, '', body || ''].join('\n');
  return Buffer.from(message).toString('base64url');
}

function headerValue(headers, name) {
  const match = (headers || []).find((h) => h.name?.toLowerCase() === name.toLowerCase());
  return match ? match.value : '';
}

/** Recursively find and decode the first text/plain (falling back to text/html) body part. */
function decodeBody(payload) {
  if (!payload) return '';
  if (payload.body?.data) {
    return Buffer.from(payload.body.data, 'base64').toString('utf8');
  }
  const parts = payload.parts || [];
  const plain = parts.find((p) => p.mimeType === 'text/plain');
  if (plain?.body?.data) return Buffer.from(plain.body.data, 'base64').toString('utf8');
  const html = parts.find((p) => p.mimeType === 'text/html');
  if (html?.body?.data) return Buffer.from(html.body.data, 'base64').toString('utf8');
  for (const part of parts) {
    const nested = decodeBody(part);
    if (nested) return nested;
  }
  return '';
}

async function fetchMessageDetails(gmail, id) {
  const res = await gmail.users.messages.get({ userId: 'me', id, format: 'full' });
  const headers = res.data.payload?.headers || [];
  return {
    id: res.data.id,
    threadId: res.data.threadId,
    from: headerValue(headers, 'From'),
    to: headerValue(headers, 'To'),
    subject: headerValue(headers, 'Subject'),
    messageIdHeader: headerValue(headers, 'Message-ID'),
    snippet: res.data.snippet || '',
    body: decodeBody(res.data.payload) || res.data.snippet || '',
  };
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

      if (action === 'read_full') {
        const res = await gmail.users.messages.list({
          userId: 'me',
          maxResults: config.maxResults || 5,
          q: config.query || '',
        });
        const ids = (res.data.messages || []).map((m) => m.id);
        const messages = await Promise.all(ids.map((id) => fetchMessageDetails(gmail, id)));
        return { messages };
      }

      if (action === 'reply') {
        const original = config.inReplyToMessageId
          ? await fetchMessageDetails(gmail, config.inReplyToMessageId)
          : null;

        const to = config.to || original?.from;
        if (!to) {
          throw new IntegrationError(
            'INVALID_CONFIG',
            'gmail "reply" action requires "to" (or "inReplyToMessageId" to reply to)'
          );
        }

        let subject = config.subject || original?.subject || '';
        if (subject && !/^re:/i.test(subject.trim())) subject = `Re: ${subject}`;

        const raw = encodeMessage({
          to,
          subject,
          body: config.body || '',
          inReplyTo: original?.messageIdHeader,
          references: original?.messageIdHeader,
        });

        const res = await gmail.users.messages.send({
          userId: 'me',
          requestBody: { raw, threadId: config.threadId || original?.threadId },
        });
        return { messageId: res.data.id, threadId: res.data.threadId };
      }

      if (action === 'mark_read') {
        if (!config.messageId) {
          throw new IntegrationError('INVALID_CONFIG', 'gmail "mark_read" action requires "messageId"');
        }
        await gmail.users.messages.modify({
          userId: 'me',
          id: config.messageId,
          requestBody: { removeLabelIds: ['UNREAD'] },
        });
        return { messageId: config.messageId, marked: true };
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
