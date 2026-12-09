import { NextRequest, NextResponse } from "next/server";
import { getLecturers } from "@/lib/data";

export const dynamic = "force-dynamic";

// Read-only. Lecturers can't be created publicly: they come from university
// staff pages, or from a moderator-approved suggestion (see /api/reviews).
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const universityId = searchParams.get("universityId") || undefined;
  const department = searchParams.get("department") || undefined;
  const search = searchParams.get("search") || undefined;
  return NextResponse.json(await getLecturers({ universityId, department, search }));
}
