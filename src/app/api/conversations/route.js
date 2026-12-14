import { NextResponse } from "next/server";
import {
  createOrContinueConversation,
  listConversations,
  getConversationByToken,
  markConversationEmailVerified,
  startChatBotOnboarding,
} from "@/lib/store-actions";
import { requireUser } from "@/lib/auth";
import { sendChatLinkEmail } from "@/lib/mail";
import { getTemplate, listTemplates } from "@/lib/templates";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token");

  if (token) {
    const data = await getConversationByToken(token);
    if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });
    await markConversationEmailVerified(token);
    const withBot = await startChatBotOnboarding(token);
    return NextResponse.json(withBot || (await getConversationByToken(token)));
  }

  const user = await requireUser(["admin"]);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const conversations = await listConversations();
  return NextResponse.json({ conversations });
}

export async function POST(request) {
  const body = await request.json();
  const name = String(body.name || "").trim();
  const email = String(body.email || "").toLowerCase().trim();
  const websiteName = String(body.websiteName || "").trim();
  const businessType = String(body.businessType || "").trim();
  const knownType = listTemplates().some((template) => template.id === businessType);
  const businessLabel = knownType ? getTemplate(businessType).label : "";
  const message =
    String(body.message || "").trim() ||
    `I'd like a sample website for ${websiteName || "my business"}${
      businessLabel ? ` (${businessLabel})` : ""
    }.`;

  if (!name || !email || !websiteName) {
    return NextResponse.json(
      { error: "Name, email, and website name are required" },
      { status: 400 },
    );
  }

  if (!knownType) {
    return NextResponse.json({ error: "Pick a business type to get started." }, { status: 400 });
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 });
  }

  let result;
  try {
    result = await createOrContinueConversation({
      name,
      email,
      websiteName,
      phone: "",
      businessType,
      message,
      images: [],
    });
  } catch (error) {
    return NextResponse.json(
      { error: error.message || "Could not start conversation" },
      { status: 400 },
    );
  }

  let emailSent = false;
  let emailMocked = false;
  try {
    const sent = await sendChatLinkEmail({
      to: email,
      name,
      accessToken: result.accessToken,
    });
    emailSent = true;
    emailMocked = Boolean(sent.mocked);
  } catch (error) {
    return NextResponse.json(
      {
        error: error.message || "Could not send chat link email. Try again.",
        conversationId: result.conversationId,
      },
      { status: 502 },
    );
  }

  // Do not return accessToken — guest must open the emailed link to verify email.
  // Draft is created when they open the chat, using the business type they already picked.
  return NextResponse.json({
    conversationId: result.conversationId,
    email: result.email,
    emailSent,
    emailMocked,
    existing: Boolean(result.existing),
  });
}
