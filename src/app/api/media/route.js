import { NextResponse } from "next/server";
import { denyIfMustChangePassword, requireUser } from "@/lib/auth";
import { deleteMediaForUser, listMediaForUser } from "@/lib/media-library";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await requireUser(["admin", "owner"]);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const blocked = denyIfMustChangePassword(user);
  if (blocked) return blocked;
  const library = await listMediaForUser(user);
  return NextResponse.json(library);
}

export async function DELETE(request) {
  const user = await requireUser(["admin", "owner"]);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const blocked = denyIfMustChangePassword(user);
  if (blocked) return blocked;
  const id = new URL(request.url).searchParams.get("id");
  try {
    const result = await deleteMediaForUser(user, id);
    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    const library = await listMediaForUser(user);
    return NextResponse.json(library);
  } catch {
    return NextResponse.json({ error: "Could not delete the image" }, { status: 502 });
  }
}
