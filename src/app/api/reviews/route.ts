import { NextRequest, NextResponse } from "next/server";
import { createReview, createSuggestionWithReview, getPublishedReviews, NewReview } from "@/lib/data";
import { clientKey, rateLimit, verifyTurnstile } from "@/lib/security";
import { ABUSE_TAGS, AbuseTag } from "@/lib/types";
import { YEAR_OPTIONS } from "@/lib/constants";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const lecturerId = new URL(request.url).searchParams.get("lecturerId");
  if (!lecturerId) return NextResponse.json({ error: "lecturerId is required" }, { status: 400 });
  return NextResponse.json(await getPublishedReviews(lecturerId));
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  if (!(await verifyTurnstile(str(body.turnstileToken, 2048)))) {
    return NextResponse.json({ error: "Bot check failed. Please reload the page and try again." }, { status: 403 });
  }

  const lecturerId = str(body.lecturerId, 64);
  const lecturerName = str(body.lecturerName, 120);
  const teachingRating = Number(body.teachingRating);
  const safetyRating = Number(body.safetyRating);
  const reviewText = str(body.reviewText, 5000);
  const yearInfo = str(body.yearInfo, 40);
  const abuseTags = Array.isArray(body.abuseTags)
    ? Array.from(new Set(body.abuseTags.filter((t): t is AbuseTag => ABUSE_TAGS.includes(t as AbuseTag))))
    : [];

  if (!Number.isInteger(teachingRating) || !Number.isInteger(safetyRating) ||
      teachingRating < 1 || teachingRating > 5 || safetyRating < 1 || safetyRating > 5) {
    return NextResponse.json({ error: "Ratings must be whole numbers from 1 to 5" }, { status: 400 });
  }
  if (reviewText.length < 20) {
    return NextResponse.json({ error: "Review must be at least 20 characters" }, { status: 400 });
  }
  if (body.agreedToTerms !== true) {
    return NextResponse.json({ error: "You must agree to the terms" }, { status: 400 });
  }

  const review: NewReview = {
    universityId: str(body.universityId, 64),
    department: str(body.department, 120),
    courseCode: str(body.courseCode, 20) || null,
    teachingRating,
    safetyRating,
    reviewText,
    yearInfo: (YEAR_OPTIONS as readonly string[]).includes(yearInfo) ? yearInfo : "Prefer not to say",
    abuseTags,
  };

  const key = await clientKey();
  try {
    if (lecturerId) {
      if (!(await rateLimit("review", key))) {
        return NextResponse.json({ error: "Too many reviews from this connection today. Please try again tomorrow." }, { status: 429 });
      }
      const res = await createReview(lecturerId, review);
      return NextResponse.json(res, { status: 201 });
    }
    if (lecturerName.length >= 3 && review.universityId && review.department) {
      if (!(await rateLimit("suggestion", key))) {
        return NextResponse.json({ error: "Too many submissions from this connection today. Please try again tomorrow." }, { status: 429 });
      }
      const res = await createSuggestionWithReview(lecturerName, review);
      return NextResponse.json(res, { status: 201 });
    }
    return NextResponse.json({ error: "Choose a lecturer from the list, or enter their name" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Unknown lecturer, university or department" }, { status: 400 });
  }
}
