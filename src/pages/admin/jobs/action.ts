// POST /admin/jobs/action — moderation actions (approve / hide / reject).
import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { getAdmin } from '../../../lib/auth';
import { notifyPosterApproved, notifyPosterRejected, SITE_URL } from '../../../lib/mailer';

const ACTION_STATUS: Record<string, string> = {
  approve: 'published',
  publish: 'published',
  hide: 'hidden',
  reject: 'rejected',
};

interface JobContactRow {
  title: string;
  slug: string;
  status: string;
  contact_name: string | null;
  contact_email: string | null;
}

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
    // Poster contact for the approve/reject notifications (fire-and-forget).
    const row = await env.DB.prepare(
      `SELECT j.title, j.slug, j.status, c.contact_name, c.contact_email
       FROM jobs j JOIN companies c ON c.id = j.company_id
       WHERE j.id = ?`,
    )
      .bind(jobId)
      .first<JobContactRow>();

    // Transition guard: the UPDATE only lands when the status actually
    // changes, so re-submitting the same action (double click, refresh,
    // back-button) changes 0 rows and can never send a duplicate email.
    const res = await env.DB.prepare(
      `UPDATE jobs SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status <> ?`,
    )
      .bind(newStatus, jobId, newStatus)
      .run();
    const transitioned = (res.meta.changes ?? 0) > 0;

    if (row && transitioned) {
      if (newStatus === 'published') {
        notifyPosterApproved(env, row.contact_email ?? '', {
          jobTitle: row.title,
          contactName: row.contact_name || 'bạn',
          jobUrl: `${SITE_URL}/viec-lam/${row.slug}`,
        });
      } else if (newStatus === 'rejected') {
        notifyPosterRejected(env, row.contact_email ?? '', {
          jobTitle: row.title,
          contactName: row.contact_name || 'bạn',
        });
      }
      // hide / expire: no poster notification, by design.
    }
  }
  const safeBack = ['pending', 'published', 'hidden', 'rejected', 'expired'].includes(back) ? back : 'pending';
  return new Response(null, {
    status: 303,
    headers: { Location: `/admin/jobs?status=${safeBack}&ok=1` },
  });
};
