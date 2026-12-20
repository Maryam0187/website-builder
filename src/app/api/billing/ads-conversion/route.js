import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { findConversionForUser, markConversionSent } from "@/lib/ads-conversions";

export const runtime = "nodejs";

export async function GET(request) {
  const user = await requireUser(["owner"]);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const conversion = await findConversionForUser(user.id, {
    paymentIntentId: url.searchParams.get("paymentIntent") || "",
    subscriptionId: url.searchParams.get("subscriptionId") || "",
    sessionId: url.searchParams.get("sessionId") || "",
  });

  return NextResponse.json({ conversion });
}

export async function POST(request) {
  const user = await requireUser(["owner"]);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const conversion = await markConversionSent(user.id, body.transactionId);
  if (!conversion) {
    return NextResponse.json({ error: "Conversion not found" }, { status: 404 });
  }
  return NextResponse.json({ conversion });
}
