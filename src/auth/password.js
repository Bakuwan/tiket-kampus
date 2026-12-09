import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const deriveKey = promisify(scrypt);
const options = { N: 65536, r: 8, p: 2, maxmem: 80 * 1024 * 1024 };
const hashPattern = /^scrypt-v1\$([0-9a-f]{32})\$([0-9a-f]{128})$/;

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await deriveKey(password, salt, 64, options);
  return ['scrypt-v1', salt.toString('hex'), key.toString('hex')].join('$');
}

export async function verifyPassword(password, storedHash) {
  const parts = hashPattern.exec(storedHash ?? '');
  // Use the same derivation work for unknown emails and incorrect passwords.
  const salt = parts ? Buffer.from(parts[1], 'hex') : Buffer.alloc(16);
  const expected = parts ? Buffer.from(parts[2], 'hex') : Buffer.alloc(64);
  const key = await deriveKey(password, salt, 64, options);
  return timingSafeEqual(key, expected) && Boolean(parts);
}
