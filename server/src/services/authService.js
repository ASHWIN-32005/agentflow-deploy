const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');

const BCRYPT_COST = 12;

function signToken(user) {
  return jwt.sign({ id: String(user._id || user.id) }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

function toPublicUser(user) {
  const obj = typeof user.toObject === 'function' ? user.toObject() : user;
  const { password, _id, ...rest } = obj;
  return { id: String(_id || user._id), ...rest };
}

async function register({ name, email, password }) {
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    const err = new Error('An account with this email already exists');
    err.status = 409;
    err.code = 'EMAIL_IN_USE';
    throw err;
  }

  const hashed = await bcrypt.hash(password, BCRYPT_COST);
  const role = 'operator';
  const user = await User.create({ name, email: email.toLowerCase(), password: hashed, role });

  const token = signToken(user);
  return { token, user: toPublicUser(user) };
}

async function login({ email, password }) {
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  if (!user) {
    const err = new Error('Invalid email or password');
    err.status = 401;
    err.code = 'INVALID_CREDENTIALS';
    throw err;
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    const err = new Error('Invalid email or password');
    err.status = 401;
    err.code = 'INVALID_CREDENTIALS';
    throw err;
  }

  user.lastLogin = new Date().toISOString();
  await user.save();

  const token = signToken(user);
  return { token, user: toPublicUser(user) };
}

async function getProfile(userId) {
  const user = await User.findById(userId);
  if (!user) {
    const err = new Error('User not found');
    err.status = 404;
    err.code = 'USER_NOT_FOUND';
    throw err;
  }
  return toPublicUser(user);
}

module.exports = { register, login, getProfile, toPublicUser };
