const mongoose = require('mongoose');
const env = require('./env');

let mode = 'memory'; // 'mongo' | 'memory'

/**
 * True once Mongoose is actually connected. Read live (not cached at
 * require-time) so models can pick the right backend even though Mongo
 * connects asynchronously after the model files are first required.
 */
function isMongoConnected() {
  return mongoose.connection.readyState === 1;
}

function getMode() {
  return isMongoConnected() ? 'mongo' : 'memory';
}

async function connectDB() {
  if (!env.MONGODB_URI) {
    mode = 'memory';
    console.warn(
      '[db] MONGODB_URI not set — using the in-memory data store fallback. ' +
        'Data will not persist across restarts. Set MONGODB_URI (e.g. MongoDB Atlas) for real persistence.'
    );
    return { mode };
  }

  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 8000,
    });
    mode = 'mongo';
    console.log('[db] Connected to MongoDB');
  } catch (err) {
    mode = 'memory';
    console.error(
      `[db] Failed to connect to MongoDB (${err.message}). Falling back to the in-memory data store.`
    );
  }

  mongoose.connection.on('disconnected', () => {
    console.warn('[db] MongoDB disconnected — subsequent requests fall back to the in-memory store.');
  });

  return { mode };
}

module.exports = { connectDB, isMongoConnected, getMode };
