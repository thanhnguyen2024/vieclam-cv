// GET /sitemap.xml — home, listing, taxonomy pages with ≥3 published jobs,
// and every published job (Bordful thin-content rule, plan §10.2).
import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { escapeXml } from '../lib/format';

const SITE = 'https://vieclam.cv';

export const GET: APIRoute = async () => {
  const db = env.DB;
  const urls: { loc: string; lastmod?: string }[] = [
    { loc: `${SITE}/` },
    { loc: `${SITE}/viec-lam` },
  ];

  const cats = await db
    .prepare(
      `SELECT c.slug FROM categories c WHERE c.is_active = 1
       AND (SELECT COUNT(*) FROM jobs j WHERE j.category_id = c.id AND j.status = 'published') >= 3
       ORDER BY c.sort_order`,
    )
    .all<{ slug: string }>();
  for (const c of cats.results) urls.push({ loc: `${SITE}/nganh/${c.slug}` });

  const locs = await db
    .prepare(
      `SELECT l.slug FROM locations l WHERE l.is_active = 1
       AND (SELECT COUNT(*) FROM jobs j WHERE j.location_id = l.id AND j.status = 'published') >= 3
       ORDER BY l.sort_order`,
    )
    .all<{ slug: string }>();
  for (const l of locs.results) urls.push({ loc: `${SITE}/tinh/${l.slug}` });

  const jobs = await db
    .prepare(`SELECT slug, updated_at FROM jobs WHERE status = 'published' ORDER BY created_at DESC`)
    .all<{ slug: string; updated_at: string }>();
  for (const j of jobs.results) {
    urls.push({
      loc: `${SITE}/viec-lam/${j.slug}`,
      lastmod: j.updated_at ? j.updated_at.replace(' ', 'T') + 'Z' : undefined,
    });
  }

  const body =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls
      .map(
        (u) =>
          `  <url><loc>${escapeXml(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`,
      )
      .join('\n') +
    `\n</urlset>\n`;

  return new Response(body, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
