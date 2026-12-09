import "server-only";
import { query } from "./db";
import { generateId } from "./utils";
import { AbuseTag, Lecturer, Review, ReviewStatus, University } from "./types";

// ── Row mappers ──────────────────────────────────────────────────────────────
type URow = { id: string; name: string; slug: string; acronym: string; type: University["type"]; state: string; departments: string[] };
const toUni = (r: URow): University => ({ ...r });

type LRow = {
  id: string; name: string; university_id: string; department: string; courses: string[];
  created_at: Date | string; avg_teaching: number; avg_safety: number; review_count: number;
};
const iso = (d: Date | string) => (d instanceof Date ? d.toISOString() : new Date(d).toISOString());

const LECTURER_SELECT = `
  SELECT l.id, l.name, l.university_id, l.department, l.courses, l.created_at,
         s.avg_teaching, s.avg_safety, s.review_count
  FROM lecturers l JOIN lecturer_stats s ON s.lecturer_id = l.id`;

async function withTags(rows: LRow[]): Promise<Lecturer[]> {
  const ids = rows.filter((r) => r.review_count > 0).map((r) => r.id);
  const tags = new Map<string, Partial<Record<AbuseTag, number>>>();
  if (ids.length) {
    const tagRows = await query<{ lecturer_id: string; tag: AbuseTag; n: number }>(
      `SELECT lecturer_id, tag, count(*)::int AS n
       FROM reviews, unnest(abuse_tags) AS tag
       WHERE status = 'published' AND lecturer_id = ANY($1)
       GROUP BY lecturer_id, tag`,
      [ids]
    );
    for (const t of tagRows) {
      const m = tags.get(t.lecturer_id) ?? {};
      m[t.tag] = t.n;
      tags.set(t.lecturer_id, m);
    }
  }
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    universityId: r.university_id,
    department: r.department,
    courses: r.courses ?? [],
    avgTeachingRating: Number(r.avg_teaching),
    avgSafetyRating: Number(r.avg_safety),
    reviewCount: Number(r.review_count),
    abuseTags: tags.get(r.id) ?? {},
    createdAt: iso(r.created_at),
  }));
}

type RRow = {
  id: string; lecturer_id: string | null; university_id: string; department: string; course_code: string | null;
  teaching_rating: number; safety_rating: number; review_text: string; year_info: string; abuse_tags: AbuseTag[];
  status: ReviewStatus; moderated_at: Date | null; created_at: Date | string; upvotes: number; downvotes: number;
};
const REVIEW_SELECT = `
  SELECT r.*,
    (SELECT count(*)::int FROM votes v WHERE v.review_id = r.id AND v.type = 'up')   AS upvotes,
    (SELECT count(*)::int FROM votes v WHERE v.review_id = r.id AND v.type = 'down') AS downvotes
  FROM reviews r`;
const toReview = (r: RRow): Review => ({
  id: r.id,
  lecturerId: r.lecturer_id,
  universityId: r.university_id,
  department: r.department,
  courseCode: r.course_code,
  teachingRating: r.teaching_rating,
  safetyRating: r.safety_rating,
  reviewText: r.review_text,
  yearInfo: r.year_info,
  abuseTags: r.abuse_tags ?? [],
  status: r.status,
  moderated: r.moderated_at != null,
  upvotes: Number(r.upvotes ?? 0),
  downvotes: Number(r.downvotes ?? 0),
  createdAt: iso(r.created_at),
});

// ── Universities ─────────────────────────────────────────────────────────────
export async function getUniversities(filters?: { state?: string; type?: string }): Promise<University[]> {
  const rows = await query<URow>(
    `SELECT * FROM universities
     WHERE ($1::text IS NULL OR lower(state) = lower($1))
       AND ($2::text IS NULL OR lower(type) = lower($2))
     ORDER BY name`,
    [filters?.state ?? null, filters?.type ?? null]
  );
  return rows.map(toUni);
}

