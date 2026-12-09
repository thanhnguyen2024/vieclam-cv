// vieclam.cv — email notifications for the job moderation flow.
//
// Three notifications, all fire-and-forget (a failed or unconfigured send
// NEVER breaks or slows a page — it only logs):
//   1. ADMIN NEW JOB   → admin inbox when an employer submits a post.
//   2. POSTER APPROVED → poster when an admin publishes their post.
//   3. POSTER REJECTED → poster when an admin rejects their post.
// (Hide / expire send nothing, by design.)
//
// ---------------------------------------------------------------------------
// PRODUCTION SETUP (founder — one-time, in the Cloudflare dashboard):
//   Workers & Pages → vieclam-cv → Settings → Variables and Secrets:
//     MAIL_PROVIDER       Plain text var (also stubbed in wrangler.toml):
//                         "resend" or "cloudflare". If unset, the mailer
//                         auto-detects from whichever credential exists.
//     RESEND_API_KEY      SECRET (encrypt) — only for the resend provider.
//                         Create at resend.com → API Keys; the sending
//                         domain (vieclam.cv) must be verified in Resend
//                         (SPF/DKIM records) or sends will be rejected.
//     MAIL_FROM           Optional plain var, default:
//                         "ViệcLàm.cv <thong-bao@vieclam.cv>"
//     ADMIN_NOTIFY_EMAIL  Optional plain var, default: thanhnc275@gmail.com
//   Alternative provider "cloudflare": uses the Worker's send_email binding
//   (env.EMAIL). To enable, uncomment the [[send_email]] block in
//   wrangler.toml and set MAIL_PROVIDER=cloudflare. Destinations must be
//   verified in Cloudflare Email Routing for the account.
//   NEVER commit an API key to this repo — secrets live in the dashboard
//   only (wrangler.toml has keep_vars = true so deploys preserve them).
// ---------------------------------------------------------------------------
//
// With no provider configured the mailer is a no-op that logs a warning —
// the site runs identically, notifications simply start flowing the moment
// the founder adds the configuration above.

import { escapeHtml, isValidEmail } from './format';

export const SITE_URL = 'https://vieclam.cv';
/** Admin moderation queue (pending posts). */
export const ADMIN_QUEUE_URL = `${SITE_URL}/admin/jobs?status=pending`;

const DEFAULT_FROM = 'ViệcLàm.cv <thong-bao@vieclam.cv>';
const DEFAULT_ADMIN_EMAIL = 'thanhnc275@gmail.com';

// Brand tokens (DESIGN.md) for the HTML template.
const BRAND = '#0E7A5F';
const INK = '#15201C';
const MUTED = '#5B6B66';
const BORDER = '#E3EAE7';

export interface BuiltEmail {
  subject: string;
  text: string;
  html: string;
}

export interface OutgoingEmail extends BuiltEmail {
  to: string;
}

// ---------------------------------------------------------------------------
// Pure template builders (no env access — unit-testable in plain node).
// ---------------------------------------------------------------------------

export interface AdminNewJobData {
  jobTitle: string;
  companyName: string;
  categoryName: string | null;
  locationName: string | null;
  /** Pre-formatted, e.g. "15 - 20 triệu/tháng" or "Thỏa thuận". */
  salaryText: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string | null;
  imageCount: number;
  fileCount: number;
  /** When the post was submitted. */
  postedAt: Date;
}

/** "10/12/2026 02:15" in Asia/Ho_Chi_Minh, regardless of server timezone. */
export function formatVnDateTime(d: Date): string {
  const ict = new Date(d.getTime() + 7 * 60 * 60 * 1000);
  const p = (n: number) => String(n).padStart(2, '0');
  return (
    `${p(ict.getUTCDate())}/${p(ict.getUTCMonth() + 1)}/${ict.getUTCFullYear()} ` +
    `${p(ict.getUTCHours())}:${p(ict.getUTCMinutes())}`
  );
}

function attachmentSummary(imageCount: number, fileCount: number): string {
  const parts: string[] = [];
  if (imageCount > 0) parts.push(`${imageCount} ảnh`);
  if (fileCount > 0) parts.push(`${fileCount} file đính kèm`);
  return parts.length > 0 ? parts.join(', ') : 'Không có';
}

