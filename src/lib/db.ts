import "server-only";
import fs from "fs";
import path from "path";

/**
 * One query function for two backends:
 *  - DATABASE_URL set (Supabase / Neon / any Postgres): the `postgres` driver.
 *  - not set (local dev / tests): PGlite, real Postgres in WASM, stored in
 *    ./.pglite. Created and seeded from data/*.json on first use.
 * Same SQL runs on both.
 */
type Row = Record<string, unknown>;
type QueryFn = (text: string, params?: unknown[]) => Promise<Row[]>;

// Kept on globalThis: Next bundles route handlers and pages separately, and a
// module-level variable would give each bundle its own connection (and, for
// PGlite, two instances writing the same directory).
const g = globalThis as unknown as { __rmnlDb?: Promise<QueryFn> };

async function init(): Promise<QueryFn> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { default: postgres } = await import("postgres");
    // prepare:false: required for Supabase's transaction pooler (port 6543).
    const sql = postgres(url, { prepare: false, max: 5, idle_timeout: 20 });
    return async (text, params = []) =>
      (await sql.unsafe(text, params as never[])) as unknown as Row[];
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const dir = process.env.PGLITE_DIR || path.join(process.cwd(), ".pglite");
  const db = new PGlite(dir);
  const q: QueryFn = async (text, params = []) => (await db.query<Row>(text, params)).rows;
  await setupSchema(q, (s) => db.exec(s));
  await seedIfEmpty(q);
  return q;
}

export async function query<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  if (!g.__rmnlDb) g.__rmnlDb = init();
  const q = await g.__rmnlDb;
  return (await q(text, params)) as T[];
}

export async function setupSchema(_q: QueryFn, exec: (sql: string) => Promise<unknown>) {
  const sql = fs.readFileSync(path.join(process.cwd(), "db", "schema.sql"), "utf-8");
  await exec(sql);
}

/** Load universities and the sourced lecturer directory from data/*.json. */
export async function seedIfEmpty(q: QueryFn) {
  const [{ n }] = (await q("SELECT count(*)::int AS n FROM universities")) as { n: number }[];
  if (n > 0) return;
  const dataDir = path.join(process.cwd(), "data");
  const unis = JSON.parse(fs.readFileSync(path.join(dataDir, "universities.json"), "utf-8"));
  for (const u of unis) {
    await q(
      `INSERT INTO universities (id, name, slug, acronym, type, state, departments)
       VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (id) DO NOTHING`,
      [u.id, u.name, u.slug, u.acronym, u.type, u.state, u.departments]
    );
  }
  const lecturers = JSON.parse(fs.readFileSync(path.join(dataDir, "lecturers.json"), "utf-8"));
  for (const l of lecturers) {
    await q(
      `INSERT INTO lecturers (id, name, university_id, department, courses, created_at)
       VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO NOTHING`,
      [l.id, l.name, l.universityId, l.department, l.courses ?? [], l.createdAt]
    );
  }
}
