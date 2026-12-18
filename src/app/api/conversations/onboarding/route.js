import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "Sign up from Get started. Chat is for contact after you sign in." },
    { status: 410 },
  );
}
