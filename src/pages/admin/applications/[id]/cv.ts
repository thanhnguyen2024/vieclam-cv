// GET /admin/applications/[id]/cv — stream a candidate's CV from private R2.
// Admin session required; the bucket is never public (plan Constitution #5).
import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { getAdmin } from '../../../../lib/auth';

export const GET: APIRoute = async ({ request, params }) => {
  const admin = await getAdmin(request, env);
  if (!admin) {
    return new Response(null, { status: 303, headers: { Location: '/admin/login' } });
  }
  const id = Number.parseInt(params.id ?? '', 10);
  if (!Number.isFinite(id)) return new Response('Not found', { status: 404 });

  const app = await env.DB.prepare(
    'SELECT cv_file_key, cv_file_name FROM applications WHERE id = ?',
  )
    .bind(id)
    .first<{ cv_file_key: string | null; cv_file_name: string | null }>();
  if (!app?.cv_file_key) return new Response('Not found', { status: 404 });

  const object = await env.BUCKET.get(app.cv_file_key);
  if (!object) return new Response('Not found', { status: 404 });

  const filename = app.cv_file_name ?? 'cv';
  const headers = new Headers();
  headers.set('Content-Type', object.httpMetadata?.contentType ?? 'application/octet-stream');
  headers.set(
    'Content-Disposition',
    `attachment; filename="${filename.replace(/["\\]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
  );
  headers.set('Cache-Control', 'private, no-store');
  if (object.size) headers.set('Content-Length', String(object.size));
  return new Response(object.body, { headers });
};
