import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "Sample sites are created when you sign up from Get started." },
    { status: 410 },
  );
}
