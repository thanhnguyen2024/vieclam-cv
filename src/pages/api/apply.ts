// POST /api/apply — candidate application with CV upload to R2.
// Validates fields + CV (extension AND magic bytes, ≤5MB), stores the file at
// cv/<jobId>/<uuid>-<sanitized>, inserts an `applications` row (status 'new'),
// then redirects back to the job page with a success/error flag.
import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { isValidEmail, sanitizeFilename } from '../../lib/format';
import { honeypotTripped, verifyTurnstile } from '../../lib/turnstile';

const MAX_CV_BYTES = 5 * 1024 * 1024;

function fail(slug: string, reason: string): Response {
  return new Response(null, {
    status: 303,
    headers: { Location: `/viec-lam/${slug}?apply=error&reason=${reason}#ung-tuyen` },
  });
}

function checkMagic(ext: string, bytes: Uint8Array): boolean {
  if (ext === 'pdf') {
    // "%PDF-"
    return bytes.length >= 5 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d;
  }
  if (ext === 'docx') {
    // ZIP local file header "PK\x03\x04"
    return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
  }
  if (ext === 'doc') {
    // OLE2 compound file: D0 CF 11 E0 A1 B1 1A E1
    const ole = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
    return bytes.length >= 8 && ole.every((b, i) => bytes[i] === b);
  }
  return false;
}

export const POST: APIRoute = async ({ request }) => {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return new Response('Bad request', { status: 400 });
  }

  const slug = String(form.get('job_slug') ?? '');
  const jobId = Number.parseInt(String(form.get('job_id') ?? ''), 10);
  if (!slug || !Number.isFinite(jobId)) {
    return new Response('Bad request', { status: 400 });
  }

  // Honeypot tripped → pretend success, store nothing.
  if (honeypotTripped(form)) {
    return new Response(null, {
      status: 303,
      headers: { Location: `/viec-lam/${slug}?apply=ok#ung-tuyen` },
    });
  }

  if (!(await verifyTurnstile(env, form, request))) return fail(slug, 'bot');

  const job = await env.DB.prepare(`SELECT id FROM jobs WHERE id = ? AND status = 'published'`)
    .bind(jobId)
    .first<{ id: number }>();
  if (!job) return fail(slug, 'job');

  const fullName = String(form.get('full_name') ?? '').trim();
  const phone = String(form.get('phone') ?? '').trim();
  const email = String(form.get('email') ?? '').trim();
  const coverLetter = String(form.get('cover_letter') ?? '').trim();

  if (!fullName || (!phone && !email)) return fail(slug, 'missing');
  if (email && !isValidEmail(email)) return fail(slug, 'email');
  if (phone && phone.replace(/\D/g, '').length < 8) return fail(slug, 'missing');

  const cv = form.get('cv');
  if (!(cv instanceof File) || cv.size === 0) return fail(slug, 'cv_required');
  if (cv.size > MAX_CV_BYTES) return fail(slug, 'cv_size');
  const ext = (cv.name.split('.').pop() ?? '').toLowerCase();
  if (!['pdf', 'doc', 'docx'].includes(ext)) return fail(slug, 'cv_type');

  const buffer = new Uint8Array(await cv.arrayBuffer());
  if (!checkMagic(ext, buffer)) return fail(slug, 'cv_invalid');

  const key = `cv/${jobId}/${crypto.randomUUID()}-${sanitizeFilename(cv.name)}`;
  try {
    await env.BUCKET.put(key, buffer, {
      httpMetadata: { contentType: cv.type || 'application/octet-stream' },
    });
    await env.DB.prepare(
      `INSERT INTO applications (job_id, full_name, phone, email, cover_letter, cv_file_key, cv_file_name, cv_file_size, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'new')`,
    )
      .bind(jobId, fullName, phone || null, email || null, coverLetter || null, key, cv.name, cv.size)
      .run();
  } catch {
    return fail(slug, 'server');
  }

  return new Response(null, {
    status: 303,
    headers: { Location: `/viec-lam/${slug}?apply=ok#ung-tuyen` },
  });
};
