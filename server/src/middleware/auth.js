const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');

async function protect(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;

    if (!token) {
      return res.status(401).json({ success: false, error: 'NOT_AUTHENTICATED', message: 'No token provided' });
    }

    let payload;
    try {
      payload = jwt.verify(token, env.JWT_SECRET);
    } catch (err) {
      return res.status(401).json({ success: false, error: 'INVALID_TOKEN', message: 'Invalid or expired token' });
    }

    const user = await User.findById(payload.id);
    if (!user) {
      return res.status(401).json({ success: false, error: 'USER_NOT_FOUND', message: 'User no longer exists' });
    }

    req.user = { id: String(user._id), email: user.email, role: user.role, name: user.name };
    next();
  } catch (err) {
    next(err);
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, error: 'FORBIDDEN', message: 'Insufficient role' });
    }
    next();
  };
}

module.exports = { protect, requireRole };
