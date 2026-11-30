import { NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { nanoid } from "nanoid";
import { detectImageType, imageUploadError } from "@/lib/image-rules";

export async function POST(request) {
  const form = await request.formData();
  const files = form.getAll("files").filter(Boolean);

  if (!files.length) {
    return NextResponse.json({ error: "No files uploaded" }, { status: 400 });
  }

  const selected = files.filter((file) => typeof file !== "string");
  if (selected.length > 8) {
    return NextResponse.json({ error: "Attach up to 8 images" }, { status: 400 });
  }

  const accepted = [];
  for (const file of selected) {
    const buffer = Buffer.from(await file.arrayBuffer());
    const rejected = imageUploadError(buffer);
    if (rejected) {
      return NextResponse.json({ error: rejected }, { status: 400 });
    }
    accepted.push({ buffer, kind: detectImageType(buffer) });
  }

  const uploadDir = path.join(process.cwd(), "public", "uploads");
  await fs.mkdir(uploadDir, { recursive: true });

  const urls = [];
  for (const item of accepted) {
    const filename = `${nanoid(12)}.${item.kind.ext}`;
    await fs.writeFile(path.join(uploadDir, filename), item.buffer);
    urls.push(`/uploads/${filename}`);
  }

  return NextResponse.json({ urls });
}
