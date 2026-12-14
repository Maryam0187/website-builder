import { NextResponse } from "next/server";
import { denyIfMustChangePassword, requireUser } from "@/lib/auth";
import { listAllMediaForAdmin } from "@/lib/media-library";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function userFilter(value) {
  if (value == null || value === "" || value === "all") return null;
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) return { error: "Unknown user" };
  return id;
}

export async function GET(request) {
  const user = await requireUser(["admin"]);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const blocked = denyIfMustChangePassword(user);
  if (blocked) return blocked;

  const filter = userFilter(new URL(request.url).searchParams.get("userId"));
  if (filter && typeof filter === "object") {
    return NextResponse.json({ error: filter.error }, { status: 400 });
  }

  const library = await listAllMediaForAdmin({ userId: filter });
  return NextResponse.json(library);
}
