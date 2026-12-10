// vieclam.cv — D1 query helpers. All public reads only expose `published` jobs.

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  sort_order: number;
  job_count?: number;
}

export interface Location {
  id: number;
  name: string;
  slug: string;
  sort_order: number;
  job_count?: number;
}

export interface JobCardRow {
  id: number;
  title: string;
  slug: string;
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string;
  salary_type: string;
  employment_type: string;
  deadline: string | null;
  created_at: string;
  company_name: string;
  location_name: string | null;
  category_name: string | null;
}

export interface JobDetail extends JobCardRow {
  description: string | null;
  requirements: string | null;
  company_id: number;
  company_slug: string;
  company_website: string | null;
  company_address: string | null;
  company_is_verified: number;
  category_id: number | null;
  category_slug: string | null;
  location_id: number | null;
  location_slug: string | null;
  updated_at: string;
}

const JOB_CARD_SELECT = `
  SELECT j.id, j.title, j.slug, j.salary_min, j.salary_max, j.salary_currency,
         j.salary_type, j.employment_type, j.deadline, j.created_at,
         c.name AS company_name,
         l.name AS location_name,
         cat.name AS category_name
  FROM jobs j
  JOIN companies c ON c.id = j.company_id
  LEFT JOIN locations l ON l.id = j.location_id
  LEFT JOIN categories cat ON cat.id = j.category_id
`;

export async function getCategories(db: D1Database): Promise<Category[]> {
  const { results } = await db
    .prepare(
      `SELECT c.id, c.name, c.slug, c.description, c.sort_order,
              (SELECT COUNT(*) FROM jobs j WHERE j.category_id = c.id AND j.status = 'published') AS job_count
       FROM categories c WHERE c.is_active = 1 ORDER BY c.sort_order, c.name`,
    )
    .all<Category>();
  return results;
}

export async function getLocations(db: D1Database): Promise<Location[]> {
  const { results } = await db
    .prepare(
      `SELECT l.id, l.name, l.slug, l.sort_order,
              (SELECT COUNT(*) FROM jobs j WHERE j.location_id = l.id AND j.status = 'published') AS job_count
       FROM locations l WHERE l.is_active = 1 ORDER BY l.sort_order, l.name`,
    )
    .all<Location>();
  return results;
}

export async function getCategoryBySlug(db: D1Database, slug: string): Promise<Category | null> {
  return db
    .prepare(
      `SELECT c.id, c.name, c.slug, c.description, c.sort_order,
              (SELECT COUNT(*) FROM jobs j WHERE j.category_id = c.id AND j.status = 'published') AS job_count
       FROM categories c WHERE c.slug = ? AND c.is_active = 1`,
    )
    .bind(slug)
    .first<Category>();
}

export async function getLocationBySlug(db: D1Database, slug: string): Promise<Location | null> {
  return db
    .prepare(
      `SELECT l.id, l.name, l.slug, l.sort_order,
              (SELECT COUNT(*) FROM jobs j WHERE j.location_id = l.id AND j.status = 'published') AS job_count
       FROM locations l WHERE l.slug = ? AND l.is_active = 1`,
    )
    .bind(slug)
    .first<Location>();
}

export interface JobFilters {
  q?: string;
  categoryId?: number;
  locationId?: number;
  employmentType?: string;
  salaryBucket?: string; // 'thoa-thuan' | 'duoi-10' | '10-20' | '20-30' | 'tren-30'
  page?: number;
  perPage?: number;
}

export const SALARY_BUCKETS: { value: string; label: string; lo: number | null; hi: number | null }[] = [
  { value: 'thoa-thuan', label: 'Thỏa thuận', lo: null, hi: null },
  { value: 'duoi-10', label: 'Dưới 10 triệu', lo: 0, hi: 10_000_000 },
  { value: '10-20', label: '10 – 20 triệu', lo: 10_000_000, hi: 20_000_000 },
  { value: '20-30', label: '20 – 30 triệu', lo: 20_000_000, hi: 30_000_000 },
  { value: 'tren-30', label: 'Trên 30 triệu', lo: 30_000_000, hi: null },
];

