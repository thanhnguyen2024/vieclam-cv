// vieclam.cv — job-post attachments: strict upload validation + storage.
//
// Security model (employer uploads are untrusted):
//  • Images: JPG/PNG/WebP only, ≤5MB, magic bytes must match, then the file is
//    FULLY DECODED and re-encoded to WebP (max 1200×1200, quality 80) through
//    the Cloudflare Images binding. Only the re-encoded bytes are stored —
//    metadata is stripped and any embedded payload is destroyed. GIF and SVG
//    are rejected outright (animation / script vectors).
//  • Document: PDF/DOC/DOCX only, ≤10MB, magic bytes must match the extension
//    (same approach as the candidate CV upload in api/apply). It is only ever
//    served back as an attachment download, never rendered inline.
//  • Files live in the private R2 bucket; public access goes through the
//    /media and /tai-file routes, which check the owning job is published
//    (or that the requester is a logged-in admin).

export const MAX_IMAGES_PER_JOB = 4;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_DOC_BYTES = 10 * 1024 * 1024;

export interface JobAttachment {
  id: number;
  job_id: number;
  kind: 'image' | 'file';
  r2_key: string;
  original_name: string;
  size_bytes: number;
  sort_order: number;
  created_at: string;
}

export async function getJobAttachments(db: D1Database, jobId: number): Promise<JobAttachment[]> {
  const { results } = await db
    .prepare(
      `SELECT id, job_id, kind, r2_key, original_name, size_bytes, sort_order, created_at
       FROM job_attachments WHERE job_id = ? ORDER BY sort_order, id`,
    )
    .bind(jobId)
    .all<JobAttachment>();
  return results;
}

/** Attachments for several jobs at once (admin moderation list). */
export async function getAttachmentsForJobs(
  db: D1Database,
  jobIds: number[],
): Promise<Map<number, JobAttachment[]>> {
  const map = new Map<number, JobAttachment[]>();
  if (jobIds.length === 0) return map;
  const placeholders = jobIds.map(() => '?').join(',');
  const { results } = await db
    .prepare(
      `SELECT id, job_id, kind, r2_key, original_name, size_bytes, sort_order, created_at
       FROM job_attachments WHERE job_id IN (${placeholders}) ORDER BY sort_order, id`,
    )
    .bind(...jobIds)
    .all<JobAttachment>();
  for (const row of results) {
    const list = map.get(row.job_id) ?? [];
    list.push(row);
    map.set(row.job_id, list);
  }
  return map;
}

// ---------------------------------------------------------------------------
// Document validation (PDF/DOC/DOCX) — shared magic-byte check.
// ---------------------------------------------------------------------------

export const DOC_EXTENSIONS = ['pdf', 'doc', 'docx'] as const;

export function checkDocMagic(ext: string, bytes: Uint8Array): boolean {
  if (ext === 'pdf') {
    // "%PDF-"
    return (
      bytes.length >= 5 &&
      bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d
    );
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

export const DOC_CONTENT_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

export function docExtension(name: string): string {
  return (name.split('.').pop() ?? '').toLowerCase();
}

// ---------------------------------------------------------------------------
// Image validation + WebP pipeline.
// ---------------------------------------------------------------------------

type ImageKind = 'jpeg' | 'png' | 'webp';

/** Identify an image purely by magic bytes; null when not JPG/PNG/WebP. */
export function sniffImageKind(bytes: Uint8Array): ImageKind | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg';
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) {
    return 'png';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && // "RIFF"
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50 // "WEBP"
  ) {
    return 'webp';
  }
  return null;
}

function bytesToStream(bytes: Uint8Array): ReadableStream<Uint8Array> {
  return new Response(bytes as BufferSource).body as ReadableStream<Uint8Array>;
}

export interface ProcessedImage {
  /** Re-encoded WebP bytes — the only bytes that may be stored. */
  webp: Uint8Array;
}

