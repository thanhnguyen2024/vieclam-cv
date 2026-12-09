// GET /media/job-media/<uuid>.webp — serve a job-post image from private R2.
// Visible only when the owning job is `published`, or to a logged-in admin
// (moderation preview). Everything else is a plain 404 so pending/rejected
// content never leaks and keys cannot be probed.
import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { getAdmin } from '../../lib/auth';

const KEY_PATTERN = /^job-media\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/;

export const GET: APIRoute = async ({ request, params }) => {
  const key = params.key ?? '';
  if (!KEY_PATTERN.test(key)) return new Response('Not found', { status: 404 });

  const row = await env.DB.prepare(
    `SELECT j.status AS job_status FROM job_attachments ja
     JOIN jobs j ON j.id = ja.job_id
     WHERE ja.r2_key = ? AND ja.kind = 'image'`,
  )
    .bind(key)
    .first<{ job_status: string }>();
  if (!row) return new Response('Not found', { status: 404 });

  const published = row.job_status === 'published';
  if (!published) {
    const admin = await getAdmin(request, env);
    if (!admin) return new Response('Not found', { status: 404 });
  }

  const object = await env.BUCKET.get(key);
  if (!object) return new Response('Not found', { status: 404 });

  const headers = new Headers();
  headers.set('Content-Type', 'image/webp');
  headers.set('X-Content-Type-Options', 'nosniff');
  if (published) {
    // Keys are unguessable UUIDs and content is immutable once stored.
    headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  } else {
    headers.set('Cache-Control', 'private, no-store');
  }
  if (object.size) headers.set('Content-Length', String(object.size));
  return new Response(object.body, { headers });
};