function buildWhere(f: JobFilters): { sql: string; binds: (string | number)[] } {
  const conds: string[] = [`j.status = 'published'`];
  const binds: (string | number)[] = [];
  if (f.q) {
    conds.push(`(j.title LIKE ? OR c.name LIKE ?)`);
    const like = `%${f.q}%`;
    binds.push(like, like);
  }
  if (f.categoryId) {
    conds.push(`j.category_id = ?`);
    binds.push(f.categoryId);
  }
  if (f.locationId) {
    conds.push(`j.location_id = ?`);
    binds.push(f.locationId);
  }
  if (f.employmentType) {
    conds.push(`j.employment_type = ?`);
    binds.push(f.employmentType);
  }
  if (f.salaryBucket) {
    const bucket = SALARY_BUCKETS.find((b) => b.value === f.salaryBucket);
    if (bucket) {
      if (bucket.value === 'thoa-thuan') {
        conds.push(`(j.salary_type = 'negotiable' OR (j.salary_min IS NULL AND j.salary_max IS NULL))`);
      } else {
        // Jobs with no salary at all belong only to the "thoa-thuan" bucket.
        conds.push(`(j.salary_min IS NOT NULL OR j.salary_max IS NOT NULL)`);
        // Overlap: job range [salary_min, salary_max] intersects bucket [lo, hi].
        if (bucket.hi != null) {
          conds.push(`(j.salary_min IS NULL OR j.salary_min <= ?)`);
          binds.push(bucket.hi);
        }
        if (bucket.lo != null && bucket.lo > 0) {
          conds.push(`(j.salary_max IS NULL OR j.salary_max >= ?)`);
          binds.push(bucket.lo);
        }
      }
    }
  }
  return { sql: conds.join(' AND '), binds };
}

export async function listJobs(
  db: D1Database,
  f: JobFilters,
): Promise<{ jobs: JobCardRow[]; total: number; page: number; perPage: number; totalPages: number }> {
  const perPage = f.perPage ?? 20;
  const page = Math.max(1, f.page ?? 1);
  const { sql, binds } = buildWhere(f);
  const countRow = await db
    .prepare(`SELECT COUNT(*) AS n FROM jobs j JOIN companies c ON c.id = j.company_id WHERE ${sql}`)
    .bind(...binds)
    .first<{ n: number }>();
  const total = countRow?.n ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const safePage = Math.min(page, totalPages);
  const { results } = await db
    .prepare(`${JOB_CARD_SELECT} WHERE ${sql} ORDER BY j.created_at DESC LIMIT ? OFFSET ?`)
    .bind(...binds, perPage, (safePage - 1) * perPage)
    .all<JobCardRow>();
  return { jobs: results, total, page: safePage, perPage, totalPages };
}

export async function latestJobs(db: D1Database, limit = 12): Promise<JobCardRow[]> {
  const { results } = await db
    .prepare(`${JOB_CARD_SELECT} WHERE j.status = 'published' ORDER BY j.created_at DESC LIMIT ?`)
    .bind(limit)
    .all<JobCardRow>();
  return results;
}

export async function getJobBySlug(db: D1Database, slug: string): Promise<JobDetail | null> {
  return db
    .prepare(
      `SELECT j.id, j.title, j.slug, j.description, j.requirements,
              j.salary_min, j.salary_max, j.salary_currency, j.salary_type,
              j.employment_type, j.deadline, j.created_at, j.updated_at,
              j.company_id, j.category_id, j.location_id,
              c.name AS company_name, c.slug AS company_slug, c.website AS company_website,
              c.address AS company_address, c.is_verified AS company_is_verified,
              l.name AS location_name, l.slug AS location_slug,
              cat.name AS category_name, cat.slug AS category_slug
       FROM jobs j
       JOIN companies c ON c.id = j.company_id
       LEFT JOIN locations l ON l.id = j.location_id
       LEFT JOIN categories cat ON cat.id = j.category_id
       WHERE j.slug = ? AND j.status = 'published'`,
    )
    .bind(slug)
    .first<JobDetail>();
}

export async function relatedJobs(db: D1Database, job: JobDetail, limit = 4): Promise<JobCardRow[]> {
  if (!job.category_id) return [];
  const { results } = await db
    .prepare(
      `${JOB_CARD_SELECT} WHERE j.status = 'published' AND j.category_id = ? AND j.id != ?
       ORDER BY j.created_at DESC LIMIT ?`,
    )
    .bind(job.category_id, job.id, limit)
    .all<JobCardRow>();
  return results;
}

export async function jobsBySlugs(db: D1Database, slugs: string[]): Promise<JobCardRow[]> {
  if (slugs.length === 0) return [];
  const placeholders = slugs.map(() => '?').join(',');
  const { results } = await db
    .prepare(`${JOB_CARD_SELECT} WHERE j.status = 'published' AND j.slug IN (${placeholders})`)
    .bind(...slugs.slice(0, 100))
    .all<JobCardRow>();
  // Preserve the caller's (localStorage) order.
  const bySlug = new Map(results.map((r) => [r.slug, r]));
  return slugs.map((s) => bySlug.get(s)).filter((r): r is JobCardRow => Boolean(r));
}

export async function publishedCount(db: D1Database): Promise<number> {
  const row = await db
    .prepare(`SELECT COUNT(*) AS n FROM jobs WHERE status = 'published'`)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

/** Distinct companies that have at least one published job (hero stat). */
export async function publishedCompanyCount(db: D1Database): Promise<number> {
  const row = await db
    .prepare(`SELECT COUNT(DISTINCT company_id) AS n FROM jobs WHERE status = 'published'`)
    .first<{ n: number }>();
  return row?.n ?? 0;
}