/**
 * Fully decode `bytes` through the Images binding and re-encode as WebP
 * (fit inside 1200×1200, quality 80). Throws when the input is not a
 * decodable image — callers turn that into a user-facing rejection.
 */
export async function processJobImage(images: ImagesBinding, bytes: Uint8Array): Promise<ProcessedImage> {
  // info() performs a real header parse and throws (code 9412) for non-images.
  const info = await images.info(bytesToStream(bytes));
  if (info.format === 'image/svg+xml') {
    throw new Error('svg-not-allowed');
  }
  const result = await images
    .input(bytesToStream(bytes))
    .transform({ width: 1200, height: 1200, fit: 'scale-down' })
    .output({ format: 'image/webp', quality: 80 });
  const buf = await new Response(result.image()).arrayBuffer();
  return { webp: new Uint8Array(buf) };
}

// ---------------------------------------------------------------------------
// Whole-submission attachment validation for the /dang-tin form.
// Validates EVERYTHING and returns ready-to-store payloads; the caller only
// touches R2/DB when `errors` is empty (atomic submission).
// ---------------------------------------------------------------------------

export interface PreparedAttachment {
  kind: 'image' | 'file';
  r2Key: string;
  originalName: string;
  bytes: Uint8Array;
  contentType: string;
}

export async function prepareAttachments(
  images: ImagesBinding,
  imageFiles: File[],
  docFile: File | null,
): Promise<{ prepared: PreparedAttachment[]; errors: string[] }> {
  const prepared: PreparedAttachment[] = [];
  const errors: string[] = [];

  if (imageFiles.length > MAX_IMAGES_PER_JOB) {
    errors.push(`Chỉ được đính kèm tối đa ${MAX_IMAGES_PER_JOB} ảnh cho mỗi tin tuyển dụng.`);
  }

  for (const file of imageFiles.length > MAX_IMAGES_PER_JOB ? [] : imageFiles) {
    const name = file.name || 'anh';
    if (file.size > MAX_IMAGE_BYTES) {
      errors.push(`Ảnh "${name}" vượt quá 5MB, vui lòng chọn ảnh nhỏ hơn.`);
      continue;
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!sniffImageKind(bytes)) {
      errors.push(
        `Ảnh "${name}" không đúng định dạng — chỉ nhận JPG, PNG, WebP (không nhận GIF, SVG).`,
      );
      continue;
    }
    try {
      const { webp } = await processJobImage(images, bytes);
      prepared.push({
        kind: 'image',
        r2Key: `job-media/${crypto.randomUUID()}.webp`,
        originalName: name,
        bytes: webp,
        contentType: 'image/webp',
      });
    } catch {
      errors.push(`Ảnh "${name}" bị lỗi hoặc không phải file ảnh thật, không thể xử lý.`);
    }
  }

  if (docFile) {
    const name = docFile.name || 'file';
    const ext = docExtension(name);
    if (!(DOC_EXTENSIONS as readonly string[]).includes(ext)) {
      errors.push(`File "${name}" không được hỗ trợ — file đính kèm chỉ nhận PDF, DOC hoặc DOCX.`);
    } else if (docFile.size > MAX_DOC_BYTES) {
      errors.push(`File "${name}" vượt quá 10MB, vui lòng chọn file nhỏ hơn.`);
    } else {
      const bytes = new Uint8Array(await docFile.arrayBuffer());
      if (!checkDocMagic(ext, bytes)) {
        errors.push(`File "${name}" có nội dung không khớp với định dạng .${ext}, vui lòng kiểm tra lại.`);
      } else {
        prepared.push({
          kind: 'file',
          r2Key: `job-files/${crypto.randomUUID()}.${ext}`,
          originalName: name,
          bytes,
          contentType: DOC_CONTENT_TYPES[ext],
        });
      }
    }
  }

  // Any single failure rejects the whole submission: return nothing to store.
  if (errors.length > 0) return { prepared: [], errors };
  return { prepared, errors };
}
