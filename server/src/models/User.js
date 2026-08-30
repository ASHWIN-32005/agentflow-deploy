const mongoose = require('mongoose');
const { createMemoryModel } = require('../utils/memoryModel');
const { createDualModel } = require('../utils/dualModel');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ['admin', 'operator'], default: 'operator' },
    lastLogin: { type: Date, default: null },
  },
  { timestamps: true }
);

const MongooseUser = mongoose.models.User || mongoose.model('User', userSchema);
const MemoryUser = createMemoryModel('User', { role: 'operator', lastLogin: null });

module.exports = createDualModel(MongooseUser, MemoryUser);
