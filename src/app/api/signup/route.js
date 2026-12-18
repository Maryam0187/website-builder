import { NextResponse } from "next/server";
import { getTemplate, listTemplates } from "@/lib/templates";
import { detectRegionFromHeaders } from "@/lib/region-detection";
import { sendTemporaryLoginEmail } from "@/lib/mail";
import { applyRateLimit, rateLimiters } from "@/lib/rate-limit";
import {
  emailAlreadyRegistered,
  rollbackSignupDraft,
  signupOwnerSampleSite,
} from "@/lib/store-actions";

export async function POST(request) {
  const rateCheck = await applyRateLimit(request, rateLimiters.signup, "signup");
  if (rateCheck.limited) return rateCheck.response;

  const body = await request.json().catch(() => ({}));
  const name = String(body.name || "").trim();
  const email = String(body.email || "").toLowerCase().trim();
  const websiteName = String(body.websiteName || "").trim();
  const businessType = String(body.businessType || "").trim();
  const knownType = listTemplates().some((template) => template.id === businessType);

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

  if (await emailAlreadyRegistered(email)) {
    return NextResponse.json(
      {
        error: "This email is already registered.",
        code: "already_registered",
        email,
      },
      { status: 409 },
    );
  }

  let draft;
  try {
    draft = await signupOwnerSampleSite({
      name,
      email,
      websiteName,
      businessType,
      region: detectRegionFromHeaders(request),
    });
  } catch (error) {
    if (error.code === "already_registered") {
      return NextResponse.json(
        {
          error: "This email is already registered.",
          code: "already_registered",
          email,
        },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: error.message || "Could not create your sample site" },
      { status: 400 },
    );
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const loginUrl = `${appUrl}/login?email=${encodeURIComponent(draft.ownerEmail)}`;
  const previewUrl = `${appUrl}/site/${draft.slug}`;

  try {
    const sent = await sendTemporaryLoginEmail({
      to: draft.ownerEmail,
      name: draft.ownerName,
      loginUrl,
      email: draft.ownerEmail,
      password: draft.ownerPassword,
      previewUrl,
    });
    return NextResponse.json({
      email: draft.ownerEmail,
      emailSent: true,
      emailMocked: Boolean(sent.mocked),
      businessLabel: getTemplate(businessType).label,
    });
  } catch (error) {
    await rollbackSignupDraft({ siteId: draft.siteId, ownerId: draft.ownerId });
    return NextResponse.json(
      { error: error.message || "Could not send your login email. Try again." },
      { status: 502 },
    );
  }
}
