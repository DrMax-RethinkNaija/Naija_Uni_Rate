-- RateMyNaijaLecturer schema (Postgres). Safe to run repeatedly.

CREATE TABLE IF NOT EXISTS universities (
  id          text PRIMARY KEY,
  name        text NOT NULL,
  slug        text NOT NULL UNIQUE,
  acronym     text NOT NULL,
  type        text NOT NULL CHECK (type IN ('federal', 'state', 'private')),
  state       text NOT NULL,
  departments text[] NOT NULL DEFAULT '{}'
);

-- Only lecturers from university staff pages (seeded) or approved
-- suggestions exist here. The public cannot create lecturers directly.
CREATE TABLE IF NOT EXISTS lecturers (
  id            text PRIMARY KEY,
  name          text NOT NULL,
  university_id text NOT NULL REFERENCES universities(id),
  department    text NOT NULL,
  courses       text[] NOT NULL DEFAULT '{}',
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS lecturers_uni_dept ON lecturers (university_id, department);

-- "Lecturer not listed" submissions, held until the moderator checks the
-- name against the university's staff page.
CREATE TABLE IF NOT EXISTS lecturer_suggestions (
  id            text PRIMARY KEY,
  name          text NOT NULL,
  university_id text NOT NULL REFERENCES universities(id),
  department    text NOT NULL,
  status        text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  lecturer_id   text REFERENCES lecturers(id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  decided_at    timestamptz
);

-- status:
--   published  visible (no abuse tags, or approved by the moderator)
--   pending    held: has abuse tags, or targets a suggested lecturer
--   rejected   moderator declined; never shown
--   removed    taken down after publication (report / takedown request)
CREATE TABLE IF NOT EXISTS reviews (
  id              text PRIMARY KEY,
  lecturer_id     text REFERENCES lecturers(id),
  suggestion_id   text REFERENCES lecturer_suggestions(id),
  university_id   text NOT NULL REFERENCES universities(id),
  department      text NOT NULL,
  course_code     text,
  teaching_rating int  NOT NULL CHECK (teaching_rating BETWEEN 1 AND 5),
  safety_rating   int  NOT NULL CHECK (safety_rating BETWEEN 1 AND 5),
  review_text     text NOT NULL CHECK (char_length(review_text) BETWEEN 20 AND 5000),
  year_info       text NOT NULL DEFAULT 'Prefer not to say',
  abuse_tags      text[] NOT NULL DEFAULT '{}',
  status          text NOT NULL CHECK (status IN ('published', 'pending', 'rejected', 'removed')),
  moderated_at    timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CHECK (lecturer_id IS NOT NULL OR suggestion_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS reviews_lecturer_status ON reviews (lecturer_id, status);
CREATE INDEX IF NOT EXISTS reviews_status ON reviews (status);

-- One vote per review per voter. voter_hash is a daily-salted hash of the
-- IP (see src/lib/security.ts); the raw IP is never stored.
CREATE TABLE IF NOT EXISTS votes (
  review_id  text NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  voter_hash text NOT NULL,
  type       text NOT NULL CHECK (type IN ('up', 'down')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (review_id, voter_hash)
);

CREATE TABLE IF NOT EXISTS reports (
  id          text PRIMARY KEY,
  review_id   text NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  reason      text NOT NULL CHECK (reason IN ('false', 'identifies_student', 'hate', 'spam', 'wrong_lecturer', 'other')),
  details     text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);

-- Rate limiting. Rows older than 2 days are deleted on write.
CREATE TABLE IF NOT EXISTS rate_events (
  bucket     text NOT NULL,
  key_hash   text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS rate_events_lookup ON rate_events (bucket, key_hash, created_at);

-- Per-lecturer aggregates from PUBLISHED reviews only, so pending
-- allegations never move a lecturer's public ratings or tag counts.
CREATE OR REPLACE VIEW lecturer_stats AS
SELECT l.id AS lecturer_id,
       COALESCE(ROUND(AVG(r.teaching_rating)::numeric, 1), 0)::float AS avg_teaching,
       COALESCE(ROUND(AVG(r.safety_rating)::numeric, 1), 0)::float   AS avg_safety,
       COUNT(r.id)::int AS review_count
FROM lecturers l
LEFT JOIN reviews r ON r.lecturer_id = l.id AND r.status = 'published'
GROUP BY l.id;
