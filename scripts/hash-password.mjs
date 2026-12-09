#!/usr/bin/env node
// vieclam.cv — generate a PBKDF2 password hash for an admin_users row.
//
// Usage:
//   node scripts/hash-password.mjs 'my-strong-password'
//
// Prints a hash in the storage format verified by src/lib/auth.ts:
//   pbkdf2$100000$<saltBase64>$<hashBase64>     (PBKDF2-HMAC-SHA256, 32-byte key)
//
// Seed a production admin (via the D1 console / wrangler) with e.g.:
//   INSERT INTO admin_users (username, email, password_hash, display_name)
//   VALUES ('admin', 'you@example.com', '<printed hash>', 'Quản trị viên');
import { pbkdf2Sync, randomBytes } from 'node:crypto';

const password = process.argv[2];
if (!password) {
  console.error('Usage: node scripts/hash-password.mjs <password>');
  process.exit(1);
}

const ITERATIONS = 100_000;
const salt = randomBytes(16);
const hash = pbkdf2Sync(password, salt, ITERATIONS, 32, 'sha256');
console.log(`pbkdf2$${ITERATIONS}$${salt.toString('base64')}$${hash.toString('base64')}`);
