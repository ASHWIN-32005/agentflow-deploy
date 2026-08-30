const mongoose = require('mongoose');
const { createMemoryModel } = require('../utils/memoryModel');
const { createDualModel } = require('../utils/dualModel');

const integrationSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    provider: {
      type: String,
      enum: ['gmail', 'slack', 'google-sheets', 'discord', 'openrouter', 'gemini'],
      required: true,
    },
    isConnected: { type: Boolean, default: false },
    scopes: { type: [String], default: [] },
    accessTokenEncrypted: { type: String, default: null, select: false },
    refreshTokenEncrypted: { type: String, default: null, select: false },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
    expiresAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const MongooseIntegration =
  mongoose.models.Integration || mongoose.model('Integration', integrationSchema);
const MemoryIntegration = createMemoryModel('Integration', {
  isConnected: false,
  scopes: [],
  accessTokenEncrypted: null,
  refreshTokenEncrypted: null,
  meta: {},
  expiresAt: null,
});

module.exports = createDualModel(MongooseIntegration, MemoryIntegration);
