// vieclam.cv — admin auth: PBKDF2 password verification + signed session cookie.
//
// Password storage format (produced by scripts/hash-password.mjs):
//   pbkdf2$<iterations>$<saltBase64>$<hashBase64>   (PBKDF2-HMAC-SHA256, 32-byte key)
//
// Session cookie `vl_admin`:  base64url(JSON {uid, exp}) + "." + base64url(HMAC)
// The HMAC key is env.SESSION_SECRET when set; otherwise it falls back to the
// admin's own password_hash, so sessions invalidate automatically when the
// password changes (and no extra secret needs provisioning for the MVP).

const ITERATIONS = 100_000;
const COOKIE_NAME = 'vl_admin';
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function bytesToB64Url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64UrlToBytes(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  return b64ToBytes(padded);
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}

async function pbkdf2(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations, hash: 'SHA-256' },
    key,
    256,
  );
  return new Uint8Array(bits);
}

function bytesToB64(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

/** Verify a plaintext password against a stored `pbkdf2$…` hash. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
  const iterations = Number.parseInt(parts[1], 10);
  if (!Number.isFinite(iterations) || iterations <= 0) return false;
  let salt: Uint8Array;
  let expected: string;
  try {
    salt = b64ToBytes(parts[2]);
    expected = parts[3];
  } catch {
    return false;
  }
  const derived = await pbkdf2(password, salt, iterations);
  return timingSafeEqual(bytesToB64(derived), expected);
}

async function hmac(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  return bytesToB64Url(new Uint8Array(sig));
}

export interface AdminUser {
  id: number;
  username: string;
  email: string | null;
  password_hash: string;
  display_name: string | null;
  is_active: number;
}

function sessionSecret(env: Cloudflare.Env, admin: AdminUser): string {
  return env.SESSION_SECRET ?? admin.password_hash;
}

/** Create the signed session cookie value for a logged-in admin. */
export async function createSessionValue(env: Cloudflare.Env, admin: AdminUser): Promise<string> {
  const payload = bytesToB64Url(
    new TextEncoder().encode(
      JSON.stringify({ uid: admin.id, exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS }),
    ),
  );
  const sig = await hmac(sessionSecret(env, admin), payload);
  return `${payload}.${sig}`;
}

export function sessionCookieHeader(value: string): string {
  return `${COOKIE_NAME}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL_SECONDS}`;
}

export function clearCookieHeader(): string {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get('cookie');
  if (!header) return null;
  for (const part of header.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return rest.join('=');
  }
  return null;
}

/**
 * Resolve the logged-in admin from the request's session cookie.
 * Returns null when there is no valid, unexpired session.
 */
export async function getAdmin(request: Request, env: Cloudflare.Env): Promise<AdminUser | null> {
  const raw = readCookie(request, COOKIE_NAME);
  if (!raw) return null;
  const dot = raw.lastIndexOf('.');
  if (dot <= 0) return null;
  const payload = raw.slice(0, dot);
  const sig = raw.slice(dot + 1);
  let uid: number;
  let exp: number;
  try {
    const json = JSON.parse(new TextDecoder().decode(b64UrlToBytes(payload))) as {
      uid?: unknown;
      exp?: unknown;
    };
    if (typeof json.uid !== 'number' || typeof json.exp !== 'number') return null;
    uid = json.uid;
    exp = json.exp;
  } catch {
    return null;
  }
  if (exp < Math.floor(Date.now() / 1000)) return null;
  const admin = await env.DB.prepare(
    'SELECT id, username, email, password_hash, display_name, is_active FROM admin_users WHERE id = ? AND is_active = 1',
  )
    .bind(uid)
    .first<AdminUser>();
  if (!admin) return null;
  const expected = await hmac(sessionSecret(env, admin), payload);
  if (!timingSafeEqual(expected, sig)) return null;
  return admin;
}
