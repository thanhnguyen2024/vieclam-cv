// POST /admin/applications/action — set application status.
import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { getAdmin } from '../../../lib/auth';

const ALLOWED = ['new', 'viewed', 'contacted', 'rejected'];

export const POST: APIRoute = async ({ request }) => {
  const admin = await getAdmin(request, env);
  if (!admin) {
    return new Response(null, { status: 303, headers: { Location: '/admin/login' } });
  }
  const form = await request.formData();
  const appId = Number.parseInt(String(form.get('app_id') ?? ''), 10);
  const status = String(form.get('status') ?? '');
  const back = String(form.get('back') ?? '');
  if (Number.isFinite(appId) && ALLOWED.includes(status)) {
    await env.DB.prepare(`UPDATE applications SET status = ? WHERE id = ?`).bind(status, appId).run();
  }
  const qs = ALLOWED.includes(back) ? `?status=${back}&ok=1` : '?ok=1';
  return new Response(null, {
    status: 303,
    headers: { Location: `/admin/applications${qs}` },
  });
};
