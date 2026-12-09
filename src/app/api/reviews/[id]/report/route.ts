import { NextRequest, NextResponse } from "next/server";
import { createReport } from "@/lib/data";
import { clientKey, rateLimit, verifyTurnstile } from "@/lib/security";
import { REPORT_REASONS } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const reason = String(body.reason ?? "");
  if (!(reason in REPORT_REASONS)) return NextResponse.json({ error: "Choose a reason" }, { status: 400 });
  if (!(await verifyTurnstile(typeof body.turnstileToken === "string" ? body.turnstileToken : undefined))) {
    return NextResponse.json({ error: "Bot check failed" }, { status: 403 });
  }
  if (!(await rateLimit("report", await clientKey()))) {
    return NextResponse.json({ error: "Too many reports today" }, { status: 429 });
  }
  const details = typeof body.details === "string" ? body.details.trim().slice(0, 2000) || null : null;
  if (!(await createReport(id, reason, details))) {
    return NextResponse.json({ error: "Review not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true }, { status: 201 });
}
