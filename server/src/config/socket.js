const { Server } = require('socket.io');
const env = require('./env');

let io = null;

function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: env.CLIENT_URL,
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    // Clients join a room per execution id to receive only relevant events.
    socket.on('subscribe:execution', (executionId) => {
      if (executionId) socket.join(`execution:${executionId}`);
    });
    socket.on('unsubscribe:execution', (executionId) => {
      if (executionId) socket.leave(`execution:${executionId}`);
    });
    socket.on('subscribe:user', (userId) => {
      if (userId) socket.join(`user:${userId}`);
    });
  });

  return io;
}

function getIO() {
  return io;
}

/** Emit an agent timeline event to everyone watching a given execution. */
function emitAgentEvent(executionId, event) {
  if (!io) return;
  io.to(`execution:${executionId}`).emit('agent:event', { executionId, ...event });
}

/** Emit a notification to a specific user's room. */
function emitNotification(userId, notification) {
  if (!io) return;
  io.to(`user:${userId}`).emit('notification:new', notification);
}

/** Emit a high-level execution status change. */
function emitExecutionStatus(executionId, status) {
  if (!io) return;
  io.to(`execution:${executionId}`).emit('execution:status', { executionId, status });
}

module.exports = { initSocket, getIO, emitAgentEvent, emitNotification, emitExecutionStatus };
