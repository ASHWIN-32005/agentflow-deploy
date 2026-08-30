const crypto = require('crypto');
const Integration = require('../models/Integration');
const { encrypt, decrypt } = require('../utils/crypto');
const { IntegrationError } = require('../integrations/baseIntegration');
const gmailIntegration = require('../integrations/gmailIntegration');
const slackIntegration = require('../integrations/slackIntegration');
const discordIntegration = require('../integrations/discordIntegration');
const googleSheetsIntegration = require('../integrations/googleSheetsIntegration');

const REGISTRY = {
  gmail: gmailIntegration,
  slack: slackIntegration,
  discord: discordIntegration,
  'google-sheets': googleSheetsIntegration,
};

const PROVIDERS = Object.keys(REGISTRY);

function getIntegrationModule(provider) {
  const mod = REGISTRY[provider];
  if (!mod) {
    const err = new Error(`Unknown integration provider "${provider}"`);
    err.status = 400;
    err.code = 'UNKNOWN_PROVIDER';
    throw err;
  }
  return mod;
}

async function listUserIntegrations(userId) {
  const records = await Integration.find({ owner: userId });
  const byProvider = new Map(records.map((r) => [r.provider, r]));

  return PROVIDERS.map((provider) => {
    const rec = byProvider.get(provider);
    return {
      provider,
      isConnected: Boolean(rec?.isConnected),
      scopes: rec?.scopes || [],
      expiresAt: rec?.expiresAt || null,
      updatedAt: rec?.updatedAt || null,
      meta: rec?.meta || {},
    };
  });
}

async function getStatus(userId) {
  const integrations = await listUserIntegrations(userId);
  return integrations.reduce((acc, i) => {
    acc[i.provider] = { isConnected: i.isConnected, expiresAt: i.expiresAt };
    return acc;
  }, {});
}

function buildOAuthState(userId, provider) {
  return Buffer.from(JSON.stringify({ userId, provider, nonce: crypto.randomBytes(6).toString('hex') })).toString(
    'base64url'
  );
}

function parseOAuthState(state) {
  try {
    return JSON.parse(Buffer.from(state, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

async function startOAuth(userId, provider) {
  const mod = getIntegrationModule(provider);
  const state = buildOAuthState(userId, provider);
  const url = mod.getAuthUrl(state);
  return { url };
}

async function handleOAuthCallback(provider, code, state) {
  const parsed = parseOAuthState(state);
  if (!parsed || parsed.provider !== provider) {
    const err = new Error('Invalid or expired OAuth state');
    err.status = 400;
    err.code = 'INVALID_OAUTH_STATE';
    throw err;
  }

  const mod = getIntegrationModule(provider);
  const tokenSet = await mod.exchangeCode(code);

  let record = await Integration.findOne({ owner: parsed.userId, provider });
  const payload = {
    owner: parsed.userId,
    provider,
    isConnected: true,
    scopes: tokenSet.scopes || [],
    accessTokenEncrypted: encrypt(tokenSet.accessToken),
    refreshTokenEncrypted: encrypt(tokenSet.refreshToken),
    expiresAt: tokenSet.expiresAt || null,
    meta: tokenSet.meta || {},
  };

  if (record) {
    Object.assign(record, payload);
    if (typeof record.save === 'function') await record.save();
  } else {
    record = await Integration.create(payload);
  }

  return { provider, userId: parsed.userId };
}

async function manualConnect(userId, provider, { accessToken, refreshToken, meta } = {}) {
  getIntegrationModule(provider);
  const payload = {
    owner: userId,
    provider,
    isConnected: true,
    scopes: [],
    accessTokenEncrypted: encrypt(accessToken),
    refreshTokenEncrypted: encrypt(refreshToken || null),
    meta: meta || {},
  };
  let record = await Integration.findOne({ owner: userId, provider });
  if (record) {
    Object.assign(record, payload);
    if (typeof record.save === 'function') await record.save();
  } else {
    record = await Integration.create(payload);
  }
  return record;
}

async function getDecryptedCredentials(userId, provider) {
  const record = await Integration.findOne({ owner: userId, provider }).select('+accessTokenEncrypted +refreshTokenEncrypted');
  if (!record || !record.isConnected) return null;
  return {
    accessToken: decrypt(record.accessTokenEncrypted),
    refreshToken: decrypt(record.refreshTokenEncrypted),
    meta: record.meta || {},
    expiresAt: record.expiresAt,
  };
}

/** Run a provider action on behalf of a user, going through baseIntegration. */
async function runProviderAction(userId, provider, action, config) {
  const mod = getIntegrationModule(provider);

  // Discord posts via the shared server bot token, not a per-user credential.
  if (provider === 'discord') {
    return mod.run(action, config, null);
  }

  const credentials = await getDecryptedCredentials(userId, provider);
  if (!credentials) {
    throw new IntegrationError('INTEGRATION_NOT_CONNECTED', `${provider} is not connected for this user`);
  }
  return mod.run(action, config, credentials);
}

module.exports = {
  PROVIDERS,
  listUserIntegrations,
  getStatus,
  startOAuth,
  handleOAuthCallback,
  manualConnect,
  runProviderAction,
  getDecryptedCredentials,
};