/** Shared flat HTML shell: solid brand header, one content block, footer. */
function htmlShell(heading: string, bodyHtml: string): string {
  return [
    '<!doctype html>',
    '<html lang="vi"><body style="margin:0;padding:0;background:#F7F9F8;">',
    `<div style="max-width:600px;margin:0 auto;padding:24px 16px;font-family:Arial,Helvetica,sans-serif;color:${INK};">`,
    `<div style="background:${BRAND};border-radius:14px 14px 0 0;padding:18px 24px;">`,
    `<span style="color:#FFFFFF;font-size:20px;font-weight:700;">ViệcLàm.cv</span>`,
    `<span style="color:#CFE0DA;font-size:13px;">&nbsp;&nbsp;Tìm việc nhanh, đúng việc thật</span>`,
    '</div>',
    `<div style="background:#FFFFFF;border:1px solid ${BORDER};border-top:none;border-radius:0 0 14px 14px;padding:24px;">`,
    `<h1 style="font-size:18px;line-height:1.4;margin:0 0 16px;color:${INK};">${heading}</h1>`,
    bodyHtml,
    `<p style="font-size:13px;line-height:1.6;color:${MUTED};margin:24px 0 0;border-top:1px solid ${BORDER};padding-top:16px;">`,
    'Email này được gửi tự động từ hệ thống ViệcLàm.cv — vui lòng không trả lời trực tiếp vào địa chỉ gửi này.',
    '</p>',
    '</div>',
    `<p style="font-size:12px;color:${MUTED};text-align:center;margin:16px 0 0;">© ViệcLàm.cv — ${SITE_URL}</p>`,
    '</div>',
    '</body></html>',
  ].join('\n');
}

function htmlRows(rows: Array<[string, string]>): string {
  const trs = rows
    .map(
      ([k, v]) =>
        `<tr><td style="padding:6px 12px 6px 0;font-size:14px;color:${MUTED};white-space:nowrap;vertical-align:top;">${escapeHtml(k)}</td>` +
        `<td style="padding:6px 0;font-size:14px;color:${INK};">${escapeHtml(v)}</td></tr>`,
    )
    .join('');
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">${trs}</table>`;
}

function htmlButton(href: string, label: string): string {
  return (
    `<p style="margin:20px 0 4px;"><a href="${escapeHtml(href)}" ` +
    `style="display:inline-block;background:${BRAND};color:#FFFFFF;text-decoration:none;` +
    `font-size:15px;font-weight:700;padding:12px 22px;border-radius:10px;">${escapeHtml(label)}</a></p>`
  );
}

function textRows(rows: Array<[string, string]>): string {
  return rows.map(([k, v]) => `${k}: ${v}`).join('\n');
}

export function buildAdminNewJobEmail(d: AdminNewJobData): BuiltEmail {
  const subject = `[ViệcLàm.cv] Tin mới chờ duyệt: ${d.jobTitle}`;
  const rows: Array<[string, string]> = [
    ['Vị trí', d.jobTitle],
    ['Công ty', d.companyName],
    ['Ngành nghề', d.categoryName ?? '—'],
    ['Địa điểm', d.locationName ?? '—'],
    ['Mức lương', d.salaryText],
    ['Người đăng', `${d.contactName} — ${d.contactEmail}${d.contactPhone ? ` — ${d.contactPhone}` : ''}`],
    ['Đính kèm', attachmentSummary(d.imageCount, d.fileCount)],
    ['Thời gian đăng', `${formatVnDateTime(d.postedAt)} (giờ Việt Nam)`],
  ];
  const text = [
    'Có tin tuyển dụng mới đang chờ duyệt trên ViệcLàm.cv.',
    '',
    textRows(rows),
    '',
    `Vào duyệt tin tại: ${ADMIN_QUEUE_URL}`,
    '',
    '— ViệcLàm.cv (thông báo tự động)',
  ].join('\n');
  const html = htmlShell(
    'Tin tuyển dụng mới chờ duyệt',
    htmlRows(rows) + htmlButton(ADMIN_QUEUE_URL, 'Mở hàng chờ duyệt'),
  );
  return { subject, text, html };
}

export interface PosterResultData {
  jobTitle: string;
  contactName: string;
}

export interface PosterApprovedData extends PosterResultData {
  /** Public job URL, https://vieclam.cv/viec-lam/<slug> */
  jobUrl: string;
}

