import { NextResponse } from "next/server";
import {
  listConversations,
  getConversationByToken,
  markConversationEmailVerified,
} from "@/lib/store-actions";
import { requireUser } from "@/lib/auth";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token");

  if (token) {
    const data = await getConversationByToken(token);
    if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });
    await markConversationEmailVerified(token);
    return NextResponse.json({
      ...((await getConversationByToken(token)) || data),
      onboarding: null,
    });
  }

  const user = await requireUser(["admin"]);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const conversations = await listConversations();
  return NextResponse.json({ conversations });
}

export async function POST() {
  return NextResponse.json(
    { error: "Sign up from Get started. Chat is for contact after you sign in." },
    { status: 410 },
  );
}