export async function getUniversityById(id: string): Promise<University | undefined> {
  const [r] = await query<URow>("SELECT * FROM universities WHERE id = $1", [id]);
  return r && toUni(r);
}

export async function getUniversityBySlug(slug: string): Promise<University | undefined> {
  const [r] = await query<URow>("SELECT * FROM universities WHERE slug = $1", [slug]);
  return r && toUni(r);
}

// ── Lecturers ────────────────────────────────────────────────────────────────
export async function getLecturers(filters?: { universityId?: string; department?: string; search?: string }): Promise<Lecturer[]> {
  const rows = await query<LRow>(
    `${LECTURER_SELECT}
     WHERE ($1::text IS NULL OR l.university_id = $1)
       AND ($2::text IS NULL OR lower(l.department) = lower($2))
       AND ($3::text IS NULL OR l.name ILIKE '%' || $3 || '%')
     ORDER BY l.name`,
    [filters?.universityId ?? null, filters?.department ?? null, filters?.search ?? null]
  );
  return withTags(rows);
}

export async function getLecturerById(id: string): Promise<Lecturer | undefined> {
  const rows = await query<LRow>(`${LECTURER_SELECT} WHERE l.id = $1`, [id]);
  return (await withTags(rows))[0];
}

export async function getMostReviewedLecturers(limit = 6): Promise<Lecturer[]> {
  const rows = await query<LRow>(
    `${LECTURER_SELECT} WHERE s.review_count > 0 ORDER BY s.review_count DESC, l.name LIMIT $1`,
    [limit]
  );
  return withTags(rows);
}

export async function getCounts(): Promise<{ universities: number; lecturers: number; reviews: number }> {
  const [r] = await query<{ u: number; l: number; r: number }>(
    `SELECT (SELECT count(*)::int FROM universities) AS u,
            (SELECT count(*)::int FROM lecturers) AS l,
            (SELECT count(*)::int FROM reviews WHERE status = 'published') AS r`
  );
  return { universities: r.u, lecturers: r.l, reviews: r.r };
}

// ── Reviews (public) ─────────────────────────────────────────────────────────
/** Public: published reviews only. Pending/rejected/removed are never returned. */
export async function getPublishedReviews(lecturerId: string): Promise<Review[]> {
  const rows = await query<RRow>(
    `${REVIEW_SELECT} WHERE r.lecturer_id = $1 AND r.status = 'published' ORDER BY r.created_at DESC`,
    [lecturerId]
  );
  return rows.map(toReview);
}

export interface NewReview {
  universityId: string;
  department: string;
  courseCode: string | null;
  teachingRating: number;
  safetyRating: number;
  reviewText: string;
  yearInfo: string;
  abuseTags: AbuseTag[];
}

/**
 * Reviews with any abuse tag are held as 'pending' for the moderator;
 * reviews without tags publish immediately (Dr. Max's policy, 2026-12-08).
 */