export function buildPosterApprovedEmail(d: PosterApprovedData): BuiltEmail {
  const subject = `Tin tuyển dụng của bạn đã được đăng trên ViệcLàm.cv: ${d.jobTitle}`;
  const text = [
    `Xin chào ${d.contactName},`,
    '',
    `Tin tuyển dụng "${d.jobTitle}" của bạn đã được duyệt và đang hiển thị công khai trên ViệcLàm.cv.`,
    '',
    `Xem tin tại: ${d.jobUrl}`,
    '',
    'Khi có ứng viên ứng tuyển, hồ sơ sẽ được ghi nhận trong hệ thống quản trị của ViệcLàm.cv ' +
      'và chúng tôi sẽ liên hệ với bạn qua email/số điện thoại liên hệ bạn đã cung cấp.',
    '',
    'Cảm ơn bạn đã đăng tin trên ViệcLàm.cv.',
    '',
    'Trân trọng,',
    'Đội ngũ ViệcLàm.cv',
    SITE_URL,
  ].join('\n');
  const bodyHtml =
    `<p style="font-size:15px;line-height:1.6;margin:0 0 12px;">Xin chào <strong>${escapeHtml(d.contactName)}</strong>,</p>` +
    `<p style="font-size:15px;line-height:1.6;margin:0 0 12px;">Tin tuyển dụng &ldquo;<strong>${escapeHtml(d.jobTitle)}</strong>&rdquo; ` +
    'của bạn đã được duyệt và đang hiển thị công khai trên ViệcLàm.cv.</p>' +
    htmlButton(d.jobUrl, 'Xem tin tuyển dụng') +
    `<p style="font-size:14px;line-height:1.6;color:${INK};margin:16px 0 0;">Khi có ứng viên ứng tuyển, hồ sơ sẽ được ghi nhận ` +
    'trong hệ thống quản trị của ViệcLàm.cv và chúng tôi sẽ liên hệ với bạn qua thông tin liên hệ bạn đã cung cấp.</p>' +
    `<p style="font-size:14px;line-height:1.6;margin:16px 0 0;">Cảm ơn bạn đã đăng tin trên ViệcLàm.cv.<br/>Trân trọng,<br/><strong>Đội ngũ ViệcLàm.cv</strong></p>`;
  const html = htmlShell('Tin của bạn đã được đăng', bodyHtml);
  return { subject, text, html };
}

export function buildPosterRejectedEmail(d: PosterResultData): BuiltEmail {
  const subject = `Tin tuyển dụng chưa được duyệt đăng: ${d.jobTitle}`;
  const postUrl = `${SITE_URL}/dang-tin`;
  const text = [
    `Xin chào ${d.contactName},`,
    '',
    `Cảm ơn bạn đã gửi tin tuyển dụng "${d.jobTitle}" tới ViệcLàm.cv.`,
    '',
    'Sau khi xem xét, tin này chưa đáp ứng các tiêu chí đăng tin của ViệcLàm.cv nên chưa được duyệt đăng lần này. ' +
      'Điều này thường liên quan tới nội dung chưa rõ ràng, thiếu thông tin liên hệ, hoặc thông tin lương/vị trí chưa cụ thể.',
    '',
    'Bạn vui lòng rà soát lại nội dung theo hướng dẫn trên trang đăng tin và gửi lại — chúng tôi luôn sẵn sàng duyệt đăng các tin đầy đủ, minh bạch.',
    '',
    `Đăng tin lại tại: ${postUrl}`,
    '',
    'Trân trọng,',
    'Đội ngũ ViệcLàm.cv',
    SITE_URL,
  ].join('\n');
  const bodyHtml =
    `<p style="font-size:15px;line-height:1.6;margin:0 0 12px;">Xin chào <strong>${escapeHtml(d.contactName)}</strong>,</p>` +
    `<p style="font-size:15px;line-height:1.6;margin:0 0 12px;">Cảm ơn bạn đã gửi tin tuyển dụng &ldquo;<strong>${escapeHtml(d.jobTitle)}</strong>&rdquo; tới ViệcLàm.cv.</p>` +
    `<p style="font-size:15px;line-height:1.6;margin:0 0 12px;">Sau khi xem xét, tin này chưa đáp ứng các tiêu chí đăng tin của ViệcLàm.cv ` +
    'nên chưa được duyệt đăng lần này. Điều này thường liên quan tới nội dung chưa rõ ràng, thiếu thông tin liên hệ, hoặc thông tin lương/vị trí chưa cụ thể.</p>' +
    `<p style="font-size:15px;line-height:1.6;margin:0;">Bạn vui lòng rà soát lại nội dung theo hướng dẫn trên trang đăng tin và gửi lại — ` +
    'chúng tôi luôn sẵn sàng duyệt đăng các tin đầy đủ, minh bạch.</p>' +
    htmlButton(postUrl, 'Đăng tin lại') +
    `<p style="font-size:14px;line-height:1.6;margin:16px 0 0;">Trân trọng,<br/><strong>Đội ngũ ViệcLàm.cv</strong></p>`;
  const html = htmlShell('Tin chưa được duyệt đăng', bodyHtml);
  return { subject, text, html };
}

