const integrationService = require('../services/integrationService');
const env = require('../config/env');

async function list(req, res, next) {
  try {
    const integrations = await integrationService.listUserIntegrations(req.user.id);
    res.json({ success: true, data: { integrations } });
  } catch (err) {
    next(err);
  }
}

async function status(req, res, next) {
  try {
    const data = await integrationService.getStatus(req.user.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function oauthStart(req, res, next) {
  try {
    const { url } = await integrationService.startOAuth(req.user.id, req.params.provider);
    res.json({ success: true, data: { url } });
  } catch (err) {
    next(err);
  }
}

async function oauthCallback(req, res) {
  const { provider } = req.params;
  const { code, state, error: providerError } = req.query;

  if (providerError) {
    return res.redirect(`${env.CLIENT_URL}/integrations?error=${encodeURIComponent(providerError)}`);
  }

  try {
    await integrationService.handleOAuthCallback(provider, code, state);
    return res.redirect(`${env.CLIENT_URL}/integrations?connected=${provider}`);
  } catch (err) {
    console.error(`[integrations] OAuth callback failed for ${provider}:`, err.message);
    return res.redirect(`${env.CLIENT_URL}/integrations?error=${encodeURIComponent(err.message)}`);
  }
}

function oauthError(req, res) {
  res.redirect(`${env.CLIENT_URL}/integrations?error=${encodeURIComponent(req.query.message || 'oauth_failed')}`);
}

async function manualConnect(req, res, next) {
  try {
    const { provider, accessToken, refreshToken, meta } = req.body;
    const record = await integrationService.manualConnect(req.user.id, provider, { accessToken, refreshToken, meta });
    res.status(201).json({ success: true, data: { integration: record } });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, status, oauthStart, oauthCallback, oauthError, manualConnect };
