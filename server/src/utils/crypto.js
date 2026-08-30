const crypto = require('crypto');
const env = require('../config/env');

const ALGO = 'aes-256-gcm';

function getKey() {
  // Derive a stable 32-byte key from whatever string CREDENTIAL_ENCRYPTION_KEY is,
  // so the app doesn't crash if the operator sets a non-hex/non-32-byte value.
  return crypto.createHash('sha256').update(String(env.CREDENTIAL_ENCRYPTION_KEY)).digest();
}

/** Encrypt a plaintext credential (access/refresh token) for storage at rest. */
function encrypt(plainText) {
  if (plainText === null || plainText === undefined) return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, getKey(), iv);
  const encrypted = Buffer.concat([cipher.update(String(plainText), 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return [iv.toString('hex'), authTag.toString('hex'), encrypted.toString('hex')].join(':');
}

/** Decrypt a value previously produced by encrypt(). Returns null on any failure. */
function decrypt(payload) {
  if (!payload) return null;
  try {
    const [ivHex, tagHex, dataHex] = payload.split(':');
    const decipher = crypto.createDecipheriv(ALGO, getKey(), Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]);
    return decrypted.toString('utf8');
  } catch (err) {
    console.error('[crypto] Failed to decrypt stored credential:', err.message);
    return null;
  }
}

module.exports = { encrypt, decrypt };
