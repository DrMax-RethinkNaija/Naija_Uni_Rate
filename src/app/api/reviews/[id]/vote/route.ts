import { NextRequest, NextResponse } from "next/server";
import { castVote } from "@/lib/data";
import { clientKey, rateLimit } from "@/lib/security";

export const dynamic = "force-dynamic";

// The voter is identified on the server (daily-salted IP hash), never by a
// client-supplied value, so votes can't be stuffed by inventing fingerprints.
export async function POST(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  let type: unknown;
  try {
    type = (await request.json()).type;
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  if (type !== "up" && type !== "down") {
    return NextResponse.json({ error: "type must be up or down" }, { status: 400 });
  }
  const key = await clientKey();
  if (!(await rateLimit("vote", key))) {
    return NextResponse.json({ error: "Vote limit reached for today" }, { status: 429 });
  }
  const result = await castVote(id, key, type);
  if (!result) return NextResponse.json({ error: "Review not found" }, { status: 404 });
  return NextResponse.json(result);
}
