// POST /admin/jobs/action — moderation actions (approve / hide / reject).
import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { getAdmin } from '../../../lib/auth';

const ACTION_STATUS: Record<string, string> = {
  approve: 'published',
  publish: 'published',
  hide: 'hidden',
  reject: 'rejected',
};

export const POST: APIRoute = async ({ request }) => {
  const admin = await getAdmin(request, env);
  if (!admin) {
    return new Response(null, { status: 303, headers: { Location: '/admin/login' } });
  }
  const form = await request.formData();
  const jobId = Number.parseInt(String(form.get('job_id') ?? ''), 10);
  const action = String(form.get('action') ?? '');
  const back = String(form.get('back') ?? 'pending');
  const newStatus = ACTION_STATUS[action];
  if (Number.isFinite(jobId) && newStatus) {
    await env.DB.prepare(`UPDATE jobs SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
      .bind(newStatus, jobId)
      .run();
  }
  const safeBack = ['pending', 'published', 'hidden', 'rejected', 'expired'].includes(back) ? back : 'pending';
  return new Response(null, {
    status: 303,
    headers: { Location: `/admin/jobs?status=${safeBack}&ok=1` },
  });
};
