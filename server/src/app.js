const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');

const env = require('./config/env');
const { getMode } = require('./config/db');
const executionQueue = require('./queues/executionQueue');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const workflowRoutes = require('./routes/workflowRoutes');
const executionRoutes = require('./routes/executionRoutes');
const integrationRoutes = require('./routes/integrationRoutes');
const notificationRoutes = require('./routes/notificationRoutes');

function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin: env.CLIENT_URL,
      credentials: true,
    })
  );
  app.use(compression());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));

  app.get('/api/health', (req, res) => {
    res.json({
      success: true,
      data: {
        status: 'ok',
        service: 'agentflow-ai-server',
        dbMode: getMode(),
        queueMode: executionQueue.getMode(),
        // Booleans only — never expose the actual secret values.
        keys: {
          jwtSecretSet: env.JWT_SECRET !== 'dev_insecure_secret_change_me',
          credentialEncryptionKeySet: env.CREDENTIAL_ENCRYPTION_KEY !== 'dev_insecure_32_byte_key_change_me!',
          openrouterConfigured: Boolean(env.OPENROUTER_API_KEY),
          geminiConfigured: Boolean(env.GEMINI_API_KEY),
          gmailConfigured: Boolean(env.GMAIL_CLIENT_ID && env.GMAIL_CLIENT_SECRET),
          slackConfigured: Boolean(env.SLACK_CLIENT_ID && env.SLACK_CLIENT_SECRET),
          discordConfigured: Boolean(env.DISCORD_CLIENT_ID && env.DISCORD_BOT_TOKEN),
          googleSheetsConfigured: Boolean(env.GOOGLE_SHEETS_CLIENT_ID && env.GOOGLE_SHEETS_CLIENT_SECRET),
        },
        timestamp: new Date().toISOString(),
      },
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/workflows', workflowRoutes);
  app.use('/api/executions', executionRoutes);
  app.use('/api/integrations', integrationRoutes);
  app.use('/api/notifications', notificationRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
