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
  }
}
