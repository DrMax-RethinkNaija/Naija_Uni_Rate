import { NextRequest, NextResponse } from "next/server";
import { search } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const q = new URL(request.url).searchParams.get("q")?.trim();
  if (!q || q.length < 2 || q.length > 100) {
    return NextResponse.json({ error: "Query must be 2–100 characters" }, { status: 400 });
  }
  return NextResponse.json(await search(q));
}
