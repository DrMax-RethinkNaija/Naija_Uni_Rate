#!/usr/bin/env python3
"""
Merge reviewed data/staging/<uid>.json files into data/lecturers.json,
matching the Lecturer schema in src/lib/types.ts. Also backfills any
newly-discovered department names into the owning university's
`departments` list in data/universities.json so search/filter stays
consistent with what lecturers actually say.

Idempotent-ish: re-running replaces data/lecturers.json from staging
rather than appending, so it's safe to re-run after fixing staging data.
"""
import json, re, glob
from pathlib import Path
from datetime import datetime, timezone

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"

TRAILING_PAREN_RE = re.compile(r"\s*\([^)]*\)\s*$")


def clean_name(raw: str) -> str:
    name = raw.strip()
    prev = None
    while prev != name:
        prev = name
        name = TRAILING_PAREN_RE.sub("", name).strip()
    name = re.sub(r"\s+", " ", name)
    return name.strip(" ,")


def slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return s or "x"


def match_department(found: str, known: list[str]) -> str:
    if not found:
        return found
    f_low = found.lower().strip()
    for k in known:
        if k.lower() == f_low:
            return k
    for k in known:
        if k.lower() in f_low or f_low in k.lower():
            return k
    return found.strip()


def main():
    universities = json.loads((DATA_DIR / "universities.json").read_text())
    uni_by_id = {u["id"]: u for u in universities}
    new_departments = {u["id"]: set() for u in universities}

    now = datetime.now(timezone.utc).isoformat()
    lecturers = []
    per_uni_counts = {}
    seen_ids = set()

    for f in sorted(glob.glob(str(DATA_DIR / "staging" / "*.json"))):
        uid = Path(f).stem
        uni = uni_by_id.get(uid)
        if uni is None:
            print(f"WARN: staging file {uid}.json has no matching university, skipping")
            continue
        entries = json.loads(Path(f).read_text())
        known_depts = uni.get("departments", [])
        dedupe = {}
        for e in entries:
            name = clean_name(e.get("name", ""))
            if not name or len(name.split()) < 2:
                continue
            key = name.lower()
            if key in dedupe:
                continue
            dept = match_department((e.get("department") or "").strip(), known_depts)
            dedupe[key] = {"name": name, "department": dept, "sourceUrl": e.get("sourceUrl", "")}

        count = 0
        for key, rec in dedupe.items():
            base_id = f"{uid}-{slugify(rec['name'])}"
            lid = base_id
            n = 2
            while lid in seen_ids:
                lid = f"{base_id}-{n}"
                n += 1
            seen_ids.add(lid)

            lecturers.append({
                "id": lid,
                "name": rec["name"],
                "universityId": uid,
                "department": rec["department"],
                "courses": [],
                "avgTeachingRating": 0,
                "avgSafetyRating": 0,
                "reviewCount": 0,
                "abuseTags": {},
                "createdAt": now,
            })
            count += 1
            if rec["department"] and rec["department"] not in known_depts:
                new_departments[uid].add(rec["department"])

        per_uni_counts[uid] = count

    (DATA_DIR / "lecturers.json").write_text(json.dumps(lecturers, indent=2, ensure_ascii=False))

    # Backfill newly-discovered department names into universities.json
    updated_unis = 0
    for u in universities:
        extra = new_departments.get(u["id"]) or set()
        if extra:
            merged = sorted(set(u["departments"]) | extra)
            if merged != u["departments"]:
                u["departments"] = merged
                updated_unis += 1
    (DATA_DIR / "universities.json").write_text(json.dumps(universities, indent=2, ensure_ascii=False))

    print(f"Wrote {len(lecturers)} lecturers to data/lecturers.json")
    print(f"Backfilled new departments into {updated_unis} universities")
    print()
    print(f"{'uid':20s} {'count':>6s}")
    for uid, c in sorted(per_uni_counts.items(), key=lambda x: -x[1]):
        print(f"{uid:20s} {c:6d}")

    report_path = ROOT / "scripts" / "merge-report.json"
    report_path.write_text(json.dumps({
        "total_lecturers": len(lecturers),
        "per_university": per_uni_counts,
        "universities_with_zero": [uid for uid, c in per_uni_counts.items() if c == 0],
    }, indent=2))


if __name__ == "__main__":
    main()