export async function createReview(lecturerId: string, r: NewReview): Promise<{ id: string; status: ReviewStatus }> {
  const [lec] = await query<{ university_id: string; department: string }>(
    "SELECT university_id, department FROM lecturers WHERE id = $1",
    [lecturerId]
  );
  if (!lec) throw new Error("unknown lecturer");
  const status: ReviewStatus = r.abuseTags.length > 0 ? "pending" : "published";
  const id = generateId();
  await query(
    `INSERT INTO reviews (id, lecturer_id, university_id, department, course_code, teaching_rating,
                          safety_rating, review_text, year_info, abuse_tags, status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
    [id, lecturerId, lec.university_id, lec.department, r.courseCode, r.teachingRating,
     r.safetyRating, r.reviewText, r.yearInfo, r.abuseTags, status]
  );
  return { id, status };
}

/** "Lecturer not listed": store a suggestion plus the review, both held. */
export async function createSuggestionWithReview(name: string, r: NewReview): Promise<{ id: string; status: ReviewStatus }> {
  const [uni] = await query<{ departments: string[] }>("SELECT departments FROM universities WHERE id = $1", [r.universityId]);
  if (!uni || !uni.departments.includes(r.department)) throw new Error("unknown university/department");
  const sid = generateId();
  await query(
    "INSERT INTO lecturer_suggestions (id, name, university_id, department) VALUES ($1,$2,$3,$4)",
    [sid, name, r.universityId, r.department]
  );
  const id = generateId();
  await query(
    `INSERT INTO reviews (id, suggestion_id, university_id, department, course_code, teaching_rating,
                          safety_rating, review_text, year_info, abuse_tags, status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'pending')`,
    [id, sid, r.universityId, r.department, r.courseCode, r.teachingRating, r.safetyRating,
     r.reviewText, r.yearInfo, r.abuseTags]
  );
  return { id, status: "pending" };
}

/** Votes only count on published reviews; one per voter per review (toggle/switch). */
export async function castVote(reviewId: string, voterHash: string, type: "up" | "down") {
  const [rev] = await query<{ status: string }>("SELECT status FROM reviews WHERE id = $1", [reviewId]);
  if (!rev || rev.status !== "published") return null;
  const [existing] = await query<{ type: string }>(
    "SELECT type FROM votes WHERE review_id = $1 AND voter_hash = $2",
    [reviewId, voterHash]
  );
  if (existing?.type === type) {
    await query("DELETE FROM votes WHERE review_id = $1 AND voter_hash = $2", [reviewId, voterHash]);
  } else {
    await query(
      `INSERT INTO votes (review_id, voter_hash, type) VALUES ($1,$2,$3)
       ON CONFLICT (review_id, voter_hash) DO UPDATE SET type = EXCLUDED.type, created_at = now()`,
      [reviewId, voterHash, type]
    );
  }
  const [c] = await query<{ up: number; down: number }>(
    `SELECT count(*) FILTER (WHERE type='up')::int AS up, count(*) FILTER (WHERE type='down')::int AS down
     FROM votes WHERE review_id = $1`,
    [reviewId]
  );
  return { upvotes: c.up, downvotes: c.down };
}

export async function createReport(reviewId: string, reason: string, details: string | null): Promise<boolean> {
  const [rev] = await query<{ status: string }>("SELECT status FROM reviews WHERE id = $1", [reviewId]);
  if (!rev || rev.status !== "published") return false;
  await query("INSERT INTO reports (id, review_id, reason, details) VALUES ($1,$2,$3,$4)", [
    generateId(), reviewId, reason, details,
  ]);
  return true;
}

// ── Search ───────────────────────────────────────────────────────────────────
export async function search(q: string): Promise<{ universities: University[]; lecturers: Lecturer[] }> {
  const unis = await query<URow>(
    `SELECT * FROM universities
     WHERE name ILIKE '%' || $1 || '%' OR acronym ILIKE '%' || $1 || '%' OR state ILIKE '%' || $1 || '%'
     ORDER BY name LIMIT 20`,
    [q]
  );
  const lecs = await query<LRow>(
    `${LECTURER_SELECT} WHERE l.name ILIKE '%' || $1 || '%' OR l.department ILIKE '%' || $1 || '%'
     ORDER BY s.review_count DESC, l.name LIMIT 20`,
    [q]
  );
  return { universities: unis.map(toUni), lecturers: await withTags(lecs) };
}

// ── Moderation (admin only; callers must check isAdmin()) ───────────────────
export interface QueueItem extends Review {
  lecturerName: string;
  universityName: string;
  suggestion: { id: string; name: string } | null;
  reports: { id: string; reason: string; details: string | null; createdAt: string }[];
}

export async function getModerationQueue(): Promise<{ pending: QueueItem[]; reported: QueueItem[] }> {
  const base = `
    SELECT r.*, 0 AS upvotes, 0 AS downvotes,
           COALESCE(l.name, s.name) AS lecturer_name, u.name AS university_name,
           s.id AS sug_id, s.name AS sug_name, s.status AS sug_status
    FROM reviews r
    JOIN universities u ON u.id = r.university_id
    LEFT JOIN lecturers l ON l.id = r.lecturer_id
    LEFT JOIN lecturer_suggestions s ON s.id = r.suggestion_id`;
  type QRow = RRow & { lecturer_name: string; university_name: string; sug_id: string | null; sug_name: string | null; sug_status: string | null };
  const pend = await query<QRow>(`${base} WHERE r.status = 'pending' ORDER BY r.created_at`);
  const rep = await query<QRow>(
    `${base} WHERE r.status = 'published'
       AND EXISTS (SELECT 1 FROM reports p WHERE p.review_id = r.id AND p.resolved_at IS NULL)
     ORDER BY r.created_at`
  );
  const ids = [...pend, ...rep].map((r) => r.id);
  const reports = ids.length
    ? await query<{ id: string; review_id: string; reason: string; details: string | null; created_at: Date }>(
        "SELECT * FROM reports WHERE review_id = ANY($1) AND resolved_at IS NULL ORDER BY created_at",
        [ids]
      )
    : [];
  const map = (r: QRow): QueueItem => ({
    ...toReview(r),
    lecturerName: r.lecturer_name,
    universityName: r.university_name,
    suggestion: r.sug_id && r.sug_status === "pending" ? { id: r.sug_id, name: r.sug_name! } : null,
    reports: reports
      .filter((p) => p.review_id === r.id)
      .map((p) => ({ id: p.id, reason: p.reason, details: p.details, createdAt: iso(p.created_at) })),
  });
  return { pending: pend.map(map), reported: rep.map(map) };
}

/** approve: publish (creating the lecturer first if it was a suggestion). */
export async function moderateReview(id: string, action: "approve" | "reject" | "remove" | "keep") {
  const [r] = await query<{ status: string; suggestion_id: string | null; lecturer_id: string | null }>(
    "SELECT status, suggestion_id, lecturer_id FROM reviews WHERE id = $1",
    [id]
  );
  if (!r) return false;
  if (action === "approve") {
    if (!r.lecturer_id && r.suggestion_id) {
      const [s] = await query<{ id: string; name: string; university_id: string; department: string; lecturer_id: string | null }>(
        "SELECT * FROM lecturer_suggestions WHERE id = $1",
        [r.suggestion_id]
      );
      let lecturerId = s.lecturer_id;
      if (!lecturerId) {
        lecturerId = generateId();
        await query("INSERT INTO lecturers (id, name, university_id, department) VALUES ($1,$2,$3,$4)", [
          lecturerId, s.name, s.university_id, s.department,
        ]);
        await query("UPDATE lecturer_suggestions SET status='approved', lecturer_id=$2, decided_at=now() WHERE id=$1", [s.id, lecturerId]);
      }
      await query("UPDATE reviews SET lecturer_id = $2 WHERE id = $1", [id, lecturerId]);
    }
    await query("UPDATE reviews SET status='published', moderated_at=now() WHERE id=$1", [id]);
  } else if (action === "reject") {
    await query("UPDATE reviews SET status='rejected', moderated_at=now() WHERE id=$1", [id]);
    if (r.suggestion_id) {
      await query("UPDATE lecturer_suggestions SET status='rejected', decided_at=now() WHERE id=$1 AND status='pending'", [r.suggestion_id]);
    }
  } else if (action === "remove") {
    await query("UPDATE reviews SET status='removed', moderated_at=now() WHERE id=$1", [id]);
  }
  // Any decision closes open reports on this review ("keep" = reports dismissed).
  await query("UPDATE reports SET resolved_at = now() WHERE review_id = $1 AND resolved_at IS NULL", [id]);
  return true;
}
