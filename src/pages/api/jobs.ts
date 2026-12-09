// GET /api/jobs?slugs=a,b,c — published job cards as JSON (for /da-luu).
import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { jobsBySlugs } from '../../lib/db';
import { formatSalary, employmentTypeLabel, timeAgo } from '../../lib/format';

export const GET: APIRoute = async ({ url }) => {
  const slugs = (url.searchParams.get('slugs') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 100);
  const jobs = await jobsBySlugs(env.DB, slugs);
  const payload = jobs.map((j) => ({
    slug: j.slug,
    title: j.title,
    company_name: j.company_name,
    location_name: j.location_name,
    category_name: j.category_name,
    salary: formatSalary(j),
    employment_type: j.employment_type,
    employment_label: employmentTypeLabel(j.employment_type),
    created_at: j.created_at,
    time_ago: timeAgo(j.created_at),
    url: `/viec-lam/${j.slug}`,
  }));
  return new Response(JSON.stringify({ jobs: payload }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
