#!/usr/bin/env node
// Create the schema and load universities + lecturers into a hosted Postgres
// (Supabase/Neon). Run once after creating the database:
//
//   DATABASE_URL='postgres://...' node scripts/db-setup.mjs
//
// Safe to re-run: the schema uses IF NOT EXISTS and inserts skip existing rows.
import fs from "fs";
import path from "path";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("Set DATABASE_URL first (use the *direct* connection string, port 5432).");
  process.exit(1);
}
const sql = postgres(url, { prepare: false, max: 1 });
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");

await sql.unsafe(fs.readFileSync(path.join(root, "db/schema.sql"), "utf-8"));
console.log("schema ok");

const unis = JSON.parse(fs.readFileSync(path.join(root, "data/universities.json"), "utf-8"));
for (const u of unis) {
  await sql`INSERT INTO universities (id, name, slug, acronym, type, state, departments)
            VALUES (${u.id}, ${u.name}, ${u.slug}, ${u.acronym}, ${u.type}, ${u.state}, ${u.departments})
            ON CONFLICT (id) DO NOTHING`;
}
const lecturers = JSON.parse(fs.readFileSync(path.join(root, "data/lecturers.json"), "utf-8"));
for (const l of lecturers) {
  await sql`INSERT INTO lecturers (id, name, university_id, department, courses, created_at)
            VALUES (${l.id}, ${l.name}, ${l.universityId}, ${l.department}, ${l.courses ?? []}, ${l.createdAt})
            ON CONFLICT (id) DO NOTHING`;
}
const [{ n }] = await sql`SELECT count(*)::int AS n FROM lecturers`;
console.log(`${unis.length} universities, ${n} lecturers in database`);
await sql.end();
