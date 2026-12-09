// GET /feed.xml — RSS of the 20 latest published jobs (plan §10.2 pattern 3).
import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { latestJobs } from '../lib/db';
import { escapeXml, excerpt, formatSalary, parseDbTime } from '../lib/format';

const SITE = 'https://vieclam.cv';

export const GET: APIRoute = async () => {
  const jobs = await latestJobs(env.DB, 20);
  const items = jobs
    .map((j) => {
      const link = `${SITE}/viec-lam/${j.slug}`;
      const desc = excerpt(
        `${j.company_name}${j.location_name ? ` — ${j.location_name}` : ''}. Lương: ${formatSalary(j)}.`,
        400,
      );
      return [
        '  <item>',
        `    <title>${escapeXml(j.title)}</title>`,
        `    <link>${link}</link>`,
        `    <guid isPermaLink="true">${link}</guid>`,
        `    <pubDate>${parseDbTime(j.created_at).toUTCString()}</pubDate>`,
        `    <description>${escapeXml(desc)}</description>`,
        '  </item>',
      ].join('\n');
    })
    .join('\n');

  const body =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<rss version="2.0">\n<channel>\n` +
    `  <title>ViệcLàm.cv — Việc làm mới nhất</title>\n` +
    `  <link>${SITE}/</link>\n` +
    `  <description>Tin tuyển dụng mới nhất trên ViệcLàm.cv — Tìm việc nhanh, đúng việc thật.</description>\n` +
    `  <language>vi</language>\n` +
    items +
    `\n</channel>\n</rss>\n`;

  return new Response(body, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=1800',
    },
  });
};
