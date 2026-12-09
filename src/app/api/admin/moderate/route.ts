import { NextRequest, NextResponse } from "next/server";
import { moderateReview } from "@/lib/data";
import { isAdmin } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  let id = "", action = "";
  try {
    ({ id, action } = await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  if (!["approve", "reject", "remove", "keep"].includes(action)) {
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }
  const ok = await moderateReview(String(id), action as "approve" | "reject" | "remove" | "keep");
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Not found" }, { status: 404 });
}
