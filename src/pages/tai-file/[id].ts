// GET /tai-file/<attachmentId> — download a job's attached document
// (sample CV / application form). Same visibility rule as /media: the owning
// job must be `published`, or the requester is a logged-in admin. The file is
// ALWAYS served as an attachment download with its original filename — never
// rendered inline (uploaded documents are untrusted content).
import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { getAdmin } from '../../lib/auth';
import { DOC_CONTENT_TYPES, docExtension } from '../../lib/attachments';

export const GET: APIRoute = async ({ request, params }) => {
  const id = Number.parseInt(params.id ?? '', 10);
  if (!Number.isFinite(id)) return new Response('Not found', { status: 404 });

  const row = await env.DB.prepare(
    `SELECT ja.r2_key, ja.original_name, j.status AS job_status
     FROM job_attachments ja
     JOIN jobs j ON j.id = ja.job_id
     WHERE ja.id = ? AND ja.kind = 'file'`,
  )
    .bind(id)
    .first<{ r2_key: string; original_name: string; job_status: string }>();
  if (!row) return new Response('Not found', { status: 404 });

  const published = row.job_status === 'published';
  if (!published) {
    const admin = await getAdmin(request, env);
    if (!admin) return new Response('Not found', { status: 404 });
  }

  const object = await env.BUCKET.get(row.r2_key);
  if (!object) return new Response('Not found', { status: 404 });

  const filename = row.original_name || 'file';
  const ext = docExtension(filename);
  const headers = new Headers();
  headers.set('Content-Type', DOC_CONTENT_TYPES[ext] ?? 'application/octet-stream');
  headers.set(
    'Content-Disposition',
    `attachment; filename="${filename.replace(/["\\]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
  );
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Cache-Control', published ? 'public, max-age=86400' : 'private, no-store');
  if (object.size) headers.set('Content-Length', String(object.size));
  return new Response(object.body, { headers });
};
