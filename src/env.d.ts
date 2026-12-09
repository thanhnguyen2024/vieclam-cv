/// <reference path="../.astro/types.d.ts" />
/// <reference types="astro/client" />

// Cloudflare bindings for vieclam.cv (declared in wrangler.toml).
// Access them in server code via:
//   import { env } from 'cloudflare:workers';
//   env.DB, env.BUCKET, env.CACHE
// (Astro.locals.runtime.env was removed in Astro v6 / @astrojs/cloudflare v14.)
declare namespace Cloudflare {
  interface Env {
    /** D1 database — jobs, companies, applications, taxonomy, admin users */
    DB: D1Database;
    /** R2 bucket — private CV files and company logos (never public) */
    BUCKET: R2Bucket;
    /** KV namespace — listing cache and view counters */
    CACHE: KVNamespace;
    /** Cloudflare Images binding — decode/validate + re-encode job images to WebP. */
    IMAGES: ImagesBinding;
    /** Optional secret for signing admin session cookies (wrangler secret). */
    SESSION_SECRET?: string;
    /** Optional Cloudflare Turnstile keys (wired by the founder later). */
    TURNSTILE_SITE_KEY?: string;
    TURNSTILE_SECRET?: string;
    /** Optional Cloudflare send_email binding (only if [[send_email]] is
     *  enabled in wrangler.toml) — one of the two mailer transports. */
    EMAIL?: SendEmail;
    /** Email notification config — see src/lib/mailer.ts header for setup.
     *  MAIL_PROVIDER: 'resend' | 'cloudflare' (unset = auto-detect/no-op). */
    MAIL_PROVIDER?: string;
    /** Sender identity, default "ViệcLàm.cv <thong-bao@vieclam.cv>". */
    MAIL_FROM?: string;
    /** Admin inbox for new-job alerts, default thanhnc275@gmail.com. */
    ADMIN_NOTIFY_EMAIL?: string;
    /** SECRET (dashboard only, never committed) — Resend API key. */
    RESEND_API_KEY?: string;
  }
}