// ---------------------------------------------------------------------------
// Delivery — provider transports. Everything is caught + logged; deliver()
// resolves false instead of throwing so callers can never be broken by mail.
// ---------------------------------------------------------------------------

type Provider = 'resend' | 'cloudflare';

function resolveProvider(env: Cloudflare.Env): Provider | null {
  const wanted = (env.MAIL_PROVIDER ?? '').trim().toLowerCase();
  if (wanted === 'resend') return env.RESEND_API_KEY ? 'resend' : null;
  if (wanted === 'cloudflare') return env.EMAIL ? 'cloudflare' : null;
  if (wanted) return null; // unknown provider name — treat as unconfigured
  // Unset: auto-detect from whichever credential is present.
  if (env.RESEND_API_KEY) return 'resend';
  if (env.EMAIL) return 'cloudflare';
  return null;
}

/** Split "ViệcLàm.cv <thong-bao@vieclam.cv>" into { name, email }. */
function parseFrom(from: string): { name?: string; email: string } {
  const m = from.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  if (m) return { name: m[1] || undefined, email: m[2] };
  return { email: from.trim() };
}

export async function deliver(env: Cloudflare.Env, msg: OutgoingEmail): Promise<boolean> {
  const provider = resolveProvider(env);
  if (!provider) {
    console.warn(
      `[mailer] No email provider configured — skipping "${msg.subject}" → ${msg.to}. ` +
        'Set MAIL_PROVIDER + RESEND_API_KEY (or the EMAIL binding) to enable notifications.',
    );
    return false;
  }
  const from = (env.MAIL_FROM ?? '').trim() || DEFAULT_FROM;
  try {
    if (provider === 'resend') {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ from, to: msg.to, subject: msg.subject, text: msg.text, html: msg.html }),
      });
      if (!res.ok) {
        const detail = await res.text().catch(() => '');
        console.error(`[mailer] Resend send failed (${res.status}) for "${msg.subject}": ${detail.slice(0, 300)}`);
        return false;
      }
      return true;
    }
    // Cloudflare send_email binding.
    const parsed = parseFrom(from);
    await env.EMAIL!.send({
      from: parsed.name ? { name: parsed.name, email: parsed.email } : parsed.email,
      to: msg.to,
      subject: msg.subject,
      text: msg.text,
      html: msg.html,
    });
    return true;
  } catch (err) {
    console.error(`[mailer] Send via ${provider} failed for "${msg.subject}":`, err);
    return false;
  }
}

/**
 * Fire-and-forget: hand the send to the Workers execution context via
 * waitUntil so the response is never delayed by email, and swallow every
 * failure into the logs.
 */
export function sendMail(env: Cloudflare.Env, msg: OutgoingEmail): void {
  const task = deliver(env, msg).catch((err) => {
    console.error('[mailer] Unexpected delivery failure:', err);
    return false;
  });
  void (async () => {
    try {
      const { waitUntil } = await import('cloudflare:workers');
      waitUntil(task);
    } catch {
      // Not running inside a Workers request context (unit tests, build) —
      // the promise still runs detached; nothing else to do.
    }
  })();
}

// ---------------------------------------------------------------------------
// Notification entry points used by the route hooks.
// ---------------------------------------------------------------------------

export function notifyAdminNewJob(env: Cloudflare.Env, data: AdminNewJobData): void {
  const to = (env.ADMIN_NOTIFY_EMAIL ?? '').trim() || DEFAULT_ADMIN_EMAIL;
  if (!isValidEmail(to)) {
    console.warn(`[mailer] ADMIN_NOTIFY_EMAIL is not a valid email ("${to}") — skipping admin new-job alert.`);
    return;
  }
  sendMail(env, { to, ...buildAdminNewJobEmail(data) });
}

export function notifyPosterApproved(env: Cloudflare.Env, to: string, data: PosterApprovedData): void {
  const addr = (to ?? '').trim();
  if (!isValidEmail(addr)) {
    console.warn(`[mailer] Poster contact email missing/invalid — skipping approval notice for "${data.jobTitle}".`);
    return;
  }
  sendMail(env, { to: addr, ...buildPosterApprovedEmail(data) });
}

export function notifyPosterRejected(env: Cloudflare.Env, to: string, data: PosterResultData): void {
  const addr = (to ?? '').trim();
  if (!isValidEmail(addr)) {
    console.warn(`[mailer] Poster contact email missing/invalid — skipping rejection notice for "${data.jobTitle}".`);
    return;
  }
  sendMail(env, { to: addr, ...buildPosterRejectedEmail(data) });
}
