// vieclam.cv — formatting & text helpers (Vietnamese-first).

/** Vietnamese slugify: strip diacritics, lowercase, dash-separated. */
export function slugify(input: string): string {
  return input
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeXml(s: string): string {
  return escapeHtml(s);
}

/** Plain text → safe HTML paragraphs with line breaks preserved. */
export function textToHtml(text: string | null | undefined): string {
  if (!text) return '';
  return text
    .split(/\n{2,}/)
    .map((para) => `<p>${escapeHtml(para).replace(/\n/g, '<br />')}</p>`)
    .join('\n');
}

const SALARY_UNIT_LABEL: Record<string, string> = {
  month: '/tháng',
  day: '/ngày',
  hour: '/giờ',
  project: '/dự án',
};

/** Format a VND amount compactly: 15000000 → "15 triệu", 15500000 → "15.5 triệu". */
function formatVndShort(v: number): string {
  if (v >= 1_000_000_000) {
    const ty = v / 1_000_000_000;
    return `${trimNum(ty)} tỷ`;
  }
  if (v >= 1_000_000) {
    const tr = v / 1_000_000;
    return `${trimNum(tr)} triệu`;
  }
  if (v >= 1_000) {
    const ng = v / 1_000;
    return `${trimNum(ng)} nghìn`;
  }
  return String(v);
}

function trimNum(n: number): string {
  const s = (Math.round(n * 10) / 10).toString();
  return s.endsWith('.0') ? s.slice(0, -2) : s;
}

export interface SalaryFields {
  salary_min: number | null;
  salary_max: number | null;
  salary_type: string;
}

/** "15 - 20 triệu/tháng" · "Từ 15 triệu/tháng" · "Thỏa thuận" */
export function formatSalary(job: SalaryFields): string {
  const { salary_min: min, salary_max: max, salary_type: type } = job;
  if (type === 'negotiable' || (min == null && max == null)) return 'Thỏa thuận';
  const unit = SALARY_UNIT_LABEL[type] ?? '/tháng';
  if (min != null && max != null) {
    if (min === max) return `${formatVndShort(min)}${unit}`;
    // Collapse a shared unit: "15 - 20 triệu/tháng" instead of "15 triệu - 20 triệu/tháng".
    const a = formatVndShort(min);
    const b = formatVndShort(max);
    const unitWord = b.split(' ').pop();
    if (unitWord && a.endsWith(` ${unitWord}`)) {
      return `${a.slice(0, -unitWord.length - 1)} - ${b}${unit}`;
    }
    return `${a} - ${b}${unit}`;
  }
  if (min != null) return `Từ ${formatVndShort(min)}${unit}`;
  return `Đến ${formatVndShort(max as number)}${unit}`;
}

export const EMPLOYMENT_TYPE_LABEL: Record<string, string> = {
  FULL_TIME: 'Toàn thời gian',
  PART_TIME: 'Bán thời gian',
  CONTRACTOR: 'Hợp đồng',
  TEMPORARY: 'Thời vụ',
  INTERN: 'Thực tập',
  VOLUNTEER: 'Tình nguyện',
  OTHER: 'Khác',
};

export function employmentTypeLabel(t: string): string {
  return EMPLOYMENT_TYPE_LABEL[t] ?? t;
}

/** Parse a D1 CURRENT_TIMESTAMP ("YYYY-MM-DD HH:MM:SS", UTC) into a Date. */
export function parseDbTime(s: string): Date {
  if (s.includes('T')) return new Date(s);
  return new Date(s.replace(' ', 'T') + 'Z');
}

/** ISO string for JSON-LD datePosted. */
export function dbTimeToIso(s: string): string {
  return parseDbTime(s).toISOString();
}

/** Relative time in Vietnamese: "vừa xong", "5 phút trước", … else dd/mm/yyyy. */
export function timeAgo(s: string, now: Date = new Date()): string {
  const t = parseDbTime(s).getTime();
  const diff = Math.floor((now.getTime() - t) / 1000);
  if (diff < 60) return 'vừa xong';
  const minutes = Math.floor(diff / 60);
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} ngày trước`;
  const d = parseDbTime(s);
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getUTCFullYear()}`;
}

/**
 * Deterministic index into the vivid avatar palette (.avatar-0 … .avatar-7 in
 * global.css), hashed from the company name so a company always gets the
 * same saturated colour wherever its monogram chip appears.
 */
export function avatarIndex(name: string): number {
  let h = 0;
  for (let i = 0; i < name.length; i++) {
    h = (h * 31 + name.charCodeAt(i)) >>> 0;
  }
  return h % 8;
}

/** Sanitize an uploaded file name for use in an R2 key. */
export function sanitizeFilename(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? 'cv';
  const cleaned = base
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'cv';
}

/** Human file size: 512 → "512 B", 204800 → "200 KB", 5242880 → "5 MB". */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  const mb = bytes / (1024 * 1024);
  return `${trimNum(mb)} MB`;
}

export function isValidEmail(s: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
}

/** Truncate text to ~n chars on a word boundary, for meta descriptions/excerpts. */
export function excerpt(text: string | null | undefined, n = 160): string {
  if (!text) return '';
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat.length <= n) return flat;
  const cut = flat.slice(0, n);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > 40 ? cut.slice(0, lastSpace) : cut) + '…';
}
