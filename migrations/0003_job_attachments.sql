-- vieclam.cv — D1 migration 0003: attachments for job posts.
-- Employers may attach up to 4 images (always stored re-encoded as WebP via
-- the Cloudflare Images pipeline — see src/lib/attachments.ts) and ONE
-- downloadable document (sample CV / application form, PDF/DOC/DOCX).
-- Files live in the private R2 bucket (BUCKET); only keys are stored here.
-- kind: image | file

CREATE TABLE job_attachments (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id        INTEGER NOT NULL REFERENCES jobs (id) ON DELETE CASCADE,
  kind          TEXT NOT NULL CHECK (kind IN ('image', 'file')),
  r2_key        TEXT NOT NULL,
  original_name TEXT NOT NULL,
  size_bytes    INTEGER NOT NULL DEFAULT 0,
  sort_order    INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_job_attachments_job ON job_attachments (job_id);
