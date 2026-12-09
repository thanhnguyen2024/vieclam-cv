-- vieclam.cv — D1 initial schema (migration 0001)
-- Data model per plan section 4.3. SQLite/D1-compatible SQL.
-- Apply with: wrangler d1 migrations apply vieclam-db

-- ---------------------------------------------------------------------------
-- Taxonomy: job categories (ngành nghề)
-- ---------------------------------------------------------------------------
CREATE TABLE categories (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  slug        TEXT NOT NULL UNIQUE,
  description TEXT,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  is_active   INTEGER NOT NULL DEFAULT 1,
  created_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------------------------
-- Taxonomy: locations (tỉnh / thành phố)
-- ---------------------------------------------------------------------------
CREATE TABLE locations (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  slug       TEXT NOT NULL UNIQUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active  INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------------------------
-- Companies (nhà tuyển dụng). Contact email is the verification channel at
-- MVP (no employer accounts — plan Q3 default).
-- ---------------------------------------------------------------------------
CREATE TABLE companies (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  slug          TEXT NOT NULL UNIQUE,
  logo_key      TEXT, -- R2 object key in BUCKET, NULL if no logo
  website       TEXT,
  address       TEXT,
  location_id   INTEGER REFERENCES locations (id),
  contact_name  TEXT,
  contact_email TEXT,
  contact_phone TEXT,
  is_verified   INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_companies_location ON companies (location_id);
CREATE INDEX idx_companies_email ON companies (contact_email);

-- ---------------------------------------------------------------------------
-- Jobs (tin tuyển dụng)
-- status: pending (chờ duyệt) | published (đang hiển thị) | hidden | expired
--         | rejected
-- Salary in whole units of salary_currency (VND by default).
-- salary_type: month | day | hour | project | negotiable
-- employment_type feeds the JobPosting JSON-LD (plan US-6):
--   FULL_TIME | PART_TIME | CONTRACTOR | TEMPORARY | INTERN | VOLUNTEER | OTHER
-- ---------------------------------------------------------------------------
CREATE TABLE jobs (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id       INTEGER NOT NULL REFERENCES companies (id),
  category_id      INTEGER REFERENCES categories (id),
  location_id      INTEGER REFERENCES locations (id),
  title            TEXT NOT NULL,
  slug             TEXT NOT NULL UNIQUE,
  description      TEXT,
  requirements     TEXT,
  salary_min       INTEGER,
  salary_max       INTEGER,
  salary_currency  TEXT NOT NULL DEFAULT 'VND',
  salary_type      TEXT NOT NULL DEFAULT 'month',
  employment_type  TEXT NOT NULL DEFAULT 'FULL_TIME',
  deadline         TEXT, -- ISO date (YYYY-MM-DD); JobPosting validThrough
  status           TEXT NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending', 'published', 'hidden', 'expired', 'rejected')),
  source           TEXT NOT NULL DEFAULT 'employer_form', -- employer_form | admin | partner
  created_at       TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_jobs_status ON jobs (status);
CREATE INDEX idx_jobs_status_created ON jobs (status, created_at DESC);
CREATE INDEX idx_jobs_location_status ON jobs (location_id, status);
CREATE INDEX idx_jobs_category_status ON jobs (category_id, status);
CREATE INDEX idx_jobs_company ON jobs (company_id);
CREATE INDEX idx_jobs_deadline ON jobs (deadline);

-- ---------------------------------------------------------------------------
-- Applications (hồ sơ ứng tuyển). CV files live in the private R2 bucket;
-- only the object key is stored here. Never expose cv_file_key publicly.
-- status: new | viewed | contacted | rejected
-- ---------------------------------------------------------------------------
CREATE TABLE applications (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id       INTEGER NOT NULL REFERENCES jobs (id) ON DELETE CASCADE,
  full_name    TEXT NOT NULL,
  phone        TEXT,
  email        TEXT,
  cover_letter TEXT,
  cv_file_key  TEXT, -- R2 object key in BUCKET
  cv_file_name TEXT, -- original file name, for admin display/download
  cv_file_size INTEGER, -- bytes
  status       TEXT NOT NULL DEFAULT 'new'
                 CHECK (status IN ('new', 'viewed', 'contacted', 'rejected')),
  created_at   TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_applications_job ON applications (job_id, created_at DESC);
CREATE INDEX idx_applications_status ON applications (status);
CREATE INDEX idx_applications_created ON applications (created_at DESC);

-- ---------------------------------------------------------------------------
-- Admin users (quản trị). Passwords stored only as a hash (argon2/bcrypt —
-- plan 4.5). Separate from any personal account.
-- ---------------------------------------------------------------------------
CREATE TABLE admin_users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT NOT NULL UNIQUE,
  email         TEXT UNIQUE,
  password_hash TEXT NOT NULL,
  display_name  TEXT,
  is_active     INTEGER NOT NULL DEFAULT 1,
  last_login_at TEXT,
  created_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
