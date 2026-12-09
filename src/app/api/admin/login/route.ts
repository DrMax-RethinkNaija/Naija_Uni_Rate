import { NextRequest, NextResponse } from "next/server";
import { checkAdminPassword, clientKey, rateLimit, startAdminSession } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  let password = "";
  try {
    password = String((await request.json()).password ?? "");
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  if (checkAdminPassword(password)) {
    await startAdminSession();
    return NextResponse.json({ ok: true });
  }
  // Count failures only; lock out after LIMITS.admin_login per day.
  if (!(await rateLimit("admin_login", await clientKey()))) {
    return NextResponse.json({ error: "Too many attempts. Try again tomorrow." }, { status: 429 });
  }
  return NextResponse.json({ error: "Wrong password" }, { status: 401 });
}
