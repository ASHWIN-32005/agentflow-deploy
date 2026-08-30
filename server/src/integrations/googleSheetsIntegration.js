const { google } = require('googleapis');
const env = require('../config/env');
const { BaseIntegration, IntegrationError } = require('./baseIntegration');

const SCOPES = ['https://www.googleapis.com/auth/spreadsheets', 'https://www.googleapis.com/auth/userinfo.email'];

function client() {
  return new google.auth.OAuth2(
    env.GOOGLE_SHEETS_CLIENT_ID,
    env.GOOGLE_SHEETS_CLIENT_SECRET,
    env.GOOGLE_SHEETS_REDIRECT_URI
  );
}

class GoogleSheetsIntegration extends BaseIntegration {
  constructor() {
    super('google-sheets');
  }

  getAuthUrl(state) {
    if (!env.GOOGLE_SHEETS_CLIENT_ID) {
      throw new IntegrationError(
        'INTEGRATION_NOT_CONFIGURED',
        'GOOGLE_SHEETS_CLIENT_ID is not set on the server'
      );
    }
    return client().generateAuthUrl({ access_type: 'offline', prompt: 'consent', scope: SCOPES, state });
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
    oAuth2Client.setCredentials({ access_token: credentials.accessToken, refresh_token: credentials.refreshToken });
    return oAuth2Client;
  }

  async run(action, config, credentials) {
    this.requireCredentials(credentials);
    const sheets = google.sheets({ version: 'v4', auth: this.authorizedClient(credentials) });

    try {
      if (action === 'append_row') {
        const res = await sheets.spreadsheets.values.append({
          spreadsheetId: config.spreadsheetId,
          range: config.range || 'Sheet1!A:A',
          valueInputOption: 'USER_ENTERED',
          requestBody: { values: [config.values || []] },
        });
        return { updates: res.data.updates };
      }

      if (action === 'read_range') {
        const res = await sheets.spreadsheets.values.get({
          spreadsheetId: config.spreadsheetId,
          range: config.range || 'Sheet1!A:Z',
        });
        return { values: res.data.values || [] };
      }

      throw new IntegrationError('UNSUPPORTED_ACTION', `Google Sheets integration has no action "${action}"`);
    } catch (err) {
      if (err.code) throw err;
      const status = err.response?.status;
      if (status === 401) throw new IntegrationError('AUTH_EXPIRED', 'Google Sheets authorization expired');
      if (status === 429) throw new IntegrationError('RATE_LIMIT', 'Google Sheets API rate limit exceeded');
      throw new IntegrationError('API_FAILURE', err.message || 'Google Sheets API request failed');
    }
  }
}

module.exports = new GoogleSheetsIntegration();
