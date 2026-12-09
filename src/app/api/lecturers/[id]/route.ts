import { NextRequest, NextResponse } from "next/server";
import { getLecturerById } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const lecturer = await getLecturerById(id);
  if (!lecturer) return NextResponse.json({ error: "Lecturer not found" }, { status: 404 });
  return NextResponse.json(lecturer);
}
