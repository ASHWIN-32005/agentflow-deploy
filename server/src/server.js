const http = require('http');
const createApp = require('./app');
const env = require('./config/env');
const { connectDB } = require('./config/db');
const { initSocket } = require('./config/socket');
const executionQueue = require('./queues/executionQueue');
const gmailPollerService = require('./services/gmailPollerService');

async function main() {
  await connectDB();
  executionQueue.initQueue();
  gmailPollerService.startPolling(env.GMAIL_POLL_INTERVAL_MS);

  const app = createApp();
  const httpServer = http.createServer(app);
  initSocket(httpServer);

  httpServer.listen(env.PORT, () => {
    console.log(`[server] Agentflow_AI API listening on port ${env.PORT} (${env.NODE_ENV})`);
    console.log(`[server] CORS allowed origin: ${env.CLIENT_URL}`);
  });

  process.on('unhandledRejection', (err) => {
    console.error('[server] Unhandled rejection:', err);
  });
}

main().catch((err) => {
  console.error('[server] Fatal startup error:', err);
  process.exit(1);
});
