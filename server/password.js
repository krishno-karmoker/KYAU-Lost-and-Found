const crypto = require('crypto');
const { Buffer } = require('buffer');

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');

  return `${salt}:${hash}`;
}

function verifyPassword(password, savedPassword) {
  if (typeof savedPassword !== 'string') {
    return false;
  }

  const [salt, savedHash] = savedPassword.split(':');

  if (!salt || !savedHash) {
    return false;
  }

  const hashedPassword = hashPassword(password, salt);
  const [, hash] = hashedPassword.split(':');

  if (Buffer.byteLength(savedHash, 'hex') !== Buffer.byteLength(hash, 'hex')) {
    return false;
  }

  return crypto.timingSafeEqual(Buffer.from(savedHash, 'hex'), Buffer.from(hash, 'hex'));
}

module.exports = {
  hashPassword,
  verifyPassword,
};
